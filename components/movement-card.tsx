import { ArrowUpRight, CircleDot } from "lucide-react";
import Link from "next/link";
import { InteractiveCard } from "@/components/interactive-card";
import type { MovementRecord } from "@/lib/movements";

const accents = ["mint", "teal", "aqua", "sky"];

export function MovementCard({ movement, index = 0 }: { movement: MovementRecord; index?: number }) {
  return (
    <InteractiveCard as="article" className="movement-card" maxTilt={3.5} lift={5}>
      <Link
        className={`movement-card-art art-${accents[index % accents.length]}`}
        href={`/movements/${movement.slug}`}
      >
        <span className="sr-only">Open {movement.name}</span>
        <span className="art-grid" aria-hidden="true" />
        <span className="art-glow" aria-hidden="true" />
        <span className="art-ring" aria-hidden="true" />
        <span className="art-ring art-ring-small" aria-hidden="true" />
        <span className="art-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
        <span className="art-region">{movement.region}</span>
        <span className="art-open" aria-hidden="true">
          <ArrowUpRight size={17} />
        </span>
      </Link>
      <div className="movement-card-copy">
        <div className="movement-card-meta">
          <span>
            <CircleDot size={13} aria-hidden="true" /> {movement.category}
          </span>
          <span className="movement-card-plane">{movement.plane?.split(" (")[0] ?? "Plane pending"}</span>
        </div>
        <Link href={`/movements/${movement.slug}`} className="movement-card-title">
          {movement.name}
        </Link>
        <p>{movement.shortDescription}</p>
        <div className="movement-card-footer">
          <div className="movement-card-badges">
            <span className="draft-chip">Draft · review pending</span>
            <span className={`status-chip ${movement.animationStatus === "anatomical-draft" ? "status-chip-animated" : "status-chip-pending"}`}>
              {movement.animationStatus === "anatomical-draft" ? "3D illustration" : "No 3D animation yet"}
            </span>
          </div>
          <span className="movement-card-cta">
            View movement <ArrowUpRight size={14} aria-hidden="true" />
          </span>
        </div>
      </div>
    </InteractiveCard>
  );
}
