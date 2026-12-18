"use client";

import AnatomyViewer from "@/components/anatomy-viewer";
import { isMotionKind } from "@/lib/anatomy-motions";
import type { MovementRecord } from "@/lib/movements";

/**
 * Movement-specific anatomical viewer for a single library term.
 * Geometry comes from the licensed Z-Anatomy / BodyParts3D atlas; the motion
 * itself is an unreviewed draft rigid-segment illustration.
 */
export function MovementViewer({
  movement,
  trackActivity = false,
}: {
  movement: MovementRecord;
  trackActivity?: boolean;
}) {
  const motion = isMotionKind(movement.slug) ? movement.slug : null;

  return (
    <AnatomyViewer
      variant="detail"
      initialMotion={motion}
      movementSlug={movement.slug}
      trackActivity={trackActivity}
    />
  );
}
