import { ArrowUpRight, CircleDot } from "lucide-react";
import Link from "next/link";
import AnatomyViewer from "@/components/anatomy-viewer";
import { InteractiveCard } from "@/components/interactive-card";
import { getAnatomyMotion } from "@/lib/anatomy-motions";
import type { MovementRecord } from "@/lib/movements";

const accents = ["mint", "teal", "aqua", "sky"] as const;

export function MovementCard({ movement, index = 0, preview = "static" }: { movement: MovementRecord; index?: number; preview?: "static" | "3d" }) {
  const motion = getAnatomyMotion(movement.slug);
  const has3d = movement.animationStatus === "anatomical-draft" && Boolean(motion);

  return (
    <InteractiveCard as="article" className="movement-card movement-card-rich" maxTilt={3.5} lift={5}>
      <Link
        className={`movement-card-art movement-card-art-preview art-${accents[index % accents.length]}`}
        href={`/movements/${movement.slug}`}
        aria-label={`Open ${movement.name}`}
      >
        <span className="art-grid" aria-hidden="true" />
        <span className="art-glow" aria-hidden="true" />
        <span className="movement-card-preview" aria-hidden="true">
          {has3d && preview === "3d" ? (
            <AnatomyViewer
              variant="compact"
              initialMotion={motion?.kind ?? null}
              initialCompare={false}
              autoRotate={false}
              labels={false}
            />
          ) : (
            <div className="movement-card-preview-fallback">
              <svg viewBox="0 0 220 180" className="movement-card-preview-svg" aria-hidden="true">
                <defs>
                  <linearGradient id={`g${index}`} x1="0" x2="1">
                    <stop offset="0%" stopColor="rgba(15,118,110,0.18)" />
                    <stop offset="100%" stopColor="rgba(14,165,233,0.12)" />
                  </linearGradient>
                </defs>
                <rect x="0" y="0" width="220" height="180" rx="0" fill={`url(#g${index})`} />
                <ellipse cx="110" cy="150" rx="58" ry="10" fill="rgba(15,23,42,0.06)" />
                <circle cx="110" cy="42" r="14" fill="rgba(255,255,255,0.75)" stroke="rgba(15,118,110,0.35)" />
                <path d="M110 56 L110 102 M110 68 L84 92 M110 68 L136 92 M110 102 L92 138 M110 102 L128 138" stroke="rgba(15,118,110,0.55)" strokeWidth="5" strokeLinecap="round" />
                <circle cx="110" cy="68" r="5" fill="#14b8a6" />
                <circle cx="110" cy="102" r="5" fill="#0f766e" />
                <circle cx="136" cy="92" r="4" fill="#14b8a6" />
                <circle cx="92" cy="138" r="4" fill="#14b8a6" />
                <circle cx="128" cy="138" r="4" fill="#14b8a6" />
              </svg>
              <span className="movement-card-preview-fallback-badge">{movement.region}</span>
              <span className="movement-card-preview-fallback-text">{motion ? "3D anatomical preview" : "Anatomy preview"}</span>
            </div>
          )}
        </span>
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
          <span className="movement-card-plane">{motion?.plane?.split(" (")[0] ?? movement.plane?.split(" (")[0] ?? "Plane pending"}</span>
        </div>
        <Link href={`/movements/${movement.slug}`} className="movement-card-title">
          {movement.name}
        </Link>
        <p>{movement.shortDescription}</p>
        <div className="movement-card-footer">
          <div className="movement-card-badges">
            <span className="draft-chip">Draft</span>
            <span className={`status-chip ${has3d ? "status-chip-animated" : "status-chip-pending"}`}>
              {has3d ? "3D preview" : "No 3D animation yet"}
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
