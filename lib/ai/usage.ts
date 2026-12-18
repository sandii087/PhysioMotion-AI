import "server-only";

import { createClient } from "@supabase/supabase-js";

type UsageTier = "free" | "premium" | "professional" | "institutional";

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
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
