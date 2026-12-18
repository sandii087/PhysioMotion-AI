import { ArrowUpRight, CircleDot } from "lucide-react";
import Link from "next/link";
import { MovementPreview } from "@/components/movement-preview";
import { InteractiveCard } from "@/components/interactive-card";
import { getAnatomyMotion } from "@/lib/anatomy-motions";
import type { MovementRecord } from "@/lib/movements";

const accents = ["mint", "teal", "aqua", "sky"] as const;

export function MovementCard({ movement, index = 0, preview = "lazy" }: { movement: MovementRecord; index?: number; preview?: "lazy" | "eager" }) {
  const motion = getAnatomyMotion(movement.slug);
  const hasMotion = movement.animationStatus === "anatomical-draft" && Boolean(motion);

  return (
    <InteractiveCard as="article" className="movement-card movement-card-rich" maxTilt={3.5} lift={5}>
      <Link
        className={`movement-card-art movement-card-art-preview art-${accents[index % accents.length]}`}
        href={`/movements/${movement.slug}`}
        aria-label={`Open ${movement.name}`}
      >
        <span className="art-grid" aria-hidden="true" />
        <span className="movement-card-preview" aria-hidden="true">
          <MovementPreview movement={movement} eager={preview === "eager"} />
        </span>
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
            <span className={`status-chip ${hasMotion ? "status-chip-animated" : "status-chip-pending"}`}>
              {hasMotion ? "Draft 3D motion" : "Static 3D preview"}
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
