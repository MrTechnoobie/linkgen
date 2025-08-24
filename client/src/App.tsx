import { useState } from "react";
import axios from "axios";

interface Video {
  title: string;
  url: string;
}

export default function App() {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(5);
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchVideos = async () => {
    try {
      setLoading(true);
      const res = await axios.get("http://localhost:5000/api/videos", {
        params: { query, maxResults: limit },
      });
      setVideos(res.data);
    } catch (err) {
      console.error("Error fetching videos", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col items-center p-6">
      <h1 className="text-2xl font-bold text-blue-600 mb-4">
        Video Link Fetcher
      </h1>

      {/* Search Form */}
      <div className="flex space-x-2 mb-6">
        <input
          type="text"
          placeholder="Search query..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="px-3 py-2 border rounded-md w-64"
        />
        <input
          type="number"
          placeholder="Limit"
          value={limit}
          min={1}
          max={20}
          onChange={(e) => setLimit(Number(e.target.value))}
          className="px-3 py-2 border rounded-md w-20"
        />
        <button
          onClick={fetchVideos}
          disabled={loading}
          className="bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 disabled:opacity-50"
        >
          {loading ? "Loading..." : "Fetch"}
        </button>
      </div>

      {/* Video List */}
      <ul className="space-y-3 w-full max-w-xl">
        {videos.map((video, idx) => (
          <li
            key={idx}
            className="p-4 bg-white rounded-lg shadow-md hover:shadow-lg transition"
          >
            <a
              href={video.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-500 font-medium hover:underline"
            >
              {video.title}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
