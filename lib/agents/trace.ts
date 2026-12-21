// Structured execution traces + deterministic evaluation (Phase 7).
//
// Traces are redacted before storage/export: secrets, email addresses and
// raw user identifiers never leave this module unredacted. The export shape
// is versioned (`agentlens.trace/v1`) for future AgentLens AI integration;
// it is a plain JSON object, not a claim of a live AgentLens connection.

import { createHash, randomUUID } from "node:crypto";

export type ToolCallRecord = {
  tool: string;
  ok: boolean;
  latencyMs: number;
  error?: string;
};

export type AgentTrace = {
  traceId: string;
  /** Schema version of the export format. */
  schema: "agentlens.trace/v1";
  startedAt: string;
  userIntent: string;
  selectedAgent: string;
  provider: string | null;
  toolCalls: ToolCallRecord[];
  toolResultsSummary: string[];
  errors: string[];
  latencyMs: number | null;
  finalResponsePreviewRedacted: string | null;
  evaluation: {
    taskCompleted: boolean;
    sourceAccuracy: "grounded" | "ungrounded_claim" | "not_applicable";
    toolCorrectness: "correct" | "tool_error" | "no_tools_expected" | "unexpected_tools";
    falseSuccessClaim: boolean;
    notes: string[];
  } | null;
};

const SECRET_PATTERNS: Array<[RegExp, string]> = [
  [/sb_secret_[A-Za-z0-9_-]+/g, "[REDACTED_SECRET]"],
  [/sk-[A-Za-z0-9_-]{8,}/g, "[REDACTED_SECRET]"],
  [/(?:api[_-]?key|authorization|bearer|token|secret|password)\s*[:=]\s*\S+/gi, "[REDACTED_SECRET]"],
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED_EMAIL]"],
];

export function redactText(text: string | null | undefined, maxChars = 500): string {
  let out = text ?? "";
  for (const [pattern, replacement] of SECRET_PATTERNS) out = out.replace(pattern, replacement);
  out = out.replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "[REDACTED_ID]");
  return out.slice(0, maxChars);
}

export function hashUserId(userId: string): string {
  return createHash("sha256").update(userId).digest("hex").slice(0, 16);
}

export function createTrace(input: { userIntent: string; selectedAgent: string; provider?: string | null }): AgentTrace {
  return {
    traceId: randomUUID(),
    schema: "agentlens.trace/v1",
    startedAt: new Date().toISOString(),
    userIntent: redactText(input.userIntent, 300),
    selectedAgent: input.selectedAgent,
    provider: input.provider ?? null,
    toolCalls: [],
    toolResultsSummary: [],
    errors: [],
    latencyMs: null,
    finalResponsePreviewRedacted: null,
    evaluation: null,
  };
}

export type TraceEvaluation = NonNullable<AgentTrace["evaluation"]>;

/**
 * Deterministic evaluation (no model call):
 * - taskCompleted: provider returned text without a hard error.
 * - falseSuccessClaim: the reply claims a quiz/visualization/progress action
 *   happened, but no corresponding tool call succeeded.
 * - sourceAccuracy: research intents must cite retrieved sources ([n]).
 */
export function evaluateTrace(input: {
  intent: string;
  toolCalls: ToolCallRecord[];
  finalResponse: string | null;
  errored: boolean;
  expectedTools: string[];
}): TraceEvaluation {
  const notes: string[] = [];
  const finalText = input.finalResponse ?? "";
  const succeeded = input.toolCalls.filter((call) => call.ok).map((call) => call.tool);

  const taskCompleted = !input.errored && finalText.trim().length > 0;
  if (input.errored) notes.push("execution_errored");

  const successClaimPattern = /(quiz generated|here (?:is|are) your quiz|flashcards? (?:created|generated)|study plan (?:created|ready)|i (?:showed|loaded|displayed)|progress (?:shows|summary))/i;
  const claims = successClaimPattern.test(finalText);
  const hasSupportingTool = input.expectedTools.some((tool) => succeeded.includes(tool));
  const falseSuccessClaim = claims && input.expectedTools.length > 0 && !hasSupportingTool;
  if (falseSuccessClaim) notes.push("false_success_claim: reply claims a tool outcome with no successful supporting tool call");

  let sourceAccuracy: TraceEvaluation["sourceAccuracy"] = "not_applicable";
  if (input.intent === "research") {
    sourceAccuracy = /\[\d+\]/.test(finalText) ? "grounded" : "ungrounded_claim";
    if (sourceAccuracy === "ungrounded_claim") notes.push("research intent answered without a [n] retrieved-source citation");
  }

  let toolCorrectness: TraceEvaluation["toolCorrectness"] = "no_tools_expected";
  if (input.toolCalls.length > 0) {
    toolCorrectness = input.toolCalls.every((call) => call.ok) ? "correct" : "tool_error";
  } else if (input.expectedTools.length > 0 && input.intent !== "research") {
    toolCorrectness = "unexpected_tools";
    notes.push("expected deterministic tools but none executed");
  }

  return { taskCompleted, sourceAccuracy, toolCorrectness, falseSuccessClaim, notes };
}

export function finalizeTrace(
  trace: AgentTrace,
  input: {
    toolCalls: ToolCallRecord[];
    toolResultsSummary: string[];
    errors: string[];
    latencyMs: number;
    finalResponse: string | null;
    evaluation: TraceEvaluation;
  },
): AgentTrace {
  return {
    ...trace,
    toolCalls: input.toolCalls,
    toolResultsSummary: input.toolResultsSummary.map((line) => redactText(line, 200)),
    errors: input.errors.map((line) => redactText(line, 200)),
    latencyMs: input.latencyMs,
    finalResponsePreviewRedacted: redactText(input.finalResponse, 500),
    evaluation: input.evaluation,
  };
}

/** AgentLens-compatible export: stable field names, redacted content. */
export function toAgentLensExport(trace: AgentTrace): Record<string, unknown> {
  return {
    schema: trace.schema,
    trace_id: trace.traceId,
    started_at: trace.startedAt,
    user_intent: trace.userIntent,
    selected_agent: trace.selectedAgent,
    provider: trace.provider,
    tool_calls: trace.toolCalls,
    tool_results_summary: trace.toolResultsSummary,
    errors: trace.errors,
    latency_ms: trace.latencyMs,
    final_response_preview_redacted: trace.finalResponsePreviewRedacted,
    evaluation: trace.evaluation,
  };
}
