import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/payments/webhook/route";
import { registerSubscription } from "@/lib/payments/subscriptions";

const SECRET = "whsec_test";

function sign(raw: string): string {
  // Official Razorpay webhook signature: plain hex HMAC of the raw body.
  return createHmac("sha256", SECRET).update(raw).digest("hex");
}

function makeRequest(raw: string, signature?: string) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (signature) headers["x-razorpay-signature"] = signature;
  return new NextRequest("http://localhost/api/payments/webhook", {
    method: "POST",
    headers,
    body: raw,
  });
}

async function post(raw: string, signature?: string) {
  const res = await POST(makeRequest(raw, signature));
  return { status: res.status, body: await res.json() };
}

describe("webhook route", () => {
  afterEach(() => {
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    delete process.env.PAYMENTS_ENABLED;
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_ALLOW_TEST_MODE;
  });

  it("rejects requests without a webhook secret configured", async () => {
    process.env.PAYMENTS_ENABLED = "true";
    const result = await post("{}", "deadbeef");
    expect(result.status).toBe(503);
  });

  it("rejects a missing or invalid signature", async () => {
    process.env.PAYMENTS_ENABLED = "true";
    process.env.RAZORPAY_WEBHOOK_SECRET = SECRET;
    const result = await post("{}", undefined);
    expect(result.status).toBe(401);
    const bad = await post("{}", "nothex");
    expect(bad.status).toBe(401);
    const legacy = await post("{}", "t=1,v1=abc");
    expect(legacy.status).toBe(401);
  });

  it("accepts a validly signed event and dedupes repeats", async () => {
    process.env.RAZORPAY_KEY_ID = "rzp_test_keyid";
    process.env.RAZORPAY_ALLOW_TEST_MODE = "true";
    process.env.RAZORPAY_WEBHOOK_SECRET = SECRET;
    const raw = JSON.stringify({ event: "subscription.created", payload: { subscription: { id: "sub_9" } } });
    const result = await post(raw, sign(raw));
    expect(result.status).toBe(200);
    expect(result.body.status).toBe("ok");
    const duplicate = await post(raw, sign(raw));
    expect(duplicate.status).toBe(200);
    expect(duplicate.body.status).toBe("duplicate");
  });

  it("activates a registered subscription from a subscription.activated event", async () => {
    process.env.RAZORPAY_KEY_ID = "rzp_test_keyid";
    process.env.RAZORPAY_ALLOW_TEST_MODE = "true";
    process.env.RAZORPAY_WEBHOOK_SECRET = SECRET;
    await registerSubscription({
      id: "sub_1",
      userId: "user_1",
      planId: "plan_UDRVcegfiBaSbW",
      cents: 999,
      status: "pending",
      createdAt: new Date().toISOString(),
    });
    const raw = JSON.stringify({ event: "subscription.activated", payload: { subscription: { id: "sub_1", plan_id: "plan_UDRVcegfiBaSbW" }, payment: { status: "captured", amount: 999, currency: "USD" } } });
    const result = await post(raw, sign(raw));
    expect(result.status).toBe(200);
    const record = await import("@/lib/payments/subscriptions").then((m) => m.getSubscriptionForUser("user_1"));
    expect(record?.status).toBe("active");
  });
});
