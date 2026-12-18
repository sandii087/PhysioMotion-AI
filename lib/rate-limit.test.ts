import { afterEach, describe, expect, it } from "vitest";
import { checkRateLimit, resetRateLimitsForTests } from "./rate-limit";

afterEach(() => {
  resetRateLimitsForTests();
});

describe("in-memory rate limiter", () => {
  it("allows requests up to the limit and then blocks until the window resets", () => {
    const start = 1_000_000;
    expect(checkRateLimit("user-a", { limit: 2, windowMs: 10_000 }, start).allowed).toBe(true);
    expect(checkRateLimit("user-a", { limit: 2, windowMs: 10_000 }, start + 100).allowed).toBe(true);

    const blocked = checkRateLimit("user-a", { limit: 2, windowMs: 10_000 }, start + 200);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(10);

    const afterReset = checkRateLimit("user-a", { limit: 2, windowMs: 10_000 }, start + 10_001);
    expect(afterReset.allowed).toBe(true);
    expect(afterReset.remaining).toBe(1);
  });

  it("isolates buckets by key", () => {
    expect(checkRateLimit("user-a", { limit: 1, windowMs: 60_000 }, 500).allowed).toBe(true);
    expect(checkRateLimit("user-a", { limit: 1, windowMs: 60_000 }, 500).allowed).toBe(false);
    expect(checkRateLimit("user-b", { limit: 1, windowMs: 60_000 }, 500).allowed).toBe(true);
  });
});
