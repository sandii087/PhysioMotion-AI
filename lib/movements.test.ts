import { describe, expect, it } from "vitest";
import { getMovementBySlug, movements, searchMovements } from "./movements";

describe("movement catalog helpers", () => {
  it("returns the starter records as drafts with no unsupported validation claims", () => {
    expect(movements.length).toBeGreaterThan(0);
    expect(movements.every((movement) => movement.contentStatus === "draft")).toBe(true);
    expect(movements.every((movement) => movement.sources.length === 0)).toBe(true);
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
