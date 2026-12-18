import { describe, expect, it } from "vitest";
import { buildMovementQuiz, scoreQuiz } from "@/lib/quiz";

const movements = [
  { slug: "shoulder-abduction", name: "Shoulder Abduction", region: "Shoulder", shortDescription: "x", contentStatus: "draft", animationStatus: "draft" },
  { slug: "elbow-flexion", name: "Elbow Flexion", region: "Elbow", shortDescription: "x", contentStatus: "draft", animationStatus: "draft" },
  { slug: "hip-flexion", name: "Hip Flexion", region: "Hip", shortDescription: "x", contentStatus: "draft", animationStatus: "draft" },
] as any;

const motions = {
  "shoulder-abduction": { plane: "Frontal (coronal) plane", primaryMuscles: ["Deltoid (middle fibers)", "Supraspinatus"] },
  "elbow-flexion": { plane: "Sagittal plane", primaryMuscles: ["Biceps brachii", "Brachialis"] },
  "hip-flexion": { plane: "Sagittal plane", primaryMuscles: ["Iliopsoas"] },
} as any;

describe("quiz builder", () => {
  it("builds deterministic draft questions from movement records", () => {
    const q = buildMovementQuiz(movements, motions, 6);
    expect(q.length).toBeGreaterThan(0);
    expect(q.length).toBeLessThanOrEqual(6);
    expect(q[0]).toHaveProperty("prompt");
    expect(q[0]).toHaveProperty("correctAnswer");
  });

  it("scores answers", () => {
    const q = buildMovementQuiz(movements, motions, 3);
    const answers = Object.fromEntries(q.map((item) => [item.id, item.correctAnswer]));
    const result = scoreQuiz(q, answers);
    expect(result.total).toBe(q.length);
    expect(result.correct).toBeGreaterThanOrEqual(1);
  });
});
