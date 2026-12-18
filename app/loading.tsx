import { LoaderCircle } from "lucide-react";

export default function Loading() {
  return (
    <div className="status-page" role="status" aria-live="polite">
      <div className="status-card glass-panel">
        <span className="spinner" aria-hidden="true" />
        <p className="eyebrow">LOADING</p>
        <h1>Preparing your learning studio…</h1>
        <p className="status-copy">
          <LoaderCircle size={15} className="spin" aria-hidden="true" /> Loading licensed anatomy and study content.
        </p>
      </div>
    </div>
  );
}
