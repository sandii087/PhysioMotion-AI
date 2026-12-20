import { describe, expect, it } from "vitest";
import {
  formatUsd,
  isPaymentProcessingEnabled,
  isTestModeKey,
  loadPaymentConfig,
  PLAN_ENV_KEYS,
} from "@/lib/payments/config";

const baseEnv = {
  PAYMENTS_ENABLED: "true",
  RAZORPAY_KEY_ID: "rzp_test_16charkeyid",
  RAZORPAY_KEY_SECRET: "secret",
  RAZORPAY_WEBHOOK_SECRET: "whsec",
  ...Object.fromEntries(
    (Object.keys(PLAN_ENV_KEYS) as (keyof typeof PLAN_ENV_KEYS)[]).map((k) => [PLAN_ENV_KEYS[k], `plan_${k}`]),
  ),
};

describe("loadPaymentConfig", () => {
  it("loads plans with owner-confirmed USD cent amounts and periods", () => {
    const config = loadPaymentConfig(baseEnv);
    expect(config.paymentsEnabled).toBe(true);
    expect(config.testMode).toBe(true);
    expect(config.webhookSecret).toBe("whsec");
    expect(config.plans.premium_monthly).toEqual({ id: "plan_premium_monthly", cents: 999, period: "monthly" });
    expect(config.plans.premium_annual).toEqual({ id: "plan_premium_annual", cents: 9900, period: "yearly" });
    expect(config.plans.professional_monthly).toEqual({ id: "plan_professional_monthly", cents: 1999, period: "monthly" });
    expect(config.plans.professional_annual).toEqual({ id: "plan_professional_annual", cents: 19900, period: "yearly" });
    expect(config.plans.institutional_monthly).toEqual({ id: "plan_institutional_monthly", cents: 9900, period: "monthly" });
    expect(config.plans.institutional_annual).toEqual({ id: "plan_institutional_annual", cents: 99900, period: "yearly" });
  });

  it("treats live keys as non-test mode", () => {
    const config = loadPaymentConfig({ ...baseEnv, RAZORPAY_KEY_ID: "rzp_live_testfixture" });
    expect(config.testMode).toBe(false);
  });

  it("keeps payments disabled unless PAYMENTS_ENABLED=true", () => {
    const config = loadPaymentConfig({ ...baseEnv, PAYMENTS_ENABLED: "false" });
    expect(config.paymentsEnabled).toBe(false);
  });

  it("omits plan ids that are missing", () => {
    const env = { ...baseEnv } as Record<string, string | undefined>;
    delete env[PLAN_ENV_KEYS.professional_monthly];
    const config = loadPaymentConfig(env);
    expect(config.plans.professional_monthly).toBeUndefined();
  });
});

describe("isPaymentProcessingEnabled", () => {
  it("requires PAYMENTS_ENABLED=true for real payments", () => {
    expect(isPaymentProcessingEnabled(loadPaymentConfig({ PAYMENTS_ENABLED: "false" }))).toBe(false);
  });

  it("requires the explicit test-mode opt-in", () => {
    const config = loadPaymentConfig({ ...baseEnv, RAZORPAY_KEY_ID: "rzp_test_keyid", PAYMENTS_ENABLED: "false" });
    expect(config.testMode).toBe(true);
    expect(isPaymentProcessingEnabled(config)).toBe(false);
    const optedIn = loadPaymentConfig({ ...baseEnv, RAZORPAY_KEY_ID: "rzp_test_keyid", RAZORPAY_ALLOW_TEST_MODE: "true" });
    expect(isPaymentProcessingEnabled(optedIn)).toBe(true);
  });
});

describe("formatUsd", () => {
  it("formats integer cents as dollar strings only", () => {
    expect(formatUsd(999)).toBe("9.99");
    expect(formatUsd(9900)).toBe("99.00");
    expect(formatUsd(1999)).toBe("19.99");
    expect(formatUsd(19900)).toBe("199.00");
    expect(formatUsd(99900)).toBe("999.00");
    expect(formatUsd(0)).toBe("0.00");
  });
});

describe("isTestModeKey", () => {
  it("matches rzp_test_ ids only", () => {
    expect(isTestModeKey("rzp_test_abc")).toBe(true);
    expect(isTestModeKey("rzp_live_testfixture")).toBe(false);
    expect(isTestModeKey(null)).toBe(false);
  });
});

describe("display prices match the master prompt USD prices", () => {
  it("formats every configured plan in US dollars", () => {
    const config = loadPaymentConfig(baseEnv);
    const expected: Record<string, string> = {
      premium_monthly: "9.99",
      premium_annual: "99.00",
      professional_monthly: "19.99",
      professional_annual: "199.00",
      institutional_monthly: "99.00",
      institutional_annual: "999.00",
    };
    for (const key of Object.keys(expected)) {
      const plan = config.plans[key as keyof typeof config.plans];
      expect(plan).toBeDefined();
      expect(formatUsd(plan!.cents)).toBe(expected[key]);
    }
  });
});
