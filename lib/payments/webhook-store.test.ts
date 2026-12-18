import { describe, expect, it } from "vitest";
import { InMemoryWebhookEventStore } from "@/lib/payments/webhook-store";

describe("InMemoryWebhookEventStore", () => {
  it("deduplicates by provider event id", async () => {
    const store = new InMemoryWebhookEventStore();
    expect(await store.hasEventId("evt_1")).toBe(false);
    await store.insertEvent({ provider_event_id: "evt_1", event_name: "subscription.active", payload: {}, received_at: new Date().toISOString() });
    expect(await store.hasEventId("evt_1")).toBe(true);
    expect(await store.hasEventId("evt_2")).toBe(false);
  });
});
