import { NextResponse, type NextRequest } from "next/server";
import {
  MACHINE_AUTH_FORBIDDEN_TOOLS,
  executeToolRequest,
  isValidToolApiKey,
  parseToolsApiRequest,
} from "@/lib/agents/tools-api";
import { checkRateLimit } from "@/lib/rate-limit";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { LearningEventRow } from "@/lib/tools/catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16 * 1024;
const RATE_LIMIT = 30;
const RATE_WINDOW_MS = 60_000;

function jsonError(message: string, status: number, extraHeaders?: HeadersInit) {
  return NextResponse.json(
    { error: message },
    { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff", ...extraHeaders } },
  );
}

/**
 * Structured tool endpoint for specialist agents.
 * Auth (either):
 * - signed-in session (browser app; required for get_student_progress), or
 * - server-to-server tool key (`x-physiomotion-tool-key` matching the
 *   server-only PHYSIOMOTION_TOOL_API_KEY env var) used by the Rival
 *   function bridge. Machine auth can never call student-scoped tools.
 * The Rival *management* key is never accepted here and must never be
 * deployed to Vercel. Progress rows are fetched server-side scoped to the
 * session user; clients cannot supply a user id.
 */
export async function POST(request: NextRequest) {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) return jsonError("The request is too large.", 413);

  const providedToolKey = request.headers.get("x-physiomotion-tool-key");
  const expectedToolKey = process.env.PHYSIOMOTION_TOOL_API_KEY?.trim();
  const machineAuth = isValidToolApiKey(providedToolKey, expectedToolKey);
  if (providedToolKey && expectedToolKey && !machineAuth) {
    return jsonError("Invalid tool key.", 401);
  }

  let userId: string | null = null;
  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>> | null = null;
  if (!machineAuth) {
    if (!isSupabaseConfigured()) return jsonError("Sign-in is not configured on this deployment yet.", 503);
    supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) return jsonError("Sign in to use agent tools.", 401);
    userId = user.id;
  }

  const limit = checkRateLimit(`ai-tools:${userId ?? "machine"}`, { limit: RATE_LIMIT, windowMs: RATE_WINDOW_MS });
  const limiterHeaders = {
    "x-ratelimit-limit": String(limit.limit),
    "x-ratelimit-remaining": String(limit.remaining),
    "x-ratelimit-reset": String(Math.ceil(limit.resetAt / 1000)),
  };
  if (!limit.allowed) {
    return jsonError("You're sending tool requests quickly. Wait a moment and try again.", 429, {
      ...limiterHeaders,
      "retry-after": String(limit.retryAfterSeconds),
    });
  }

  let rawBody: unknown;
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) return jsonError("The request is too large.", 413, limiterHeaders);
    rawBody = JSON.parse(text);
  } catch {
    return jsonError("Send a valid JSON request body.", 400, limiterHeaders);
  }

  const parsed = parseToolsApiRequest(rawBody);
  if (!parsed.ok) return jsonError(parsed.error, 400, limiterHeaders);

  if (machineAuth && MACHINE_AUTH_FORBIDDEN_TOOLS.has(parsed.value.tool)) {
    return jsonError("This tool requires a signed-in student session.", 403, limiterHeaders);
  }

  let progressRows: LearningEventRow[] | undefined;
  if (parsed.value.tool === "get_student_progress" && supabase && userId) {
    const { data, error } = await supabase
      .from("learning_events")
      .select("event_type, movement_slug, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) return jsonError("Progress data is unavailable right now.", 502, limiterHeaders);
    progressRows = (data ?? []) as LearningEventRow[];
  }

  const result = executeToolRequest(parsed.value, progressRows);
  const status = result.ok ? 200 : 400;
  return NextResponse.json(result, {
    status,
    headers: { "cache-control": "no-store", "x-content-type-options": "nosniff", ...limiterHeaders },
  });
}
