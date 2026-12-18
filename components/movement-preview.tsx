"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { getAnatomyMotion } from "@/lib/anatomy-motions";
import type { MovementRecord } from "@/lib/movements";

const AnatomyViewer = dynamic(() => import("@/components/anatomy-viewer"), { ssr: false });

export function previewViewFor(movement: MovementRecord): "front" | "side" | "posterior" | "threeQuarter" {
  const region = movement.region.toLowerCase();
  const name = movement.name.toLowerCase();
  if (region.includes("jaw") || region.includes("mandib")) return "front";
  if (region.includes("spine") || name.includes("trunk") || name.includes("neck")) return "side";
  if (region.includes("ankle") || region.includes("foot") || name.includes("inversion") || name.includes("eversion")) return "front";
  if (name.includes("extension") || name.includes("flexion")) return "side";
  return "threeQuarter";
}

export function previewJointFor(movement: MovementRecord): "shoulder-right" | "elbow-right" | "wrist-right" | "hip-right" | "knee-right" | "ankle-right" | "spine" | null {
  const motion = getAnatomyMotion(movement.slug);
  const active = motion?.activeJoint?.toLowerCase();
  const region = movement.region.toLowerCase();
  const joint = (movement.joint ?? "").toLowerCase();
  const source = `${active ?? ""} ${region} ${joint}`;
  if (source.includes("shoulder") || source.includes("glenohumeral")) return "shoulder-right";
  if (source.includes("elbow") || source.includes("humeroulnar")) return "elbow-right";
  if (source.includes("wrist") || source.includes("hand") || source.includes("radioulnar") || source.includes("forearm")) return "wrist-right";
  if (source.includes("hip")) return "hip-right";
  if (source.includes("knee")) return "knee-right";
  if (source.includes("ankle") || source.includes("foot") || source.includes("talocrural") || source.includes("subtalar")) return "ankle-right";
  if (source.includes("spine") || source.includes("trunk") || source.includes("neck") || source.includes("cervical") || source.includes("lumbar")) return "spine";
  return null;
}

export function MovementPreview({
  movement,
  className = "",
  eager = false,
}: {
  movement: MovementRecord;
  className?: string;
  eager?: boolean;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const supported = typeof IntersectionObserver !== "undefined";
  const [visible, setVisible] = useState(eager || !supported);
  const motion = getAnatomyMotion(movement.slug);
  const hasMotion = movement.animationStatus === "anatomical-draft" && Boolean(motion);

  useEffect(() => {
    if (eager || !supported) return;
    const node = ref.current;
    if (!node) return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          setVisible(e.isIntersecting);
        }
      },
      { rootMargin: "120px 0px", threshold: 0.01 },
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [eager, supported]);

  const jointId = previewJointFor(movement);
  const view = motion?.preferredView ?? previewViewFor(movement);

  return (
    <div ref={ref} className={`movement-preview ${className}`.trim()} aria-hidden="true">
      {visible ? (
        <AnatomyViewer
          variant="thumbnail"
          initialMotion={hasMotion ? (motion?.kind ?? null) : null}
          initialView={view}
          initialJointId={jointId}
          initialMode={jointId ? "joint" : "combined"}
          initialCompare={false}
          autoRotate={false}
          labels={false}
          trackActivity={false}
          listenForTools={false}
          className="movement-preview-viewer"
        />
      ) : (
        <div className="movement-preview-placeholder">
          <div className="movement-preview-placeholder-inner" />
        </div>
      )}
      <div className="movement-preview-overlay">
        <span className="movement-preview-joint">{movement.joint ?? movement.region}</span>
      </div>
    </div>
  );
}

export function MovementStaticThumb({ movement, className = "" }: { movement: MovementRecord; className?: string }) {
  const region = movement.region.toLowerCase();
  const highlight = region.includes("shoulder") ? { cx: 78, cy: 58, r: 10 }
    : region.includes("elbow") ? { cx: 72, cy: 82, r: 8 }
    : region.includes("wrist") || region.includes("hand") ? { cx: 68, cy: 104, r: 8 }
    : region.includes("hip") ? { cx: 118, cy: 102, r: 10 }
    : region.includes("knee") ? { cx: 122, cy: 132, r: 8 }
    : region.includes("ankle") || region.includes("foot") ? { cx: 126, cy: 156, r: 8 }
    : region.includes("neck") ? { cx: 110, cy: 38, r: 8 }
    : region.includes("spine") || region.includes("trunk") ? { cx: 110, cy: 78, r: 10 }
    : region.includes("jaw") ? { cx: 116, cy: 34, r: 7 }
    : { cx: 110, cy: 78, r: 10 };
  return (
    <div className={`movement-static-thumb ${className}`.trim()} aria-hidden="true">
      <svg viewBox="0 0 220 180" className="movement-static-thumb-svg">
        <defs>
          <linearGradient id={`mg-${movement.slug}`} x1="0" x2="1">
            <stop offset="0%" stopColor="rgba(15,118,110,0.16)" />
            <stop offset="100%" stopColor="rgba(14,165,233,0.10)" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="220" height="180" fill={`url(#mg-${movement.slug})`} />
        <ellipse cx="110" cy="162" rx="54" ry="8" fill="rgba(15,23,42,0.06)" />
        <circle cx="110" cy="30" r="12" fill="rgba(255,255,255,0.78)" stroke="rgba(15,118,110,0.30)" />
        <path d="M110 42 L110 96 M110 54 L86 78 M110 54 L134 78 M110 96 L96 136 M110 96 L124 136 M86 78 L74 102 M134 78 L146 102 M96 136 L92 160 M124 136 L128 160" stroke="rgba(15,118,110,0.42)" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx={highlight.cx} cy={highlight.cy} r={highlight.r} fill="rgba(20,184,166,0.22)" stroke="rgba(13,148,136,0.75)" strokeWidth="2" />
        <circle cx={highlight.cx} cy={highlight.cy} r="3" fill="#0f766e" />
      </svg>
      <span className="movement-static-thumb-label">{movement.region}</span>
    </div>
  );
}
