import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";

createRoot(document.getElementById("root")).render(<App />);
import React, { useState, useRef } from "react";
import { createFFmpeg, fetchFile } from "@ffmpeg/ffmpeg";

const ffmpeg = createFFmpeg({ log: true });

export default function VideoEditor() {
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState(null);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(5);
  const [overlayText, setOverlayText] = useState("Hello from Mini CapCut");
  const [outputUrl, setOutputUrl] = useState(null);
  const videoRef = useRef();

  // load ffmpeg once
  const load = async () => {
    if (!ffmpeg.isLoaded()) {
      setLoading(true);
      await ffmpeg.load();
      setLoading(false);
    }
    setReady(true);
  };

  // handle file selection
  const handleFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setOutputUrl(null);
    // get duration to set end slider
    const url = URL.createObjectURL(f);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.src = url;
    v.onloadedmetadata = () => {
      setEnd(Math.min(10, Math.floor(v.duration))); // default short clip
      URL.revokeObjectURL(url);
    };
  };

  // preview current trimmed section in the video element
  const previewRange = () => {
    if (!videoRef.current) return;
    videoRef.current.currentTime = start;
    videoRef.current.play();
    const stopAt = end;
    const handler = () => {
      if (videoRef.current.currentTime >= stopAt) {
        videoRef.current.pause();
        videoRef.current.removeEventListener("timeupdate", handler);
      }
    };
    videoRef.current.addEventListener("timeupdate", handler);
  };

  // export: trim + add text overlay using ffmpeg.wasm
  const exportClip = async () => {
    if (!file) return alert("Choose a video first");
    await load();
    setLoading(true);

    try {
      // write file to ffmpeg FS
      ffmpeg.FS("writeFile", "input.mp4", await fetchFile(file));

      // 1) trim input between start and end (using -ss and -to) and add text overlay (drawtext)
      // Note: drawtext needs font; many wasm builds may not include fonts; as a fallback, we render text with an image overlay method.
      // For simplicity, we'll create a simple text overlay using ffmpeg drawtext if available.
      const duration = (end - start).toFixed(2);
      // build filter for drawtext (centered)
      const drawTextFilter = `drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:text='${overlayText.replace(/:/g, "\\:").replace(/'/g, "\\'")}':fontcolor=white:fontsize=48:box=1:boxcolor=black@0.5:boxborderw=10:x=(w-text_w)/2:y=h-100`;

      await ffmpeg.run(
        "-ss",
        String(start),
        "-i",
        "input.mp4",
        "-t",
        String(duration),
        "-vf",
        drawTextFilter,
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "23",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "output.mp4"
      );

      const data = ffmpeg.FS("readFile", "output.mp4");
      const blob = new Blob([data.buffer], { type: "video/mp4" });
      const url = URL.createObjectURL(blob);
      setOutputUrl(url);
    } catch (err) {
      console.error("Export error:", err);
      alert("Export failed — see console for details.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="editor">
      <div className="controls">
        <label className="file">
          Choose video:
          <input type="file" accept="video/*" onChange={handleFile} />
        </label>

        <div className="range-row">
          <label>Start (s): <input type="number" value={start} min="0" onChange={(e)=>setStart(Number(e.target.value))} /></label>
          <label>End (s): <input type="number" value={end} min="0" onChange={(e)=>setEnd(Number(e.target.value))} /></label>
          <button onClick={previewRange}>Preview Range</button>
        </div>

        <label>
          Overlay text:
          <input type="text" value={overlayText} onChange={(e)=>setOverlayText(e.target.value)} />
        </label>

        <div className="buttons">
          <button onClick={load} disabled={ready || loading}>{ready ? "ffmpeg loaded" : "Load ffmpeg"}</button>
          <button onClick={exportClip} disabled={loading || !ready && !file}>
            {loading ? "Processing..." : "Export Trim + Text"}
          </button>
        </div>
      </div>

      <div className="preview">
        <h3>Preview</h3>
        {file ? (
          <video ref={videoRef} controls src={URL.createObjectURL(file)} style={{maxWidth:"100%"}} />
        ) : (
          <div className="empty">No video chosen yet</div>
        )}

        {outputUrl && (
          <div className="output">
            <h4>Exported</h4>
            <video controls src={outputUrl} style={{maxWidth:"100%"}} />
            <a href={outputUrl} download="export.mp4">Download export.mp4</a>
          </div>
        )}
      </div>
    </div>
  );
}
