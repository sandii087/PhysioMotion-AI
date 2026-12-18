import type { MovementRecord } from "@/lib/movements";
import type { AnatomyMotion } from "@/lib/anatomy-motions";

export type QuizQuestion = {
  id: string;
  kind: "multiple_choice" | "short_answer";
  prompt: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
  sourceLabel: string;
};

function shuffle<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let s = seed;
  for (let i = out.length - 1; i > 0; i -= 1) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function buildMovementQuiz(
  movements: MovementRecord[],
  motions: Record<string, AnatomyMotion | undefined>,
  count = 8,
  seed = 42,
): QuizQuestion[] {
  const questions: QuizQuestion[] = [];
  const pool = movements.filter((m) => m.contentStatus !== "published" || true);

  for (const movement of pool) {
    const motion = motions[movement.slug];
    const wrongRegions = shuffle(
      pool.map((m) => m.region).filter((r) => r !== movement.region),
      movement.name.length + 3,
    );
    const regionOptions = shuffle([movement.region, ...wrongRegions.slice(0, 3)], movement.name.length + 7).slice(0, 4);
    if (regionOptions.length >= 3) {
      questions.push({
        id: `${movement.slug}-region`,
        kind: "multiple_choice",
        prompt: `Which region best describes ${movement.name.toLowerCase()}?`,
        options: regionOptions,
        correctAnswer: movement.region,
        explanation: `${movement.name} is listed under ${movement.region}. This is draft educational content, not a clinical assessment.`,
        sourceLabel: `Draft movement record: ${movement.name}`,
      });
    }

    if (motion?.plane) {
      const wrongPlanes = ["Sagittal plane", "Frontal (coronal) plane", "Transverse plane"].filter(
        (p) => p.toLowerCase() !== motion.plane.toLowerCase(),
      );
      const options = shuffle([motion.plane, ...wrongPlanes], movement.name.length + 11).slice(0, 3);
      questions.push({
        id: `${movement.slug}-plane`,
        kind: "multiple_choice",
        prompt: `Which plane is most associated with ${movement.name.toLowerCase()} in this draft model?`,
        options,
        correctAnswer: motion.plane,
        explanation: `Draft motion metadata lists ${motion.plane}. Confirm with a trusted anatomy source before clinical or exam use.`,
        sourceLabel: `Draft motion: ${movement.name}`,
      });
    }

    if (motion?.primaryMuscles?.length) {
      questions.push({
        id: `${movement.slug}-muscles`,
        kind: "short_answer",
        prompt: `Name one primary muscle mapped to ${movement.name.toLowerCase()} in this draft illustration.`,
        correctAnswer: motion.primaryMuscles[0],
        explanation: `Draft mapped muscles: ${motion.primaryMuscles.join(", ")}. Mapping is educational and unreviewed.`,
        sourceLabel: `Draft motion mapping: ${movement.name}`,
      });
    }
  }

  return shuffle(questions, seed).slice(0, count);
}

export function scoreQuiz(
  questions: QuizQuestion[],
  answers: Record<string, string>,
): { correct: number; total: number; results: Array<{ id: string; correct: boolean; answer: string; expected: string }> } {
  const results = questions.map((q) => {
    const answer = (answers[q.id] ?? "").trim();
    const expected = q.correctAnswer.trim();
    const isCorrect =
      q.kind === "short_answer"
        ? expected.toLowerCase().split(/\s+/).some((token) => token.length > 3 && answer.toLowerCase().includes(token.toLowerCase())) ||
          answer.toLowerCase() === expected.toLowerCase()
        : answer.toLowerCase() === expected.toLowerCase();
    return { id: q.id, correct: isCorrect, answer, expected };
  });
  return { correct: results.filter((r) => r.correct).length, total: results.length, results };
}
