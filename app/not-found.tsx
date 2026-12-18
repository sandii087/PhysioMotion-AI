import { ArrowLeft, Compass } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="status-page">
      <div className="status-card glass-panel">
        <span className="status-icon">
          <Compass size={24} />
        </span>
        <p className="eyebrow">404 · NOT FOUND</p>
        <h1>That page is not in the studio.</h1>
        <p className="status-copy">
          The link may be out of date, or the movement term does not exist in the local draft library. Try the
          movement library or the 3D anatomy lab instead.
        </p>
        <div className="status-actions">
          <Link className="button-primary" href="/library">
            Open movement library <ArrowLeft size={15} />
          </Link>
          <Link className="button-secondary" href="/anatomy">
            3D anatomy lab
          </Link>
        </div>
      </div>
    </div>
  );
}
