import { describe, expect, it } from "vitest";
import { routeIntent } from "@/lib/agents/router";
import { runSpecialistWorkflow } from "@/lib/agents/workflow";
import { createTrace, evaluateTrace, finalizeTrace, redactText, toAgentLensExport } from "@/lib/agents/trace";
import { executeToolRequest, parseToolsApiRequest } from "@/lib/agents/tools-api";
import { findKnowledgeDuplicate, retrieveKnowledge, validateKnowledgeCandidate, KNOWLEDGE_STATS } from "@/lib/knowledge/retrieve";
import { compareMovementsTool, viewerToolsForMovement } from "@/lib/tools/catalog";

describe("agent router", () => {
  it("routes quiz intent to examination specialist", () => {
    const decision = routeIntent("Quiz me on shoulder abduction");
    expect(decision.intent).toBe("quiz");
    expect(decision.specialistId).toBe("examination-revision");
    expect(decision.tools).toContain("generate_quiz");
  });

  it("routes personal pain to medical boundary with no tools", () => {
    const decision = routeIntent("I have pain in my shoulder, diagnose me");
    expect(decision.intent).toBe("medical_boundary");
    expect(decision.tools).toEqual([]);
  });

  it("routes visualization and compare intents", () => {
    expect(routeIntent("Show me hip flexion in 3D").specialistId).toBe("movement-visualization");
    expect(routeIntent("Compare shoulder flexion and shoulder extension").intent).toBe("compare_movements");
  });
});

describe("specialist workflow (first end-to-end)", () => {
  it("generates a grounded quiz for a known movement", () => {
    const run = runSpecialistWorkflow({ latestUserMessage: "Quiz me on shoulder abduction" });
    expect(run.specialistId).toBe("examination-revision");
    expect(run.toolResults[0]?.ok).toBe(true);
    expect(run.promptSection).toContain("generate_quiz");
    expect(run.promptSection).toContain("draft");
  });

  it("fails honestly when compare lacks two known movements", () => {
    const run = runSpecialistWorkflow({ latestUserMessage: "Compare teleportation and invisibility" });
    expect(run.toolResults.some((row) => !row.ok)).toBe(true);
  });
});

describe("tools api validation", () => {
  it("rejects unknown tools and non-object input", () => {
    expect(parseToolsApiRequest({ tool: "run_javascript", input: {} }).ok).toBe(false);
    expect(parseToolsApiRequest({ tool: "generate_quiz", input: [] }).ok).toBe(false);
  });

  it("executes search and compare tools deterministically", () => {
    const parsed = parseToolsApiRequest({ tool: "search_movements", input: { query: "knee" } });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      const result = executeToolRequest(parsed.value);
      expect(result.ok).toBe(true);
    }
    const compared = compareMovementsTool({ slugs: ["shoulder-flexion", "shoulder-abduction"] });
    expect(compared.ok).toBe(true);
  });

  it("progress tool is unavailable without server-scoped rows", () => {
    const result = executeToolRequest({ tool: "get_student_progress", input: { userId: "someone-else" } });
    expect(result.ok).toBe(false);
  });
});

describe("knowledge retrieval", () => {
  it("retrieves attributed draft documents and never claims reviewed status", () => {
    const hits = retrieveKnowledge("shoulder abduction deltoid", 5);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((hit) => hit.reviewStatus === "draft")).toBe(true);
    expect(KNOWLEDGE_STATS.reviewedOrPublished).toBe(0);
  });

  it("detects duplicates and rejects unreviewed imports claiming published status", () => {
    expect(findKnowledgeDuplicate("shoulder-abduction")).toBeDefined();
    expect(validateKnowledgeCandidate({ slug: "x", title: "X", sourceUrl: null, license: null, reviewStatus: "draft" }).ok).toBe(false);
    expect(
      validateKnowledgeCandidate({ slug: "x", title: "X", sourceUrl: "https://example.org/x", license: "CC BY-SA 4.0", reviewStatus: "published" }).ok,
    ).toBe(false);
  });
});

describe("viewer tool allowlist boundary", () => {
  it("only emits allowlisted load_motion for known animated movements", () => {
    expect(viewerToolsForMovement("shoulder-abduction")).toEqual([
      { action: "load_motion", movementSlug: "shoulder-abduction", play: true },
    ]);
    expect(viewerToolsForMovement("not-a-movement")).toEqual([]);
  });
});

describe("traces", () => {
  it("redacts secrets and emails", () => {
    const redacted = redactText("key sb_secret_abc123 user a@b.com token=xyz");
    expect(redacted).not.toContain("sb_secret_abc123");
    expect(redacted).not.toContain("a@b.com");
    expect(redacted).toContain("[REDACTED");
  });

  it("flags false success claims and grounds research answers", () => {
    const evaluation = evaluateTrace({
      intent: "quiz",
      toolCalls: [],
      finalResponse: "Here is your quiz, generated!",
      errored: false,
      expectedTools: ["generate_quiz"],
    });
    expect(evaluation.falseSuccessClaim).toBe(true);

    const research = evaluateTrace({
      intent: "research",
      toolCalls: [],
      finalResponse: "Textbooks say so [1].",
      errored: false,
      expectedTools: [],
    });
    expect(research.sourceAccuracy).toBe("grounded");
  });

  it("exports AgentLens-compatible redacted shape", () => {
    const trace = finalizeTrace(createTrace({ userIntent: "explain x", selectedAgent: "orchestrator" }), {
      toolCalls: [],
      toolResultsSummary: [],
      errors: [],
      latencyMs: 12,
      finalResponse: "done",
      evaluation: { taskCompleted: true, sourceAccuracy: "not_applicable", toolCorrectness: "no_tools_expected", falseSuccessClaim: false, notes: [] },
    });
    const exported = toAgentLensExport(trace);
    expect(exported.schema).toBe("agentlens.trace/v1");
    expect(exported.trace_id).toBe(trace.traceId);
  });
});
