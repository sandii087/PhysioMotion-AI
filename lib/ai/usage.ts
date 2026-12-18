import "server-only";

import { createClient } from "@supabase/supabase-js";

type UsageTier = "free" | "premium" | "professional" | "institutional";

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

function currentEnvironment(): "test" | "live" {
  return process.env.PAYMENTS_ENABLED === "true" ? "live" : "test";
}

export async function recordAiUsageEvent(input: {
  userId: string;
  provider: "gemini" | "rival";
  tier: UsageTier;
}): Promise<void> {
  const client = getServiceClient();
  if (!client) return;
  try {
    await client.from("ai_usage_events").insert({
      user_id: input.userId,
      provider: input.provider,
      tier: input.tier,
      environment: currentEnvironment(),
    });
  } catch {
    // Best-effort: usage recording must not break chat responses.
  }
}

export async function getDailyAiUsageCount(userId: string): Promise<number | null> {
  const client = getServiceClient();
  if (!client) return null;
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error } = await client
    .from("ai_usage_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since);
  if (error) return null;
  return count ?? 0;
}

// Durable atomic quota reservation. Returns null when DB not configured.
export async function reserveAiUsage(input: {
  userId: string;
  provider: "gemini" | "rival";
  tier: UsageTier;
  windowSeconds: number;
  limit: number;
}): Promise<{ allowed: boolean; count: number; limit: number } | null> {
  const client = getServiceClient();
  if (!client) return null;
  try {
    const { data, error } = await client.rpc("reserve_ai_usage", {
      p_user_id: input.userId,
      p_provider: input.provider,
      p_tier: input.tier,
      p_window_seconds: input.windowSeconds,
      p_limit: input.limit,
      p_environment: currentEnvironment(),
    });
    if (error || !data || typeof data !== "object") return null;
    const result = data as Record<string, unknown>;
    if (typeof result.allowed !== "boolean" || typeof result.count !== "number" || typeof result.limit !== "number") {
      return null;
    }
    return { allowed: result.allowed, count: result.count, limit: result.limit };
  } catch {
    return null;
  }
}
