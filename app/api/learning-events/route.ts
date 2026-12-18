import { NextResponse, type NextRequest } from "next/server";
import { getMovementBySlug } from "@/lib/movements";
import { checkRateLimit } from "@/lib/rate-limit";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const allowedEventTypes = new Set(["view", "animation_play", "comparison"]);
const RATE_LIMIT = 60;
const RATE_WINDOW_MS = 60_000;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "cache-control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) return jsonError("Learning activity is not configured.", 503);

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return jsonError("Sign in to record learning activity.", 401);

  const limit = checkRateLimit(`learning-event:${user.id}`, { limit: RATE_LIMIT, windowMs: RATE_WINDOW_MS });
  if (!limit.allowed) return jsonError("Too many activity updates. Try again in a moment.", 429);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Send a valid JSON body.", 400);
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonError("Send a movement slug and event type.", 400);
  }

  const { movementSlug, eventType } = body as Record<string, unknown>;
  if (typeof movementSlug !== "string") return jsonError("A movement slug is required.", 400);
  if (typeof eventType !== "string" || !allowedEventTypes.has(eventType)) {
    return jsonError("This activity type is not supported.", 400);
  }
  const movement = getMovementBySlug(movementSlug);
  if (!movement) return jsonError("The movement term was not found.", 400);

  const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const { data: recent } = await supabase
    .from("learning_events")
    .select("id")
    .eq("user_id", user.id)
    .eq("event_type", eventType)
    .contains("event_metadata", { movementSlug: movement.slug })
    .gte("created_at", since)
    .limit(1);

  if (recent && recent.length > 0) {
    return NextResponse.json({ recorded: true, deduplicated: true }, { headers: { "cache-control": "no-store" } });
  }

  const { error } = await supabase.from("learning_events").insert({
    user_id: user.id,
    movement_id: null,
    event_type: eventType,
    event_metadata: {
      movementSlug: movement.slug,
      movementName: movement.name,
      contentStatus: movement.contentStatus,
      catalog: "local-draft",
    },
  });

  if (error) return jsonError("The activity could not be recorded.", 500);

  return NextResponse.json({ recorded: true }, { headers: { "cache-control": "no-store" } });
}
