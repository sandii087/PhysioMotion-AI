import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  getSubscriptionById: vi.fn(),
  getSubscription: vi.fn(),
  getPlan: vi.fn(),
  getPayment: vi.fn(),
  processVerifiedPaymentAtomically: vi.fn(),
  createSupabaseAdminClient: vi.fn(),
  isAuthorizedTestPayer: vi.fn(() => true),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ auth: { getUser: mocks.getUser } }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: mocks.createSupabaseAdminClient,
}));
vi.mock("@/lib/payments/subscriptions", () => ({
  getSubscriptionById: mocks.getSubscriptionById,
}));
vi.mock("@/lib/payments/razorpay", () => ({
  getSubscription: mocks.getSubscription,
  getPlan: mocks.getPlan,
  getPayment: mocks.getPayment,
  formatRazorpayErrorForClient: (e: unknown) => (e instanceof Error ? e.message : "err"),
  formatRazorpayErrorForLog: (e: unknown) => (e instanceof Error ? e.message : "err"),
}));
vi.mock("@/lib/payments/activate-verified", () => ({
  processVerifiedPaymentAtomically: mocks.processVerifiedPaymentAtomically,
}));
vi.mock("@/lib/entitlements", () => ({
  isAuthorizedTestPayer: mocks.isAuthorizedTestPayer,
}));

import { POST } from "@/app/api/payments/reconcile/route";

function req(body?: unknown) {
  return new Request("http://localhost/api/payments/reconcile", { method: "POST", body: body ? JSON.stringify(body) : undefined, headers: { "content-type": "application/json" } });
}

describe("reconcile route", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    process.env.RAZORPAY_KEY_ID = "rzp_test_123";
    process.env.RAZORPAY_KEY_SECRET = "secret";
    process.env.RAZORPAY_WEBHOOK_SECRET = "whsec";
    process.env.RAZORPAY_ALLOW_TEST_MODE = "true";
    process.env.PAYMENTS_ENABLED = "false";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SECRET_KEY = "sb_secret_test_fixture_not_a_real_key";
    process.env.OWNER_EMAILS = "owner@example.com";
    process.env.PAYMENT_TEST_ALLOWED_EMAILS = "test@example.com";
    process.env.RAZORPAY_PREMIUM_MONTHLY_PLAN_ID = "plan_UDRVcegfiBaSbW";
    process.env.RAZORPAY_PREMIUM_ANNUAL_PLAN_ID = "plan_UDRaxcZtqtaKUF";
    process.env.RAZORPAY_PROFESSIONAL_MONTHLY_PLAN_ID = "plan_UDRbmYRN8f9Obj";
    process.env.RAZORPAY_PROFESSIONAL_ANNUAL_PLAN_ID = "plan_UDRcOTs5BsHBZc";
    process.env.RAZORPAY_INSTITUTIONAL_MONTHLY_PLAN_ID = "plan_UDRdDbZFbAjrtn";
    process.env.RAZORPAY_INSTITUTIONAL_ANNUAL_PLAN_ID = "plan_UDRdpWrqfPXcZ0";
    mocks.getUser.mockResolvedValue({ data: { user: { id: "u1", email: "test@example.com" } }, error: null });
    mocks.isAuthorizedTestPayer.mockReturnValue(true);
  });

  it("skips newer unpaid subscription and reconciles older paid subscription", async () => {
    // candidates from DB: newest first
    mocks.createSupabaseAdminClient.mockReturnValue({
      from: (table: string) => {
        if (table === "user_subscriptions") return {
          select: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: [
            { razorpay_subscription_id: "sub_new_unpaid", plan_id: "plan_UDRVcegfiBaSbW", status: "pending" },
            { razorpay_subscription_id: "sub_old_paid", plan_id: "plan_UDRVcegfiBaSbW", status: "pending" },
          ] }) }) }) })
        };
        if (table === "payment_plans") return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { amount_usd: "9.99" } }) }) })
        };
        throw new Error("unexpected table " + table);
      }
    });

    mocks.getSubscription.mockImplementation(async (_cfg: any, id: string) => {
      if (id === "sub_new_unpaid") return { id, status: "created", plan_id: "plan_UDRVcegfiBaSbW" };
      return { id, status: "active", plan_id: "plan_UDRVcegfiBaSbW" };
    });
    // invoice fetch uses global fetch
    const fetchMock = vi.fn(async (url: string) => {
      if (String(url).includes("/invoices?subscription_id=sub_old_paid")) {
        return new Response(JSON.stringify({ items: [{ status: "paid", payment_id: "pay_UDYCnbv41dyOAA", subscription_id: "sub_old_paid" }] }), { status: 200 });
      }
      return new Response(JSON.stringify({ items: [] }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    mocks.getPayment.mockResolvedValue({ id: "pay_UDYCnbv41dyOAA", status: "captured", amount: 999, currency: "USD" });
    mocks.getPlan.mockResolvedValue({ item: { amount: 999, currency: "USD" } });
    mocks.processVerifiedPaymentAtomically.mockResolvedValue({ ok: true, status: "ok", action: "activated" });

    const res = await POST(req() as any);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.subscriptionId).toBe("sub_old_paid");
    expect(body.paymentId).toBe("pay_UDYCnbv41dyOAA");
    expect(mocks.processVerifiedPaymentAtomically).toHaveBeenCalledOnce();
  });
});
