// server/src/index.ts 
import type { Request, Response } from "express";
const express = require("express");
const axios = require("axios");
const cors = require("cors");
const dotenv = require("dotenv");
// compatibility import for openai (works with v3 and v4+)
const openaiPkg: any = require("openai");

dotenv.config();
const app = express();
app.use(express.json());
app.use(cors());

// Basic env guard
if (!process.env.OPENAI_API_KEY) {
  console.warn("Warning: OPENAI_API_KEY is not set. OpenAI requests will fail.");
}

// --- Compatibility import/instantiation for openai SDK (works with v3 and v4+) ---
let openai: any;

// Case A: v3-style exports present (Configuration + OpenAIApi)
if (openaiPkg.Configuration && openaiPkg.OpenAIApi) {
  openai = new openaiPkg.OpenAIApi(new openaiPkg.Configuration({
    apiKey: process.env.OPENAI_API_KEY
  }));
} else {
  // Case B: v4-style default export (class OpenAI) or other default/class export
  const OpenAIClass = openaiPkg.default ?? openaiPkg.OpenAI ?? openaiPkg;

  if (typeof OpenAIClass === "function") {
    const client = new OpenAIClass({ apiKey: process.env.OPENAI_API_KEY });

    // Thin compatibility wrapper exposing createChatCompletion(opts) and mapping response to v3-like shape
    openai = {
      createChatCompletion: async (opts: any) => {
        // many v4 clients use client.chat.completions.create(opts)
        const resp: any = await client.chat?.completions?.create
          ? await client.chat.completions.create(opts)
          : await client.createChatCompletion?.(opts);

        // If the SDK already returns v3-like shape, return it unchanged
        if (resp && resp.data && Array.isArray(resp.data.choices)) return resp;

        // Map v4-ish response to v3-like shape: { data: { choices: [{ message: { content } }] } }
        const mapped = {
          data: {
            choices: Array.isArray(resp?.choices)
              ? resp.choices.map((c: any) => {
                  // If choice has message object, leave it; else try to map text -> message.content
                  if (c.message) return { message: c.message };
                  if (typeof c.text === "string") return { message: { content: c.text } };
                  // handle streaming delta
                  if (c.delta && (c.delta.content || c.delta?.role)) return { message: { content: c.delta.content ?? "" } };
                  return { message: { content: "" } };
                })
              : []
          }
        };
        return mapped;
      }
    };
  } else {
    throw new Error("Unsupported 'openai' package export shape. Please install a compatible version.");
  }
}
// --- end compatibility block ---

app.post("/api/prompt-to-videos", async (req: Request, res: Response) => {
  const { prompt, maxResults = 5 } = req.body;
  if (!prompt) return res.status(400).json({ error: "Prompt is required" });

  try {
    // 1. Generate a search query using GPT
    const completion = await openai.createChatCompletion({
      // use gpt-4 for reliable testing; change to gpt-4 once verified and available
      model: "gpt-4",
      messages: [
        { role: "system", content: "You are a helpful assistant that converts user prompts into concise YouTube search terms." },
        { role: "user", content: `Generate a short, effective YouTube search query for: "${prompt}"` }
      ],
      max_tokens: 100,
      temperature: 0.2
    });

    // Debugging: log raw response so you can inspect shape (remove in production)
    console.log("RAW OPENAI RESPONSE:", JSON.stringify(completion, null, 2));

    // Robust extraction of the reply text (handles multiple SDK/response shapes)
    const choices = completion?.data?.choices ?? completion?.choices ?? [];
    let generatedQuery = "";

    if (choices.length > 0) {
      const first = choices[0];

      // Try common shapes:
      if (typeof first?.message?.content === "string" && first.message.content.trim()) {
        generatedQuery = first.message.content.trim();
      } else if (typeof first?.text === "string" && first.text.trim()) {
        generatedQuery = first.text.trim();
      } else if (typeof first?.delta?.content === "string" && first.delta.content.trim()) {
        generatedQuery = first.delta.content.trim();
      } else if (Array.isArray(first?.message?.content)) {
        generatedQuery = first.message.content.map((p: any) => (typeof p === "string" ? p : p?.text ?? "")).join("").trim();
      } else if (first?.message && typeof first.message === "object") {
        // fallback - try stringify but keep it short
        const maybe = (first.message.content ?? first.message).toString?.();
        if (maybe && typeof maybe === "string") generatedQuery = maybe.trim();
      }
    }

    if (!generatedQuery) {
      console.error("Failed to extract text from OpenAI response. Full response logged above.");
      throw new Error("Failed to generate search query");
    }

    // 2. Use YouTube Data API to search videos
    const ytResponse = await axios.get("https://www.googleapis.com/youtube/v3/search", {
      params: {
        part: "snippet",
        q: generatedQuery,
        maxResults,
        type: "video",
        key: process.env.YT_API_KEY // Place your YT API key here
      },
    });

    const videos = ytResponse.data.items.map((item: any) => ({
      title: item.snippet.title,
      url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
    }));

    res.json({ queryUsed: generatedQuery, videos });
  } catch (err: any) {
    // richer error log to help debugging
    console.error("Error in prompt-to-videos:", err?.message ?? err, err);
    res.status(500).json({ error: "Something went wrong" });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
