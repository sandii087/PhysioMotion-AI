// Multi-agent registry (Phase 2).
//
// The existing Rival agent "PhysioMotion AI — Physiotherapy Learning Assistant"
// (9bc68de1-72e0-4693-8e9b-c375897efb74) remains the orchestrator. Specialists
// are deterministic app-side roles first (no extra model calls, no extra
// run-balance spend); Rival-side sub-agent records are tracked separately in
// AGENTIC_UPGRADE_REPORT.md and must never be claimed from this file alone.

import type { ToolName } from "@/lib/tools/catalog";

export type SpecialistId =
  | "orchestrator"
  | "anatomy-biomechanics"
  | "educational-research"
  | "examination-revision"
  | "study-planning"
  | "movement-visualization";

export type Specialist = {
  id: SpecialistId;
  name: string;
  /** Rival-side record status: verified only when an actual Rival call returned it. */
  rivalStatus: "orchestrator-existing" | "app-side-deterministic" | "rival-subagent-created" | "not-created";
  rivalAgentId: string | null;
  purpose: string;
  allowedTools: ToolName[];
  promptSection: string;
};

export const ORCHESTRATOR_RIVAL_AGENT_ID = "9bc68de1-72e0-4693-8e9b-c375897efb74";

export const specialists: Record<SpecialistId, Specialist> = {
  orchestrator: {
    id: "orchestrator",
    name: "PhysioMotion AI Orchestrator",
    rivalStatus: "orchestrator-existing",
    rivalAgentId: ORCHESTRATOR_RIVAL_AGENT_ID,
    purpose: "Routes intent to a specialist or deterministic tool, enforces educational boundaries, and composes the final answer.",
    allowedTools: ["search_movements", "get_movement", "search_anatomy_structures", "compare_movements", "list_animations", "get_student_progress"],
    promptSection:
      "You are the PhysioMotion orchestrator. Answer the learner directly using the retrieved draft context and tool results provided. Stay within educational scope.",
  },
  "anatomy-biomechanics": {
    id: "anatomy-biomechanics",
    name: "Anatomy and Biomechanics Specialist",
    rivalStatus: "rival-subagent-created",
    rivalAgentId: "2106c8e0-9b4c-4994-86ab-9668da4aeb71",
    purpose: "Explains movements, joints, planes/axes, draft muscle mappings and structure relations from the local corpus only.",
    allowedTools: ["search_movements", "get_movement", "search_anatomy_structures", "compare_movements"],
    promptSection:
      "Act as the Anatomy and Biomechanics Specialist. Explain only what the retrieved draft context supports: definition, joint, plane/axis, draft muscle mapping and limitations. Label every mapping as an unreviewed draft and never invent ranges of motion.",
  },
  "educational-research": {
    id: "educational-research",
    name: "Educational Research Specialist",
    rivalStatus: "rival-subagent-created",
    rivalAgentId: "6a7edf33-caea-438b-bff4-a53777d02748",
    purpose: "Answers evidence questions strictly from retrieved, attributed corpus documents; states uncertainty when the corpus is silent.",
    allowedTools: ["search_movements", "get_movement", "search_anatomy_structures"],
    promptSection:
      "Act as the Educational Research Specialist. Use only the retrieved sources, cite them as [1], [2], and say plainly when the local draft corpus does not contain verified evidence. Never invent a paper, DOI, statistic or citation.",
  },
  "examination-revision": {
    id: "examination-revision",
    name: "Examination and Revision Specialist",
    rivalStatus: "rival-subagent-created",
    rivalAgentId: "d86634d6-f7c5-45af-908a-aff850e49dd5",
    purpose: "Generates draft quizzes, viva prompts and flashcards deterministically from local records; no clinical competency scoring.",
    allowedTools: ["generate_quiz", "generate_viva_questions", "create_flashcards", "search_movements"],
    promptSection:
      "Act as the Examination and Revision Specialist. Present the deterministically generated questions exactly as provided in tool results. Mark all answers as draft self-checks and do not present scores as clinical competency.",
  },
  "study-planning": {
    id: "study-planning",
    name: "Personalized Study Planning Specialist",
    rivalStatus: "rival-subagent-created",
    rivalAgentId: "a95b9381-a545-46a6-b0c0-9bff7e4a4d71",
    purpose: "Builds study schedules from learner-stated weak regions and, when authorized rows exist, the learner's own progress summary.",
    allowedTools: ["create_study_schedule", "create_flashcards", "get_student_progress", "search_movements"],
    promptSection:
      "Act as the Personalized Study Planning Specialist. Build the plan only from the provided schedule tool result and the learner's own progress summary when present. If progress data is unavailable, say so instead of assuming performance.",
  },
  "movement-visualization": {
    id: "movement-visualization",
    name: "Movement Visualization Specialist",
    rivalStatus: "rival-subagent-created",
    rivalAgentId: "9dafc386-424a-4b45-b74b-2cfc0a534bce",
    purpose: "Selects a draft movement/structure and emits allowlisted viewer commands; never arbitrary code.",
    allowedTools: ["list_animations", "search_movements", "get_movement", "search_anatomy_structures"],
    promptSection:
      "Act as the Movement Visualization Specialist. When showing a movement helps, append at most one [[viewer:{...}]] load_motion command for a slug present in the tool results, and briefly say what the learner will see, including that the illustration is a draft.",
  },
};

export function getSpecialist(id: SpecialistId): Specialist {
  return specialists[id];
}
