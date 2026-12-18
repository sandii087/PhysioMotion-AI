import { afterEach, describe, expect, it } from "vitest";
import { isAuthorizedTestPayer, isOwnerUser, tierForPlanId } from "@/lib/entitlements";

describe("isOwnerUser", () => {
  afterEach(() => {
    delete process.env.OWNER_EMAILS;
    delete process.env.OWNER_USER_IDS;
  });

  it("returns false for null/unknown users", () => {
    expect(isOwnerUser(null)).toBe(false);
    expect(isOwnerUser(undefined)).toBe(false);
  });

  it("matches owner email allowlist (case-insensitive)", () => {
    process.env.OWNER_EMAILS = "Owner@Example.com, other@example.com";
    expect(isOwnerUser({ id: "u1", email: "owner@example.com", role: null })).toBe(true);
    expect(isOwnerUser({ id: "u1", email: "student@example.com", role: null })).toBe(false);
  });

  it("matches owner user id allowlist", () => {
    process.env.OWNER_USER_IDS = "abc-123";
    expect(isOwnerUser({ id: "abc-123", email: null, role: null })).toBe(true);
  });

  it("allows administrator role", () => {
    expect(isOwnerUser({ id: "u1", email: "x@y.com", role: "administrator" })).toBe(true);
    expect(isOwnerUser({ id: "u1", email: "x@y.com", role: "student" })).toBe(false);
  });
});

describe("isAuthorizedTestPayer", () => {
  afterEach(() => {
    delete process.env.PAYMENT_TEST_ALLOWED_EMAILS;
    delete process.env.PAYMENT_TEST_ALLOWED_USER_IDS;
  });

  it("returns false when no allowlist configured", () => {
    expect(isAuthorizedTestPayer({ id: "u1", email: "a@b.com" })).toBe(false);
  });

  it("matches allowed email/id", () => {
    process.env.PAYMENT_TEST_ALLOWED_EMAILS = "test@example.com";
    expect(isAuthorizedTestPayer({ id: "u1", email: "test@example.com" })).toBe(true);
    expect(isAuthorizedTestPayer({ id: "u1", email: "other@example.com" })).toBe(false);
  });
});

describe("tierForPlanId", () => {
  afterEach(() => {
    delete process.env.RAZORPAY_PREMIUM_MONTHLY_PLAN_ID;
  });

  it("maps known configured plan IDs to tiers", () => {
    process.env.RAZORPAY_PREMIUM_MONTHLY_PLAN_ID = "plan_test_premium";
    expect(tierForPlanId("plan_test_premium").tier).toBe("premium");
  });

  it("defaults to free for unknown/null plans", () => {
    expect(tierForPlanId(null).tier).toBe("free");
    expect(tierForPlanId("unknown").tier).toBe("free");
  });
});
