import { describe, expect, it } from "vitest";
import { routeIntent } from "@/lib/agents/router";
import { runSpecialistWorkflow } from "@/lib/agents/workflow";
import { createTrace, evaluateTrace, finalizeTrace, redactText, toAgentLensExport } from "@/lib/agents/trace";
import { decodeAgentActivity, encodeAgentActivity } from "@/lib/agents/activity";
import { MACHINE_AUTH_FORBIDDEN_TOOLS, executeToolRequest, isValidToolApiKey, parseToolsApiRequest } from "@/lib/agents/tools-api";
import { parseViewerTool } from "@/lib/anatomy-tools";
import { findKnowledgeDuplicate, retrieveKnowledge, validateKnowledgeCandidate, KNOWLEDGE_STATS } from "@/lib/knowledge/retrieve";
import { compareMovementsTool, getMovementTool, listAnimationsTool, viewerToolsForMovement } from "@/lib/tools/catalog";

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

describe("server-to-server tool key", () => {
  it("accepts only the exact configured key", () => {
    expect(isValidToolApiKey("s3cretbridge", "s3cretbridge")).toBe(true);
    expect(isValidToolApiKey("wrong", "s3cretbridge")).toBe(false);
    expect(isValidToolApiKey("", "s3cretbridge")).toBe(false);
    expect(isValidToolApiKey("s3cretbridge", "")).toBe(false);
    expect(isValidToolApiKey(null, "s3cretbridge")).toBe(false);
    expect(isValidToolApiKey("s3cretbridge", undefined)).toBe(false);
  });

  it("never allows machine auth to read student progress", () => {
    expect(MACHINE_AUTH_FORBIDDEN_TOOLS.has("get_student_progress")).toBe(true);
    expect(MACHINE_AUTH_FORBIDDEN_TOOLS.has("search_movements")).toBe(false);
  });
});

describe("agent activity header payload", () => {
  it("round-trips specialist, tools, sources and evaluation (incl. unicode)", () => {
    const activity = {
      specialistId: "examination-revision",
      specialistName: "Examination & Revision — draft",
      intent: "quiz",
      provider: "rival",
      fallbackProvider: null,
      streamed: false,
      tools: [{ tool: "generate_quiz", ok: true }],
      sources: ["Z-Anatomy / BodyParts3D (CC BY-SA 4.0)"],
      evaluation: { taskCompleted: true, sourceAccuracy: "not_applicable", toolCorrectness: "correct", falseSuccessClaim: false },
    };
    const decoded = decodeAgentActivity(encodeAgentActivity(activity));
    expect(decoded).toEqual(activity);
    expect(decodeAgentActivity("not-base64-json")).toBeNull();
    expect(decodeAgentActivity(null)).toBeNull();
  });
});

describe("complete student learning journey (deterministic, app-side)", () => {
  it("visualize -> retrieve -> validated viewer action -> quiz, all draft-labelled", () => {
    // Step 1: visualization specialist + knowledge retrieval + viewer tool.
    const show = runSpecialistWorkflow({ latestUserMessage: "Show me shoulder abduction in 3D" });
    expect(show.specialistId).toBe("movement-visualization");
    expect(show.toolResults.every((row) => row.ok)).toBe(true);
    expect(show.sources.length).toBeGreaterThan(0);
    const viewerTools = viewerToolsForMovement("shoulder-abduction", true);
    expect(viewerTools).toHaveLength(1);
    expect(parseViewerTool(viewerTools[0]).ok).toBe(true);

    // Step 2: examination specialist generates a grounded draft quiz.
    const quiz = runSpecialistWorkflow({ latestUserMessage: "Quiz me on shoulder abduction" });
    expect(quiz.specialistId).toBe("examination-revision");
    expect(quiz.toolResults[0]?.ok).toBe(true);
    expect(quiz.promptSection).toContain("generate_quiz");
    expect(quiz.promptSection.toLowerCase()).toContain("draft");
    expect(quiz.sources.length).toBeGreaterThan(0);
  });

  it("serves the newly sourced movements through catalog tools", () => {
    expect(getMovementTool({ slug: "shoulder-extension" }).ok).toBe(true);
    expect(getMovementTool({ slug: "elbow-extension" }).ok).toBe(true);
    const animations = listAnimationsTool({});
    expect(animations.ok).toBe(true);
    if (animations.ok) {
      const slugs = animations.data.animations.map((a) => a.slug);
      expect(slugs).toContain("shoulder-extension");
      expect(slugs).toContain("toe-flexion");
      expect(animations.data.totalMovements).toBe(51);
    }
  });
});
