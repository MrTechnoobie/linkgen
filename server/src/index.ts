import type { Request, Response } from "express";
const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const axios = require("axios");
const cors = require("cors");

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// MongoDB connection
mongoose
  .connect(process.env.MONGO_URI as string)
  .then(() => console.log("MongoDB connected"))
  .catch((err: any) => console.error("MongoDB connection error:", err));

// Example Schema to store fetched videos (optional persistence)
const videoSchema = new mongoose.Schema({
  title: String,
  url: String,
});

const Video = mongoose.model("Video", videoSchema);

// Route: Fetch video links from YouTube API (example)
app.get("/api/videos", async (req: Request, res: Response) => {
  try {
    const { query, maxResults } = req.query;

    if (!query) return res.status(400).json({ error: "Query parameter is required" });

    // Use YouTube Data API v3 to fetch videos
    // IMPORTANT: Add your YouTube API key in .env file as YT_API_KEY
    const response = await axios.get("https://www.googleapis.com/youtube/v3/search", {
      params: {
        part: "snippet",
        q: query,
        maxResults: maxResults || 5,
        type: "video",
        key: process.env.YT_API_KEY,
      },
    });

    const videos = response.data.items.map((item: any) => ({
      title: item.snippet.title,
      url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
    }));

    // Optionally save to DB (comment out if not needed)
    // await Video.insertMany(videos);

    res.json(videos);
  } catch (error: any) {
    console.error("Error fetching videos:", error.message);
    res.status(500).json({ error: "Failed to fetch videos" });
  }
});

// Start server
const PORT = process.env.PORT;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));