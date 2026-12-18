import { describe, expect, it } from "vitest";
import { createSubscription, getSubscription } from "@/lib/payments/razorpay";
import type { PaymentConfig } from "@/lib/payments/config";

const config: PaymentConfig = {
  paymentsEnabled: true,
  razorpayKeyId: "rzp_test_keyid",
  razorpayKeySecret: "secret",
  webhookSecret: null,
  allowTestMode: false,
  plans: {} as PaymentConfig["plans"],
  testMode: true,
};

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

describe("createSubscription", () => {
  it("posts to the subscriptions endpoint and returns the subscription", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetchImpl = async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), init });
      return jsonResponse(200, { id: "sub_1", status: "created" });
    };
    const result = await createSubscription(config, {
      planId: "plan_X",
      customer: { email: "student@example.com" },
    }, { fetchImpl });
    expect(result.data.id).toBe("sub_1");
    expect(calls[0]?.url).toContain("/v1/subscriptions");
    expect(calls[0]?.init?.method).toBe("POST");
    expect(String(calls[0]?.init?.body)).toContain("plan_X");
  });
  it("throws on HTTP error", async () => {
    const fetchImpl = async () => jsonResponse(400, { error: "bad" });
    await expect(
      createSubscription(config, { planId: "plan_X", customer: {} }, { fetchImpl }),
    ).rejects.toThrow();
  });
});

describe("getSubscription", () => {
  it("fetches a single subscription", async () => {
    const fetchImpl = async () => jsonResponse(200, { id: "sub_1", status: "active" });
    const result = await getSubscription(config, "sub_1", { fetchImpl });
    expect(result.id).toBe("sub_1");
  });
});
