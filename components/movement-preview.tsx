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
