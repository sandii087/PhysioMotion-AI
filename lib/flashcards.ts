export type FlashcardRecord = {
  id: string;
  question: string;
  answer: string;
  source_kind: "user" | "generated" | "movement";
  created_at: string;
  last_reviewed_at: string | null;
  last_quality: number | null;
  next_review_at: string | null;
};

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

/**
 * Simple practice scheduling for a prototype. This is not a validated
 * spaced-repetition or clinical protocol.
 */
export function computeNextReviewAt(quality: number, from = new Date()): string {
  const clamped = Math.max(0, Math.min(5, Math.trunc(quality)));
  let delay: number;

  if (clamped <= 2) delay = 10 * MINUTE;
  else if (clamped === 3) delay = DAY;
  else if (clamped === 4) delay = 3 * DAY;
  else delay = 7 * DAY;

  return new Date(from.getTime() + delay).toISOString();
}

export function isCardDue(nextReviewAt: string | null, now = new Date()): boolean {
  if (!nextReviewAt) return true;
  const timestamp = new Date(nextReviewAt).getTime();
  if (Number.isNaN(timestamp)) return true;
  return timestamp <= now.getTime();
}

export function sortFlashcardsByReview(cards: FlashcardRecord[]): FlashcardRecord[] {
  return [...cards].sort((left, right) => {
    const leftDue = left.next_review_at ? new Date(left.next_review_at).getTime() : 0;
    const rightDue = right.next_review_at ? new Date(right.next_review_at).getTime() : 0;
    if (leftDue !== rightDue) return leftDue - rightDue;
    return new Date(right.created_at).getTime() - new Date(left.created_at).getTime();
  });
}
