// Persistent webhook event deduplication store.
// Default is an in-process store (sufficient for single-instance
// deployments). If a Supabase secret key (and URL) are configured,
// deduplication is durable via the public.webhook_events table.
// Preferred env: SUPABASE_SECRET_KEY (new sb_secret_... format).
// Backward-compatible fallback: SUPABASE_SERVICE_ROLE_KEY.
// No credentials are ever printed or exposed to the frontend.

import { createSupabaseAdminClient, getSupabaseSecretKey, getSupabaseUrl } from "@/lib/supabase/admin";

export interface StoredWebhookEvent {
  provider_event_id: string;
  event_name: string;
  payload: unknown;
  received_at: string;
  environment?: "test" | "live";
}

export interface WebhookEventStore {
  hasEventId(eventId: string): Promise<boolean>;
  insertEvent(event: StoredWebhookEvent): Promise<void>;
}

export class InMemoryWebhookEventStore implements WebhookEventStore {
  private readonly seen = new Set<string>();

  async hasEventId(eventId: string): Promise<boolean> {
    return this.seen.has(eventId);
  }

  async insertEvent(event: StoredWebhookEvent): Promise<void> {
    this.seen.add(event.provider_event_id);
  }
}

const defaultStore = new InMemoryWebhookEventStore();

export async function getWebhookEventStore(): Promise<WebhookEventStore> {
  const serviceKey = getSupabaseSecretKey();
  const url = getSupabaseUrl();
  if (!serviceKey || !url) {
    // Never silently fall back to in-memory storage for hosted payment processing.
    const durableRequired = process.env.PAYMENTS_ENABLED === "true" || (process.env.RAZORPAY_ALLOW_TEST_MODE === "true" && Boolean(process.env.VERCEL));
    if (durableRequired) {
      throw new Error(
        "Durable webhook event storage requires SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY) and a Supabase URL for hosted payment processing.",
      );
    }
    return defaultStore;
  }
  const _client = createSupabaseAdminClient();
  if (!_client) return defaultStore;
  const client = _client;
  return {
    async hasEventId(eventId: string): Promise<boolean> {
      const { data } = await client
        .from("webhook_events")
        .select("id")
        .eq("provider_event_id", eventId)
        .maybeSingle();
      return !!data;
    },
    async insertEvent(event: StoredWebhookEvent): Promise<void> {
      const environment = event.environment ?? (process.env.PAYMENTS_ENABLED === "true" ? "live" : "test");
      const { error } = await client
        .from("webhook_events")
        .upsert({ ...event, environment }, { onConflict: "provider_event_id" });
      if (error) throw error;
    },
  };
}
