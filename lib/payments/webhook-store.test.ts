import { afterEach, describe, expect, it } from "vitest";
import { getWebhookEventStore, InMemoryWebhookEventStore } from "@/lib/payments/webhook-store";

describe("InMemoryWebhookEventStore", () => {
  it("deduplicates by provider event id", async () => {
    const store = new InMemoryWebhookEventStore();
    expect(await store.hasEventId("evt_1")).toBe(false);
    await store.insertEvent({ provider_event_id: "evt_1", event_name: "subscription.activated", payload: {}, received_at: new Date().toISOString() });
    expect(await store.hasEventId("evt_1")).toBe(true);
    expect(await store.hasEventId("evt_2")).toBe(false);
  });
});

describe("getWebhookEventStore", () => {
  afterEach(() => {
    delete process.env.SUPABASE_SECRET_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_URL;
    delete process.env.PAYMENTS_ENABLED;
  });

  it("falls back to the in-process store outside production", async () => {
    const store = await getWebhookEventStore();
    expect(store).toBeInstanceOf(InMemoryWebhookEventStore);
  });

  it("rejects silent in-memory fallback for production payment processing", async () => {
    process.env.PAYMENTS_ENABLED = "true";
    await expect(getWebhookEventStore()).rejects.toThrow(/Durable webhook event storage/);
  });
});
