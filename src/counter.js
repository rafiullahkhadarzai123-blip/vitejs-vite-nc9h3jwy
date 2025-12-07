import React from "react";
import VideoEditor from "./VideoEditor";

export default function App() {
  return (
    <div className="app">
      <header>
        <h1>Mini CapCut — Starter</h1>
        <p>Upload, trim, add text, and export (runs in your browser)</p>
      </header>

      <main>
        <VideoEditor />
      </main>

      <footer>
        <small>Built with React + ffmpeg.wasm — extend it to add effects, transitions, keyframes.</small>
      </footer>
    </div>
  );
}
