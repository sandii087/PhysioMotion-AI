import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  classifyWebhookEvent,
  extractEventId,
  extractEventName,
  verifyWebhookSignature,
  WebhookEventDeduper,
} from "@/lib/payments/webhook";

function sign(rawBody: string, secret: string): string {
  // Official Razorpay webhook signature: plain hex HMAC-SHA256 of the
  // exact raw request body, keyed with the webhook secret.
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

describe("verifyWebhookSignature", () => {
  const secret = "whsec_test";
  it("accepts a valid signature", () => {
    const raw = '{"event":"subscription.activated"}';
    expect(verifyWebhookSignature(raw, sign(raw, secret), secret)).toBe(true);
  });
  it("rejects a tampered body", () => {
    const raw = '{"event":"subscription.activated"}';
    const bad = sign('{"event":"subscription.cancelled"}', secret);
    expect(verifyWebhookSignature(raw, bad, secret)).toBe(false);
  });
  it("rejects a missing signature", () => {
    expect(verifyWebhookSignature("{}", null, secret)).toBe(false);
  });
  it("rejects the old t=...,v1=... format", () => {
    const raw = "{}";
    const legacy = "t=1,v1=abc";
    expect(verifyWebhookSignature(raw, legacy, secret)).toBe(false);
  });
  it("rejects malformed signatures", () => {
    expect(verifyWebhookSignature("{}", "nothex", secret)).toBe(false);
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

describe("classifyWebhookEvent (official Razorpay event names)", () => {
  it("classifies activation, deactivation and refund events", () => {
    expect(classifyWebhookEvent("subscription.activated")).toBe("activate");
    expect(classifyWebhookEvent("subscription.charged")).toBe("activate");
    expect(classifyWebhookEvent("payment.captured")).toBe("activate");
    expect(classifyWebhookEvent("subscription.cancelled")).toBe("deactivate");
    expect(classifyWebhookEvent("payment.refunded")).toBe("refund");
  });
  it("ignores subscription creation, updates and failures", () => {
    expect(classifyWebhookEvent("subscription.created")).toBe("ignore");
    expect(classifyWebhookEvent("subscription.updated")).toBe("ignore");
    expect(classifyWebhookEvent("subscription.authenticated")).toBe("ignore");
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
