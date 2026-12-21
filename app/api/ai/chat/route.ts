import { NextResponse, type NextRequest } from "next/server";
import { encodeAgentActivity, type AgentActivity } from "@/lib/agents/activity";
import { getSpecialist } from "@/lib/agents/registry";
import { routeIntent } from "@/lib/agents/router";
import { createTrace, evaluateTrace, finalizeTrace, type ToolCallRecord } from "@/lib/agents/trace";
import { recordAgentTrace } from "@/lib/agents/trace-store";
import { runSpecialistWorkflow } from "@/lib/agents/workflow";
import { AiProviderError } from "@/lib/ai/errors";
import { streamGemini } from "@/lib/ai/gemini";
import { buildSystemPrompt } from "@/lib/ai/prompt";
import { askRival } from "@/lib/ai/rival";
import { parseAiChatRequest } from "@/lib/ai/validate";
import { getEntitlements } from "@/lib/entitlements";
import { recordAiUsageEvent, reserveAiUsage } from "@/lib/ai/usage";
import { checkRateLimit } from "@/lib/rate-limit";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { LearningEventRow } from "@/lib/tools/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BODY_BYTES = 64 * 1024;
const RATE_WINDOW_MS = 60_000;
const DEFAULT_RATE_LIMIT = 8;
const DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;
const DAILY_LIMITS: Record<string, number> = {
  free: 30,
  premium: 200,
  professional: 500,
  institutional: 1500,
};

function jsonError(message: string, status: number, extraHeaders?: HeadersInit) {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: {
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
        ...extraHeaders,
      },
    },
  );
}

