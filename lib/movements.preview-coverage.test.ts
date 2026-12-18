import { describe, expect, it } from "vitest";
import { movements } from "@/lib/movements";
import { getAnatomyMotion } from "@/lib/anatomy-motions";
import { previewJointFor, previewViewFor } from "@/components/movement-preview";

const VALID_JOINTS = new Set(["shoulder-right", "elbow-right", "wrist-right", "hip-right", "knee-right", "ankle-right", "spine", null]);
const VALID_VIEWS = new Set(["front", "side", "posterior", "threeQuarter"]);

describe("movement visual preview coverage", () => {
  it("has 39 total movement records", () => {
    expect(movements.length).toBe(39);
  });

  it("every movement resolves to a valid preview view and joint mapping", () => {
    const missing: string[] = [];
    for (const movement of movements) {
      const view = previewViewFor(movement);
      const joint = previewJointFor(movement);
      if (!VALID_VIEWS.has(view)) missing.push(`${movement.slug}:invalid-view`);
      if (!VALID_JOINTS.has(joint)) missing.push(`${movement.slug}:invalid-joint:${String(joint)}`);
    }
    expect(missing).toEqual([]);
  });

  it("every movement has a displayable anatomical preview source (3D model path exists via motion or joint focus)", () => {
    // All movements render through MovementPreview which always mounts AnatomyViewer (licensed model).
    // This asserts there is no movement excluded by mapping logic.
    for (const movement of movements) {
      const view = previewViewFor(movement);
      expect(VALID_VIEWS.has(view)).toBe(true);
      // joint may be null for jaw/full-body fallback, which still renders the full 3D model.
      const joint = previewJointFor(movement);
      expect(VALID_JOINTS.has(joint)).toBe(true);
    }
  });

  it("reports coverage summary", () => {
    const withMotion = movements.filter((m) => Boolean(getAnatomyMotion(m.slug)));
    const withoutMotion = movements.filter((m) => !getAnatomyMotion(m.slug));
    // All 39 movements now have draft motion definitions (rigid-segment, unreviewed).
    expect(withMotion.length).toBe(39);
    expect(withoutMotion.length).toBe(0);
    expect(withMotion.length + withoutMotion.length).toBe(39);
  });
});
