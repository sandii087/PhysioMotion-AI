// Deterministic specialist workflows executed server-side before the model
// call. These are the app-side equivalents of the Rival workflow specs in
// AGENT_WORKFLOWS.md: they run real validated tools and fail honestly when
// inputs cannot be resolved (e.g. compare needs two known slugs).

import { getSpecialist, type SpecialistId } from "@/lib/agents/registry";
import { routeIntent, type RoutingDecision } from "@/lib/agents/router";
import { retrieveKnowledge, formatKnowledgeForPrompt } from "@/lib/knowledge/retrieve";
import {
  compareMovementsTool,
  createFlashcardsTool,
  createStudyScheduleTool,
  generateQuizTool,
  generateVivaTool,
  getMovementTool,
  listAnimationsTool,
  searchMovementsTool,
  type AnyToolResult,
  type LearningEventRow,
  summarizeLearningProgress,
} from "@/lib/tools/catalog";
import { getMovementBySlug, searchMovements } from "@/lib/movements";

export type WorkflowExecution = {
  routing: RoutingDecision;
  specialistId: SpecialistId;
  toolResults: Array<{ tool: string; ok: boolean; summary: string }>;
  /** System-prompt section appended by the chat route. */
  promptSection: string;
  /** Raw structured results (bounded) for trace/API use. */
  structuredResults: unknown[];
  /** Short attributed source labels (tool sources + retrieved docs), capped. */
  sources: string[];
};

function summarize(result: AnyToolResult<unknown>): string {
  if (!result.ok) return `${result.tool}: error — ${result.error}`;
  return `${result.tool}: ok`;
}

function extractSlug(text: string, fallback?: string | null): string | null {
  if (fallback && getMovementBySlug(fallback)) return fallback;
  const found = searchMovements(text);
  return found[0]?.slug ?? null;
}

function extractTwoSlugs(text: string): string[] {
  const known = searchMovements(text).map((m) => m.slug);
  // Preserve order of first appearance in the learner's text.
  const ordered = known
    .map((slug) => ({ slug, at: text.toLocaleLowerCase().indexOf(slug.replace(/-/g, " ")) }))
    .sort((a, b) => a.at - b.at)
    .map((row) => row.slug);
  return ordered.slice(0, 2);
}

/**
 * Run the deterministic tools for the routed intent.
 * `progressRows` must already be scoped to the authenticated user by the
 * caller; the workflow never invents progress data.
 */
export function runSpecialistWorkflow(input: {
  latestUserMessage: string;
  movementSlug?: string | null;
  progressRows?: LearningEventRow[];
}): WorkflowExecution {
  const routing = routeIntent(input.latestUserMessage, input.movementSlug);
  const specialist = getSpecialist(routing.specialistId);
  const results: AnyToolResult<unknown>[] = [];
  const slug = extractSlug(input.latestUserMessage, input.movementSlug);

  for (const tool of routing.tools) {
    switch (tool) {
      case "generate_quiz": {
        results.push(generateQuizTool({ slug: slug ?? undefined }));
        break;
      }
      case "generate_viva_questions": {
        if (slug) results.push(generateVivaTool({ slug }));
        else results.push(generateVivaTool({ slug: "" }));
        break;
      }
      case "create_flashcards": {
        results.push(createFlashcardsTool({ slugs: slug ? [slug] : undefined, query: slug ? undefined : input.latestUserMessage }));
        break;
      }
      case "create_study_schedule": {
        results.push(createStudyScheduleTool({ days: 7, minutesPerDay: 25 }));
        break;
      }
      case "get_student_progress": {
        if (input.progressRows) {
          const summary = summarizeLearningProgress(input.progressRows);
          results.push({
            ok: true,
            tool: "get_student_progress",
            data: summary as never,
            draft: true,
            sources: ["Authenticated learner's own learning_events rows (RLS-scoped by the caller)."],
          } as AnyToolResult<unknown>);
        } else {
          results.push({ ok: false, tool: "get_student_progress", error: "Progress data is not available in this execution context." });
        }
        break;
      }
      case "compare_movements": {
        const slugs = extractTwoSlugs(input.latestUserMessage);
        if (slugs.length === 2) results.push(compareMovementsTool({ slugs }));
        else results.push({ ok: false, tool: "compare_movements", error: "Comparison needs two known movements named in the message." });
        break;
      }
      case "list_animations": {
        results.push(listAnimationsTool({}));
        if (slug) results.push(getMovementTool({ slug }));
        break;
      }
      case "get_movement": {
        if (slug) results.push(getMovementTool({ slug }));
        else {
          const found = searchMovementsTool({ query: input.latestUserMessage, limit: 3 });
          results.push(found);
        }
        break;
      }
      default:
        break;
    }
  }

  const hits = retrieveKnowledge(input.latestUserMessage, 5);
  const toolSection = results
    .map((result) => {
      if (!result.ok) return `[tool:${result.tool}] unavailable: ${result.error}`;
      return `[tool:${result.tool}] ${JSON.stringify(result.data).slice(0, 2500)}`;
    })
    .join("\n");

  const promptSection = [
    `Selected specialist: ${specialist.name} (intent: ${routing.intent}).`,
    specialist.promptSection,
    routing.intent === "medical_boundary"
      ? "The learner's message appears to ask for personal diagnosis/treatment. Follow the hard rules above: no diagnosis or treatment, suggest a qualified clinician, offer general study concepts only."
      : "",
    toolSection ? `Deterministic tool results for this turn (verified app data; present quiz/flashcard/plan content from here, do not invent alternatives):\n${toolSection}` : "",
    formatKnowledgeForPrompt(hits),
  ]
    .filter(Boolean)
    .join("\n\n");

  const sourceLabels = [
    ...results.filter((r) => r.ok).flatMap((r) => r.sources),
    ...hits.map((hit) => hit.sourceLabel),
  ]
    .map((label) => label.replace(/\s+/g, " ").trim().slice(0, 140))
    .filter(Boolean)
    .filter((label, index, all) => all.indexOf(label) === index)
    .slice(0, 5);

  return {
    routing,
    specialistId: routing.specialistId,
    toolResults: results.map((result) => ({ tool: result.tool, ok: result.ok, summary: summarize(result) })),
    promptSection,
    structuredResults: results.filter((r) => r.ok).map((r) => r.data),
    sources: sourceLabels,
  };
}
