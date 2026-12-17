"use client";

import dynamic from "next/dynamic";
import { Maximize2, Pause, Play, RotateCcw, RotateCw, Rotate3D } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type View = "front" | "side";

const MovementScene = dynamic(() => import("@/components/movement-scene"), {
  ssr: false,
  loading: () => <div className="scene-loading"><span className="spinner" />Preparing the interactive preview…</div>,
});

export function MovementViewer() {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const progressRef = useRef(0);
  const [view, setView] = useState<View>("front");
  const [speed, setSpeed] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    if (!playing) return;
    let current = progressRef.current;
    const timer = window.setInterval(() => {
      current = Math.min(1, current + 0.012 * speed);
      progressRef.current = current;
      setProgress(current);
      if (current >= 1) setPlaying(false);
    }, 40);
    return () => window.clearInterval(timer);
  }, [playing, speed]);

  function updateProgress(nextProgress: number) {
    progressRef.current = nextProgress;
    setProgress(nextProgress);
  }

  function togglePlay() {
    if (progress >= 1) updateProgress(0);
    setPlaying((current) => !current);
  }

  function reset() {
    setPlaying(false);
    updateProgress(0);
  }

  async function toggleFullscreen() {
    const container = document.getElementById("movement-viewer");
    if (!container) return;
    try {
      if (!document.fullscreenElement) {
        await container.requestFullscreen();
        setFullscreen(true);
      } else {
        await document.exitFullscreen();
        setFullscreen(false);
      }
    } catch {
      setFullscreen(false);
    }
  }

  return (
    <section className={`viewer-card${fullscreen ? " viewer-fullscreen" : ""}`} id="movement-viewer" aria-label="Conceptual shoulder movement preview">
      <div className="viewer-topline">
        <div className="viewer-model-label"><span className="model-pulse" /><span>Conceptual joint preview</span></div>
        <button className="viewer-icon-button" onClick={toggleFullscreen} aria-label={fullscreen ? "Exit full screen" : "Enter full screen"}><Maximize2 size={16} /></button>
      </div>
      <div className="viewer-canvas-wrap"><MovementScene progress={progress} view={view} />
        <div className="viewer-overlay-label"><Rotate3D size={14} /> Drag to orbit · scroll to zoom</div>
        <div className="viewer-side-controls" aria-label="Camera view">
          <button onClick={() => setView("front")} className={view === "front" ? "selected" : ""}>Front</button>
          <button onClick={() => setView("side")} className={view === "side" ? "selected" : ""}>Side</button>
        </div>
      </div>
      <div className="viewer-controls">
        <button className="control-ghost" onClick={reset} aria-label="Restart illustration"><RotateCcw size={16} /></button>
        <button className="play-control" onClick={togglePlay} aria-label={playing ? "Pause illustration" : "Play illustration"}>{playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}</button>
        <div className="timeline-control">
          <input aria-label="Illustration timeline" type="range" min="0" max="100" value={Math.round(progress * 100)} onChange={(event) => { setPlaying(false); updateProgress(Number(event.target.value) / 100); }} />
          <div className="timeline-labels"><span>Start</span><span>Illustrative sequence</span><span>End</span></div>
        </div>
        <label className="speed-select"><span className="sr-only">Playback speed</span><select value={speed} onChange={(event) => setSpeed(Number(event.target.value))}><option value={0.5}>0.5×</option><option value={1}>1×</option><option value={1.5}>1.5×</option></select></label>
        <button className="control-ghost reset-control" onClick={reset} aria-label="Reset illustration"><RotateCw size={16} /></button>
      </div>
      <p className="viewer-disclaimer">Concept geometry only · no validated anatomy asset or measured range of motion.</p>
    </section>
  );
}
