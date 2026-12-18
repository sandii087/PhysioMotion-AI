import { describe, expect, it } from "vitest";
import { computeNextReviewAt, isCardDue, sortFlashcardsByReview, type FlashcardRecord } from "./flashcards";

const base = new Date("2026-01-01T12:00:00.000Z");

describe("flashcard practice scheduling", () => {
  it("schedules short and longer intervals by review quality", () => {
    expect(computeNextReviewAt(1, base)).toBe("2026-01-01T12:10:00.000Z");
    expect(computeNextReviewAt(3, base)).toBe("2026-01-02T12:00:00.000Z");
    expect(computeNextReviewAt(4, base)).toBe("2026-01-04T12:00:00.000Z");
    expect(computeNextReviewAt(5, base)).toBe("2026-01-08T12:00:00.000Z");
  });

  it("clamps out-of-range quality values", () => {
    expect(computeNextReviewAt(-20, base)).toBe("2026-01-01T12:10:00.000Z");
    expect(computeNextReviewAt(99, base)).toBe("2026-01-08T12:00:00.000Z");
  });

  it("treats new and past-due cards as due", () => {
    expect(isCardDue(null, base)).toBe(true);
    expect(isCardDue("2025-12-31T00:00:00.000Z", base)).toBe(true);
    expect(isCardDue("2026-01-02T00:00:00.000Z", base)).toBe(false);
  });

  it("sorts due cards ahead of future reviews", () => {
    const card = (id: string, next_review_at: string | null): FlashcardRecord => ({
      id,
      question: "Q",
      answer: "A",
      source_kind: "user",
      created_at: "2026-01-01T00:00:00.000Z",
      last_reviewed_at: null,
      last_quality: null,
      next_review_at,
    });

    const sorted = sortFlashcardsByReview([
      card("future", "2026-02-01T00:00:00.000Z"),
      card("new", null),
      card("past", "2025-12-01T00:00:00.000Z"),
    ]);

    expect(sorted.map((item) => item.id)).toEqual(["new", "past", "future"]);
  });
});
