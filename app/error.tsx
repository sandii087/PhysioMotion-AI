"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Page error boundary", error);
  }, [error]);

  return (
    <div className="status-page">
      <div className="status-card glass-panel" role="alert">
        <span className="status-icon status-icon-error">
          <AlertTriangle size={24} />
        </span>
        <p className="eyebrow">SOMETHING WENT WRONG</p>
        <h1>This view could not load.</h1>
        <p className="status-copy">
          The page hit an unexpected error. Your account data is unchanged. Try again, or return to the overview.
        </p>
        <div className="status-actions">
          <button type="button" className="button-primary" onClick={reset}>
            <RotateCcw size={15} /> Try again
          </button>
          <Link className="button-secondary" href="/">
            Back to overview
          </Link>
        </div>
      </div>
    </div>
  );
}
