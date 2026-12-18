// Persistent webhook event deduplication store.
// Default is an in-process store (sufficient for single-instance
// deployments). If SUPABASE_SERVICE_ROLE_KEY (and a Supabase URL) are
// configured, deduplication is durable via the public.webhook_events
// table. No credentials are ever printed or exposed to the frontend.

import { createClient } from "@supabase/supabase-js";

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
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  if (!serviceKey || !url) {
    // Never silently fall back to in-memory storage for production
    // payment processing.
    if (process.env.PAYMENTS_ENABLED === "true") {
      throw new Error(
        "Durable webhook event storage requires SUPABASE_SERVICE_ROLE_KEY and a Supabase URL for production payment processing.",
      );
    }
    return defaultStore;
  }
  const client = createClient(url, serviceKey, { auth: { persistSession: false } });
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
