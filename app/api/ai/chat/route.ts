import { NextResponse, type NextRequest } from "next/server";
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

  const system = buildSystemPrompt(parsed.value.movementSlug);
  const baseHeaders = {
    "content-type": "text/plain; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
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

  try {
    if (parsed.value.provider === "rival") {
      const reply = await askRival({
        messages: parsed.value.messages,
        system,
        signal: request.signal,
      });
      if (!reservation) void recordAiUsageEvent({ userId: user.id, provider: "rival", tier: entitlements.tier });
      return new Response(reply, { status: 200, headers: baseHeaders });
    }

    const stream = await streamGemini({
      messages: parsed.value.messages,
      system,
      signal: request.signal,
    });
    if (!reservation) void recordAiUsageEvent({ userId: user.id, provider: "gemini", tier: entitlements.tier });
    return new Response(stream, { status: 200, headers: baseHeaders });
  } catch (error) {
    if (error instanceof AiProviderError) {
      return jsonError(error.publicMessage, error.status, limiterHeaders);
    }
    return jsonError("The AI study partner is temporarily unavailable. Try again shortly.", 502, limiterHeaders);
  }
}
