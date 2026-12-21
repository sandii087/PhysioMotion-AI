// Request validation for POST /api/ai/tools. Kept separate from the route
// handler so it is unit-testable without a server.

import {
  compareMovementsTool,
  createFlashcardsTool,
  createStudyScheduleTool,
  generateQuizTool,
  generateVivaTool,
  getMovementTool,
  isToolName,
  listAnimationsTool,
  searchAnatomyStructuresTool,
  searchMovementsTool,
  summarizeLearningProgress,
  type AnyToolResult,
  type LearningEventRow,
  type ToolName,
} from "@/lib/tools/catalog";
import { createHash, timingSafeEqual } from "node:crypto";
import type { StructureType } from "@/lib/anatomy";

/**
 * Constant-time comparison for the server-to-server tool key
 * (`PHYSIOMOTION_TOOL_API_KEY`, sent as `x-physiomotion-tool-key` by the
 * Rival function bridge). Hashing first keeps lengths equal for
 * timingSafeEqual. Empty/missing values never match.
 */
export function isValidToolApiKey(provided: string | null | undefined, expected: string | null | undefined): boolean {
  if (!provided || !expected) return false;
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

/** Tools machine (server-to-server) auth may never call: student-scoped data. */
export const MACHINE_AUTH_FORBIDDEN_TOOLS: ReadonlySet<ToolName> = new Set(["get_student_progress"]);

export type ToolsApiRequest = { tool: ToolName; input: Record<string, unknown> };
export type ParseToolsResult = { ok: true; value: ToolsApiRequest } | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function parseToolsApiRequest(input: unknown): ParseToolsResult {
  if (!isRecord(input)) return { ok: false, error: "Send a JSON object with a tool name and input." };
  if (!isToolName(input.tool)) return { ok: false, error: "Choose a supported tool." };
  const rawInput = input.input === undefined ? {} : input.input;
  if (!isRecord(rawInput)) return { ok: false, error: "Tool input must be an object." };
  return { ok: true, value: { tool: input.tool, input: rawInput } };
}

function str(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}
function num(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}
function strArray(value: unknown): string[] | undefined {
  return Array.isArray(value) && value.every((v) => typeof v === "string") ? (value as string[]) : undefined;
}

/**
 * Execute a validated tool request. `progressRows` is supplied only by the
 * route handler, scoped server-side to the authenticated user; clients can
 * never pass rows (or a user id) through tool input.
 */
export function executeToolRequest(
  request: ToolsApiRequest,
  progressRows?: LearningEventRow[],
): AnyToolResult<unknown> {
  const input = request.input;
  switch (request.tool) {
    case "search_movements":
      return searchMovementsTool({ query: str(input.query) ?? "", limit: num(input.limit) });
    case "get_movement":
      return getMovementTool({ slug: str(input.slug) ?? "" });
    case "search_anatomy_structures": {
      const type = str(input.type) as StructureType | undefined;
      return searchAnatomyStructuresTool({ query: str(input.query) ?? "", type, limit: num(input.limit) });
    }
    case "compare_movements": {
      const slugs = strArray(input.slugs);
      if (!slugs) return { ok: false, tool: "compare_movements", error: "slugs must be an array of two movement slugs." };
      return compareMovementsTool({ slugs });
    }
    case "list_animations":
      return listAnimationsTool({ region: str(input.region) });
    case "generate_quiz":
      return generateQuizTool({
        slug: str(input.slug),
        region: str(input.region),
        count: num(input.count),
        seed: num(input.seed),
      });
    case "generate_viva_questions":
      return generateVivaTool({ slug: str(input.slug) ?? "", count: num(input.count) });
    case "create_flashcards":
      return createFlashcardsTool({ slugs: strArray(input.slugs), query: str(input.query), count: num(input.count) });
    case "create_study_schedule":
      return createStudyScheduleTool({
        days: num(input.days),
        minutesPerDay: num(input.minutesPerDay),
        weakRegions: strArray(input.weakRegions),
        startDate: str(input.startDate),
      });
    case "get_student_progress": {
      if (!progressRows) {
        return { ok: false, tool: "get_student_progress", error: "Progress data is unavailable for this request." };
      }
      return {
        ok: true,
        tool: "get_student_progress",
        data: summarizeLearningProgress(progressRows) as never,
        draft: true,
        sources: ["Authenticated learner's own learning_events rows (RLS-scoped by the caller)."],
      };
    }
    default:
      return { ok: false, tool: request.tool, error: "Unsupported tool." };
  }
}
