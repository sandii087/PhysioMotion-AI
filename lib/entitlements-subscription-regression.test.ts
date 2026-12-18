import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSubscriptionForUser: vi.fn(),
}));

vi.mock("@/lib/payments/subscriptions", () => ({
  getSubscriptionForUser: mocks.getSubscriptionForUser,
}));

import { getEntitlements } from "@/lib/entitlements";

describe("getEntitlements subscription selection", () => {
  beforeEach(() => {
    process.env.RAZORPAY_ALLOW_TEST_MODE = "true";
    process.env.PAYMENT_TEST_ALLOWED_EMAILS = "test@example.com";
    process.env.RAZORPAY_PREMIUM_MONTHLY_PLAN_ID = "plan_UDRVcegfiBaSbW";
    delete process.env.PAYMENTS_ENABLED;
  });
  afterEach(() => {
    vi.resetAllMocks();
    delete process.env.RAZORPAY_ALLOW_TEST_MODE;
    delete process.env.PAYMENT_TEST_ALLOWED_EMAILS;
    delete process.env.RAZORPAY_PREMIUM_MONTHLY_PLAN_ID;
    delete process.env.PAYMENTS_ENABLED;
  });

  it("returns active premium when valid paid subscription exists (older paid not overridden by newer pending)", async () => {
    mocks.getSubscriptionForUser.mockResolvedValue({
      id: "sub_old_paid",
      userId: "u1",
      planId: "plan_UDRVcegfiBaSbW",
      cents: 999,
      status: "active",
      createdAt: "2026-02-01T00:00:00Z",
      environment: "test",
      paidThroughAt: "2099-04-01T00:00:00Z",
      lastPaymentId: "pay_1",
    });

    const ent = await getEntitlements({ id: "u1", email: "test@example.com", displayName: null, educationStage: null, preferredLanguage: "en", role: null });
    expect(ent.isActivePaid).toBe(true);
    expect(ent.tier).toBe("premium");
    expect(ent.planKey).toBe("premium_monthly");
  });

  it("returns free when newest record is pending and no valid paid record is selected", async () => {
    mocks.getSubscriptionForUser.mockResolvedValue({
      id: "sub_new_pending",
      userId: "u1",
      planId: "plan_UDRVcegfiBaSbW",
      cents: 999,
      status: "pending",
      createdAt: "2026-02-20T00:00:00Z",
      environment: "test",
      paidThroughAt: null,
      lastPaymentId: null,
    });

    const ent = await getEntitlements({ id: "u1", email: "test@example.com", displayName: null, educationStage: null, preferredLanguage: "en", role: null });
    expect(ent.isActivePaid).toBe(false);
    expect(ent.tier).toBe("free");
  });
});
