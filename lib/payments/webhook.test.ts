import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  classifyWebhookEvent,
  extractEventId,
  extractEventName,
  parseWebhookSignature,
  verifyWebhookSignature,
  WebhookEventDeduper,
} from "@/lib/payments/webhook";

function sign(rawBody: string, secret: string, timestamp?: number): string {
  const t = timestamp ?? Math.floor(Date.now() / 1000);
  const v1 = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  return `t=${t},v1=${v1}`;
}

describe("parseWebhookSignature", () => {
  it("parses a valid signature", () => {
    const sig = sign("{}", "s");
    const parsed = parseWebhookSignature(sig);
    expect(parsed).not.toBeNull();
    expect(parsed?.timestamp).toBeGreaterThan(0);
    expect(parsed?.signature).toMatch(/^[0-9a-f]{64}$/);
  });
  it("rejects malformed signatures", () => {
    expect(parseWebhookSignature("garbage")).toBeNull();
    expect(parseWebhookSignature("t=1,v1=zz")).toBeNull();
  });
});

describe("verifyWebhookSignature", () => {
  const secret = "whsec_test";
  it("accepts a valid signature", () => {
    const raw = '{"event":"subscription.active"}';
    expect(verifyWebhookSignature(raw, sign(raw, secret), secret)).toBe(true);
  });
  it("rejects a tampered body", () => {
    const raw = '{"event":"subscription.active"}';
    const bad = sign('{"event":"subscription.cancelled"}', secret);
    expect(verifyWebhookSignature(raw, bad, secret)).toBe(false);
  });
  it("rejects a missing signature", () => {
    expect(verifyWebhookSignature("{}", null, secret)).toBe(false);
  });
  it("rejects a stale timestamp", () => {
    const raw = "{}";
    const sig = sign(raw, secret, Math.floor(Date.now() / 1000) - 601);
    expect(verifyWebhookSignature(raw, sig, secret)).toBe(false);
  });
});

describe("event helpers", () => {
  it("extracts event name from top level and wrapped payload", () => {
    expect(extractEventName({ event: "subscription.created" })).toBe("subscription.created");
    expect(extractEventName({ payload: { event: "subscription.cancelled", id: "evt_1" } })).toBe("subscription.cancelled");
  });
  it("extracts event id", () => {
    expect(extractEventId({ event: "x", id: "evt_1" })).toBe("evt_1");
    expect(extractEventId({ payload: { id: "evt_2" } })).toBe("evt_2");
  });
});

describe("classifyWebhookEvent", () => {
  it("classifies activation, deactivation and refund events", () => {
    expect(classifyWebhookEvent("subscription.created")).toBe("activate");
    expect(classifyWebhookEvent("subscription.active")).toBe("activate");
    expect(classifyWebhookEvent("payment.captured")).toBe("activate");
    expect(classifyWebhookEvent("subscription.cancelled")).toBe("deactivate");
    expect(classifyWebhookEvent("subscription.expired")).toBe("deactivate");
    expect(classifyWebhookEvent("payment.refunded")).toBe("refund");
    expect(classifyWebhookEvent("subscription.updated")).toBe("ignore");
    expect(classifyWebhookEvent("payment.failed")).toBe("ignore");
    expect(classifyWebhookEvent("unknown.event")).toBe("ignore");
  });
});

describe("WebhookEventDeduper", () => {
  it("prevents duplicate processing", () => {
    const deduper = new WebhookEventDeduper();
    expect(deduper.has("evt_1")).toBe(false);
    deduper.add("evt_1");
    expect(deduper.has("evt_1")).toBe(true);
    expect(deduper.has("evt_2")).toBe(false);
  });
});
