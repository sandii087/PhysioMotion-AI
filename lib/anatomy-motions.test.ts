import { describe, expect, it } from "vitest";
import { isValidMuscleId, isValidStructureId } from "./anatomy";
import {
  anatomyMotionList,
  anatomyMotions,
  isMotionKind,
  poseForComparison,
  poseForMotion,
  type MotionKind,
} from "./anatomy-motions";
import { movements } from "./movements";

describe("draft anatomical motion definitions", () => {
  it("maps every animated movement term to a movement-specific draft illustration", () => {
    expect(movements.length).toBe(51);
    expect(anatomyMotionList.length).toBe(51);
    const animated = movements.filter((movement) => movement.animationStatus === "anatomical-draft");
    expect(animated.length).toBe(anatomyMotionList.length);
    for (const movement of animated) {
      expect(isMotionKind(movement.slug), movement.slug).toBe(true);
      const motion = anatomyMotions[movement.slug as MotionKind];
      expect(motion.slug).toBe(movement.slug);
      expect(motion.description.length).toBeGreaterThan(20);
      expect(motion.limitation.length).toBeGreaterThan(20);
      expect(motion.draftRangeLabel.toLowerCase()).toContain("not a measured norm");
      expect(motion.description.toLowerCase()).not.toMatch(/clinically validated|clinically reviewed/);
    }
    const nonAnimated = movements.filter((movement) => movement.animationStatus !== "anatomical-draft");
    expect(nonAnimated.length).toBe(0);
  });

  it("highlights only curated valid structures and labels every motion uniquely", () => {
    expect(new Set(anatomyMotionList.map((motion) => motion.label)).size).toBe(anatomyMotionList.length);
    for (const motion of anatomyMotionList) {
      expect(motion.highlightStructureIds.length, motion.slug).toBeGreaterThan(0);
      for (const id of motion.highlightStructureIds) {
        // Most motions highlight muscles; jaw motion may highlight mandible bone.
        expect(isValidStructureId(id), `${motion.slug}: ${id}`).toBe(true);
        const isMuscleOrAllowedBone = isValidMuscleId(id) || id === "bone_mandible";
        expect(isMuscleOrAllowedBone, `${motion.slug}: ${id}`).toBe(true);
      }
      expect(motion.compare?.opposingSlug.length, motion.slug).toBeGreaterThan(3);
      expect(motion.compare?.description.length, motion.slug).toBeGreaterThan(20);
    }
  });

  it("returns posed rig values that change over the motion and clamp to range", () => {
    for (const motion of anatomyMotionList) {
      const start = poseForMotion(motion.kind, 0);
      const end = poseForMotion(motion.kind, 1);
      expect(JSON.stringify(start)).not.toBe(JSON.stringify(end));
      expect(poseForMotion(motion.kind, -5)).toEqual(start);
      expect(poseForMotion(motion.kind, 12)).toEqual(end);
      const mid = poseForMotion(motion.kind, 0.5);
      expect(JSON.stringify(mid)).not.toBe(JSON.stringify(start));
    }
  });

  it("produces opposing or reverse-phase comparison poses", () => {
    expect(poseForComparison("shoulder-abduction", 0)).toEqual(poseForMotion("shoulder-abduction", 1));
    expect(poseForComparison("shoulder-abduction", 1)).toEqual(poseForMotion("shoulder-abduction", 0));
    expect(poseForComparison("forearm-pronation", 0.5)).toEqual(poseForMotion("forearm-supination", 0.5));
    expect(poseForComparison("hip-flexion", 1)).not.toEqual(poseForMotion("hip-flexion", 1));
    expect(poseForComparison("ankle-dorsiflexion", 0.6)).not.toEqual(poseForMotion("ankle-dorsiflexion", 0.6));
  });

  it("rejects unknown motion slugs", () => {
    expect(isMotionKind("unknown-motion")).toBe(false);
  });
});