function rateHeaders(result: { limit: number; remaining: number; resetAt: number }) {
  return {
    "x-ratelimit-limit": String(result.limit),
    "x-ratelimit-remaining": String(result.remaining),
    "x-ratelimit-reset": String(Math.ceil(result.resetAt / 1000)),
  };
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return jsonError("Sign-in is not configured on this deployment yet.", 503);
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return jsonError("The request is too large.", 413);
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return jsonError("Sign in to use the AI study partner.", 401);
  }

  const entitlements = await getEntitlements({
    id: user.id,
    email: user.email ?? null,
    displayName: null,
    educationStage: null,
    preferredLanguage: "en",
    role: null,
  });
  const limit = checkRateLimit(`ai-chat:${user.id}`, { limit: entitlements.aiChatLimitPerMinute, windowMs: RATE_WINDOW_MS });
  const limiterHeaders = rateHeaders(limit);

  if (!limit.allowed) {
    return jsonError("You're sending messages quickly. Wait a moment and try again.", 429, {
      ...limiterHeaders,
      "retry-after": String(limit.retryAfterSeconds),
    });
  }

  const dailyLimit = DAILY_LIMITS[entitlements.tier] ?? DAILY_LIMITS.free;
  const daily = checkRateLimit(`ai-chat-daily:${user.id}`, { limit: dailyLimit, windowMs: DAILY_WINDOW_MS });
  if (!daily.allowed) {
    return jsonError(
      `Daily AI usage limit reached for your ${entitlements.tier} plan (${dailyLimit} messages/day). Try again later or upgrade when payments are enabled.`,
      429,
      { ...limiterHeaders, "retry-after": String(daily.retryAfterSeconds), "x-dailylimit-limit": String(daily.limit), "x-dailylimit-remaining": "0" },
    );
  }

  let rawBody: unknown;
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) {
      return jsonError("The request is too large.", 413, limiterHeaders);
    }
    rawBody = JSON.parse(text);
  } catch {
    return jsonError("Send a valid JSON request body.", 400, limiterHeaders);
  }

  const parsed = parseAiChatRequest(rawBody);
  if (!parsed.ok) {
    return jsonError(parsed.error, 400, limiterHeaders);
  }

  const startedAt = Date.now();
  const latestUserMessage = [...parsed.value.messages].reverse().find((m) => m.role === "user")?.content ?? "";
  const preRouting = routeIntent(latestUserMessage, parsed.value.movementSlug);

  // Progress rows are fetched only for the progress intent and are scoped
  // server-side to the session user (RLS + explicit user filter). Clients
  // can never supply another user's rows.
  let progressRows: LearningEventRow[] | undefined;
  if (preRouting.intent === "progress") {
    const { data } = await supabase
      .from("learning_events")
      .select("event_type, movement_slug, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(500);
    progressRows = (data ?? []) as LearningEventRow[];
  }

  const workflow = runSpecialistWorkflow({
    latestUserMessage,
    movementSlug: parsed.value.movementSlug,
    progressRows,
  });
  const trace = createTrace({
    userIntent: latestUserMessage,
    selectedAgent: workflow.specialistId,
    provider: parsed.value.provider,
  });
  const toolCallRecords: ToolCallRecord[] = workflow.toolResults.map((row) => ({
    tool: row.tool,
    ok: row.ok,
    latencyMs: 0,
  }));

  const system = `${buildSystemPrompt(parsed.value.movementSlug)}\n\n${workflow.promptSection}`;
  const baseHeaders = {
    "content-type": "text/plain; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "x-agent-specialist": workflow.specialistId,
    "x-agent-intent": workflow.routing.intent,
    ...limiterHeaders,
  };

  // Concurrency-safe durable quota reservation when service-role DB is configured.
  // Atomically checks + records usage under a per-user DB lock.
  const reservation = await reserveAiUsage({
    userId: user.id,
    provider: parsed.value.provider,
    tier: entitlements.tier as "free" | "premium" | "professional" | "institutional",
    windowSeconds: 86400,
    limit: dailyLimit,
  });
  if (reservation && !reservation.allowed) {
    return jsonError(
      `Daily AI usage limit reached for your ${entitlements.tier} plan (${dailyLimit} messages/day). Try again later or upgrade when payments are enabled.`,
      429,
      { ...limiterHeaders, "retry-after": "3600", "x-dailylimit-limit": String(dailyLimit), "x-dailylimit-remaining": "0" },
    );
  }

  const specialistName = getSpecialist(workflow.specialistId).name;
  function buildActivity(input: {
    provider: string;
    fallbackProvider: string | null;
    streamed: boolean;
    evaluation: { taskCompleted: boolean; sourceAccuracy: string; toolCorrectness: string; falseSuccessClaim: boolean } | null;
  }): AgentActivity {
    return {
      specialistId: workflow.specialistId,
      specialistName,
      intent: workflow.routing.intent,
      provider: input.provider,
      fallbackProvider: input.fallbackProvider,
      streamed: input.streamed,
      tools: workflow.toolResults.map((row) => ({ tool: row.tool, ok: row.ok })),
      sources: workflow.sources,
      evaluation: input.evaluation
        ? { ...input.evaluation, taskCompleted: input.streamed ? null : input.evaluation.taskCompleted }
        : null,
    };
  }
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());

  try {
    if (parsed.value.provider === "rival") {
      let reply: string;
      try {
        reply = await askRival({
          messages: parsed.value.messages,
          system,
          signal: request.signal,
        });
      } catch (rivalError) {
        // Gemini fallback: preserve a working answer when Rival is down,
        // without masking client aborts. The fallback is recorded in the
        // trace and surfaced to the activity panel.
        const aborted = request.signal.aborted || (rivalError instanceof AiProviderError && rivalError.status === 499);
        if (aborted || !geminiConfigured) throw rivalError;
        const stream = await streamGemini({
          messages: parsed.value.messages,
          system,
          signal: request.signal,
        });
        if (!reservation) void recordAiUsageEvent({ userId: user.id, provider: "gemini", tier: entitlements.tier });
        const fallbackEvaluation = evaluateTrace({
          intent: workflow.routing.intent,
          toolCalls: toolCallRecords,
          finalResponse: null,
          errored: false,
          expectedTools: workflow.routing.tools,
        });
        void recordAgentTrace(
          finalizeTrace(trace, {
            toolCalls: toolCallRecords,
            toolResultsSummary: workflow.toolResults.map((row) => row.summary),
            errors: ["rival_provider_failed_gemini_fallback"],
            latencyMs: Date.now() - startedAt,
            finalResponse: null,
            evaluation: {
              ...fallbackEvaluation,
              taskCompleted: false,
              notes: [...fallbackEvaluation.notes, "gemini_fallback_after_rival_error", "streaming_response_not_buffered"],
            },
          }),
          user.id,
        );
        return new Response(stream, {
          status: 200,
          headers: {
            ...baseHeaders,
            "x-agent-fallback": "gemini",
            "x-agent-activity": encodeAgentActivity(
              buildActivity({ provider: "rival", fallbackProvider: "gemini", streamed: true, evaluation: fallbackEvaluation }),
            ),
          },
        });
      }
      if (!reservation) void recordAiUsageEvent({ userId: user.id, provider: "rival", tier: entitlements.tier });
      const evaluation = evaluateTrace({
        intent: workflow.routing.intent,
        toolCalls: toolCallRecords,
        finalResponse: reply,
        errored: false,
        expectedTools: workflow.routing.tools,
      });
      await recordAgentTrace(
        finalizeTrace(trace, {
          toolCalls: toolCallRecords,
          toolResultsSummary: workflow.toolResults.map((row) => row.summary),
          errors: [],
          latencyMs: Date.now() - startedAt,
          finalResponse: reply,
          evaluation,
        }),
        user.id,
      );
      return new Response(reply, {
        status: 200,
        headers: {
          ...baseHeaders,
          "x-agent-activity": encodeAgentActivity(
            buildActivity({ provider: "rival", fallbackProvider: null, streamed: false, evaluation }),
          ),
        },
      });
    }

    const stream = await streamGemini({
      messages: parsed.value.messages,
      system,
      signal: request.signal,
    });
    if (!reservation) void recordAiUsageEvent({ userId: user.id, provider: "gemini", tier: entitlements.tier });
    // Streaming responses are not buffered server-side, so the trace stores
    // tool/evaluation metadata without a final-response preview.
    const evaluation = evaluateTrace({
      intent: workflow.routing.intent,
      toolCalls: toolCallRecords,
      finalResponse: null,
      errored: false,
      expectedTools: workflow.routing.tools,
    });
    void recordAgentTrace(
      finalizeTrace(trace, {
        toolCalls: toolCallRecords,
        toolResultsSummary: workflow.toolResults.map((row) => row.summary),
        errors: [],
        latencyMs: Date.now() - startedAt,
        finalResponse: null,
        evaluation: { ...evaluation, taskCompleted: false, notes: [...evaluation.notes, "streaming_response_not_buffered"] },
      }),
      user.id,
    );
    return new Response(stream, {
      status: 200,
      headers: {
        ...baseHeaders,
        "x-agent-activity": encodeAgentActivity(
          buildActivity({ provider: "gemini", fallbackProvider: null, streamed: true, evaluation }),
        ),
      },
    });
  } catch (error) {
    if (error instanceof AiProviderError) {
      return jsonError(error.publicMessage, error.status, limiterHeaders);
    }
    return jsonError("The AI study partner is temporarily unavailable. Try again shortly.", 502, limiterHeaders);
  }
}
