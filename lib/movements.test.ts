import { describe, expect, it } from "vitest";
import { getMovementBySlug, movements, searchMovements } from "./movements";

describe("movement catalog helpers", () => {
  it("keeps every starter record as an unreviewed draft with honest licensing notes", () => {
    expect(movements.length).toBe(39);
    expect(movements.every((movement) => movement.contentStatus === "draft")).toBe(true);
    const allowed = new Set(["none", "anatomical-draft"]);
    expect(movements.every((movement) => allowed.has(movement.animationStatus))).toBe(true);
    // All 39 currently have draft rigid-segment animations (unreviewed).
    expect(movements.every((movement) => movement.animationStatus === "anatomical-draft")).toBe(true);
    for (const movement of movements) {
      expect(movement.sources.length, `${movement.slug} should cite its anatomy source`).toBeGreaterThan(0);
      const joined = movement.sources.join(" ").toLowerCase();
      expect(joined.includes("cc by-sa") || joined.includes("cc by 4.0")).toBe(true);
      expect(joined).toContain("unreviewed draft");
    }
  });

  it("searches movement names and synonyms case-insensitively", () => {
    expect(searchMovements("SHOULDER ABDUCTION").map(({ slug }) => slug)).toContain("shoulder-abduction");
    expect(searchMovements("palm down").map(({ slug }) => slug)).toContain("forearm-pronation");
  });

  it("matches all query words across searchable content", () => {
    expect(searchMovements("ankle top foot").map(({ slug }) => slug)).toContain("ankle-dorsiflexion");
  });

  it("returns no result for unmatched terms", () => {
    expect(searchMovements("cervical ligament")).toEqual([]);
  });

  it("returns undefined for unknown slugs", () => {
    expect(getMovementBySlug("not-a-movement")).toBeUndefined();
  });
});
