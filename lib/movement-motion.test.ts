import { describe, expect, it } from "vitest";
import { allConceptMotions, getConceptMotion } from "./movement-motion";
import { movements } from "./movements";

describe("movement-specific concept previews", () => {
  it("maps every draft movement to a movement-specific conceptual motion", () => {
    const motions = allConceptMotions();
    expect(movements).toHaveLength(8);
    expect(motions).toHaveLength(8);

    for (const movement of movements) {
      const motion = getConceptMotion(movement.slug);
      expect(motion, `missing concept motion for ${movement.slug}`).toBeDefined();
      expect(motion?.kind).toBe(movement.slug);
      expect(motion?.description.length).toBeGreaterThan(20);
      expect(movement.animationStatus).toBe("conceptual-only");
      expect(movement.contentStatus).toBe("draft");
    }
  });

  it("uses distinct illustrative labels and never calls previews reviewed or validated", () => {
    const motions = allConceptMotions();
    expect(new Set(motions.map((motion) => motion.label)).size).toBe(motions.length);
    for (const motion of motions) {
      expect(motion.description.toLowerCase()).not.toMatch(/clinically validated|reviewed animation|degrees? of motion/);
      expect(["front", "side"]).toContain(motion.preferredView);
    }
  });

  it("returns undefined for unknown slugs", () => {
    expect(getConceptMotion("unknown-term")).toBeUndefined();
  });
});
