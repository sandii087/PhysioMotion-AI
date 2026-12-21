// Deterministic intent routing (no model call, no spend).
// The orchestrator routes every learner message to exactly one specialist
// before any provider model is invoked.

import type { SpecialistId } from "@/lib/agents/registry";
import type { ToolName } from "@/lib/tools/catalog";

export type AgentIntent =
  | "medical_boundary"
  | "quiz"
  | "viva"
  | "flashcards"
  | "study_plan"
  | "progress"
  | "compare_movements"
  | "visualization"
  | "research"
  | "anatomy_explanation"
  | "general";

export type RoutingDecision = {
  intent: AgentIntent;
  specialistId: SpecialistId;
  /** Deterministic tools the chat route should execute before prompting. */
  tools: ToolName[];
  matchedSignals: string[];
  confidence: "high" | "medium" | "low";
};

function has(text: string, terms: string[]): string | null {
  for (const term of terms) if (text.includes(term)) return term;
  return null;
}

export function routeIntent(latestUserMessage: string, movementSlug?: string | null): RoutingDecision {
  const text = latestUserMessage.toLocaleLowerCase();

  // Guardrail first: personal symptoms / diagnosis / treatment requests are
  // routed to the orchestrator's educational-boundary handling, never to a
  // clinical specialist.
  const medical = has(text, ["diagnose", "diagnosis", "i have pain", "my knee hurts", "my shoulder hurts", "treat my", "treatment for my", "should i take", "prescribe", "my injury", "what is wrong with"]);
  if (medical) {
    return { intent: "medical_boundary", specialistId: "orchestrator", tools: [], matchedSignals: [medical], confidence: "high" };
  }

  const quiz = has(text, ["quiz", "mcq", "multiple choice", "test me", "exam question"]);
  if (quiz) return { intent: "quiz", specialistId: "examination-revision", tools: ["generate_quiz"], matchedSignals: [quiz], confidence: "high" };

  const viva = has(text, ["viva", "ask me a question", "ask me questions", "probe me", "oral exam"]);
  if (viva) return { intent: "viva", specialistId: "examination-revision", tools: ["generate_viva_questions"], matchedSignals: [viva], confidence: "high" };

  const flashcards = has(text, ["flashcard", "flash card", "cards for", "revise these terms"]);
  if (flashcards) return { intent: "flashcards", specialistId: "examination-revision", tools: ["create_flashcards"], matchedSignals: [flashcards], confidence: "high" };

  const plan = has(text, ["study plan", "study schedule", "revision plan", "plan my study", "schedule my", "revise in"]);
  if (plan) return { intent: "study_plan", specialistId: "study-planning", tools: ["create_study_schedule"], matchedSignals: [plan], confidence: "high" };

  const progress = has(text, ["my progress", "how am i doing", "weak topics", "what should i revise", "my learning"]);
  if (progress) return { intent: "progress", specialistId: "study-planning", tools: ["get_student_progress"], matchedSignals: [progress], confidence: "high" };

  const compare = has(text, ["compare", "versus", " vs ", "difference between"]);
  if (compare) return { intent: "compare_movements", specialistId: "anatomy-biomechanics", tools: ["compare_movements"], matchedSignals: [compare], confidence: "high" };

  const visualize = has(text, ["show me", "show it", "visualize", "visualise", "3d", "animation", "in the viewer", "on the model", "highlight"]);
  if (visualize) return { intent: "visualization", specialistId: "movement-visualization", tools: ["list_animations"], matchedSignals: [visualize], confidence: "high" };

  const research = has(text, ["evidence", "research", "study showing", "papers", "citation", "source for", "reference"]);
  if (research) return { intent: "research", specialistId: "educational-research", tools: [], matchedSignals: [research], confidence: "medium" };

  const anatomy = has(text, ["muscle", "bone", "joint", "plane", "axis", "explain", "what is", "movement", "abduction", "flexion", "rotation"]);
  if (anatomy) {
    return {
      intent: "anatomy_explanation",
      specialistId: movementSlug ? "anatomy-biomechanics" : "anatomy-biomechanics",
      tools: ["get_movement"],
      matchedSignals: [anatomy],
      confidence: "medium",
    };
  }

  return { intent: "general", specialistId: "orchestrator", tools: [], matchedSignals: [], confidence: "low" };
}
