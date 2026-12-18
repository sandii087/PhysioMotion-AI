"use client";

import AnatomyViewer from "@/components/anatomy-viewer";
import { isMotionKind } from "@/lib/anatomy-motions";
import { previewJointFor, previewViewFor } from "@/components/movement-preview";
import type { MovementRecord } from "@/lib/movements";

/**
 * Movement-specific anatomical viewer for a single library term.
 * Geometry comes from the licensed Z-Anatomy / BodyParts3D atlas. Motion
 * (when present) is an unreviewed draft rigid-segment illustration.
 */
export function MovementViewer({
  movement,
  trackActivity = false,
}: {
  movement: MovementRecord;
  trackActivity?: boolean;
}) {
  const motion = isMotionKind(movement.slug) ? movement.slug : null;
  const jointId = previewJointFor(movement);
  const view = previewViewFor(movement);

  return (
    <AnatomyViewer
      variant="detail"
      initialMotion={motion}
      initialView={view}
      initialJointId={jointId}
      initialMode={jointId ? "joint" : "combined"}
      movementSlug={movement.slug}
      trackActivity={trackActivity}
    />
  );
}
