export type LearningEventType = "view" | "animation_play" | "comparison";

/**
 * Fire-and-forget learning activity tracker. The server route authenticates
 * the session and decides whether anything is persisted; guests are ignored.
 */
export function recordLearningEvent(movementSlug: string, eventType: LearningEventType): void {
  if (typeof window === "undefined") return;

  void fetch("/api/learning-events", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ movementSlug, eventType }),
    keepalive: true,
  }).catch(() => {
    // Activity tracking is best-effort and must never interrupt learning.
  });
}
