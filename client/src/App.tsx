// File: frontend/src/App.tsx
import { useState } from "react";
import axios from "axios";

interface Video {
  title: string;
  url: string;
}

export default function App() {
  const [prompt, setPrompt] = useState("");
  const [videos, setVideos] = useState<Video[]>([]);
  const [queryUsed, setQueryUsed] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSearch = async () => {
    if (!prompt.trim()) return;
    setLoading(true);
    try {
      const res = await axios.post(
        "http://localhost:5000/api/prompt-to-videos",
        {
          prompt,
          maxResults: 8,
        }
      );
      setVideos(res.data.videos);
      setQueryUsed(res.data.queryUsed);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6 flex flex-col items-center">
      <h1 className="text-3xl font-bold mb-4">Video Finder with AI</h1>
      <div className="w-full max-w-lg flex space-x-2 mb-6">
        <input
          type="text"
          placeholder="Describe the video you want..."
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          className="flex-grow p-3 border border-gray-300 rounded"
        />
        <button
          onClick={handleSearch}
          disabled={loading}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 rounded disabled:opacity-50"
        >
          {loading ? "Searching..." : "Search"}
        </button>
      </div>

      {queryUsed && (
        <p className="mb-4 text-gray-600">
          ️ GPT-generated query: <span className="italic">{queryUsed}</span>
        </p>
      )}

      <ul className="w-full max-w-xl space-y-3">
        {videos.map((v, i) => (
          <li
            key={i}
            className="bg-white p-4 rounded shadow hover:shadow-md transition"
          >
            <a
              href={v.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-500"
            >
              {v.title}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
