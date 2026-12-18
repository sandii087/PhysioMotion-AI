import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/payments/webhook/route";
import { registerSubscription } from "@/lib/payments/subscriptions";

const SECRET = "whsec_test";

function sign(raw: string): string {
  const t = Math.floor(Date.now() / 1000);
  const v1 = createHmac("sha256", SECRET).update(`${t}.${raw}`).digest("hex");
  return `t=${t},v1=${v1}`;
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
  });

  it("rejects requests without a webhook secret configured", async () => {
    process.env.PAYMENTS_ENABLED = "true";
    const result = await post("{}", "t=1,v1=abc");
    expect(result.status).toBe(503);
  });

  it("rejects a missing or invalid signature", async () => {
    process.env.PAYMENTS_ENABLED = "true";
    process.env.RAZORPAY_WEBHOOK_SECRET = SECRET;
    const result = await post("{}", undefined);
    expect(result.status).toBe(401);
    const bad = await post("{}", "t=1,v1=nothex");
    expect(bad.status).toBe(401);
  });

  it("accepts a validly signed event and dedupes repeats", async () => {
    process.env.PAYMENTS_ENABLED = "true";
    process.env.RAZORPAY_WEBHOOK_SECRET = SECRET;
    const raw = JSON.stringify({ event: "subscription.created", payload: { subscription: { id: "sub_9" } } });
    const result = await post(raw, sign(raw));
    expect(result.status).toBe(200);
    expect(result.body.status).toBe("ok");
    const duplicate = await post(raw, sign(raw));
    expect(duplicate.status).toBe(200);
    expect(duplicate.body.status).toBe("duplicate");
  });

  it("activates a registered subscription from a subscription.active event", async () => {
    process.env.PAYMENTS_ENABLED = "true";
    process.env.RAZORPAY_WEBHOOK_SECRET = SECRET;
    registerSubscription({
      id: "sub_1",
      userId: "user_1",
      planId: "plan_UDRVcegfiBaSbW",
    cents: 999,
      status: "cancelled",
      createdAt: new Date().toISOString(),
    });
    const raw = JSON.stringify({ event: "subscription.active", payload: { subscription: { id: "sub_1" } } });
    const result = await post(raw, sign(raw));
    expect(result.status).toBe(200);
    const record = await import("@/lib/payments/subscriptions").then((m) => m.getSubscriptionForUser("user_1"));
    expect(record?.status).toBe("active");
  });
});
