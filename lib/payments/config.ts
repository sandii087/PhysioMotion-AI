// Payment configuration loaded from environment variables.
// Never logs or returns secret values.

export type PlanKey =
  | "premium_monthly"
  | "premium_annual"
  | "professional_monthly"
  | "professional_annual"
  | "institutional_monthly"
  | "institutional_annual";

export type PlanPeriod = "monthly" | "yearly";

// Internal pricing uses integer cents only. Display always goes through
// formatUsd so raw cent values are never shown as dollar prices.
export interface PaymentPlanConfig {
  id: string;
  cents: number;
  period: PlanPeriod;
}

export interface PaymentConfig {
  paymentsEnabled: boolean;
  allowTestMode: boolean;
  razorpayKeyId: string | null;
  razorpayKeySecret: string | null;
  webhookSecret: string | null;
  plans: Record<PlanKey, PaymentPlanConfig>;
  testMode: boolean;
}

export const PLAN_ENV_KEYS: Record<PlanKey, string> = {
  premium_monthly: "RAZORPAY_PREMIUM_MONTHLY_PLAN_ID",
  premium_annual: "RAZORPAY_PREMIUM_ANNUAL_PLAN_ID",
  professional_monthly: "RAZORPAY_PROFESSIONAL_MONTHLY_PLAN_ID",
  professional_annual: "RAZORPAY_PROFESSIONAL_ANNUAL_PLAN_ID",
  institutional_monthly: "RAZORPAY_INSTITUTIONAL_MONTHLY_PLAN_ID",
  institutional_annual: "RAZORPAY_INSTITUTIONAL_ANNUAL_PLAN_ID",
};

export const PLAN_DEFINITIONS: Record<PlanKey, { name: string; cents: number; period: PlanPeriod }> = {
  premium_monthly: { name: "Premium Monthly", cents: 999, period: "monthly" },
  premium_annual: { name: "Premium Annual", cents: 9900, period: "yearly" },
  professional_monthly: { name: "Professional Monthly", cents: 1999, period: "monthly" },
  professional_annual: { name: "Professional Annual", cents: 19900, period: "yearly" },
  institutional_monthly: { name: "Institutional Monthly", cents: 9900, period: "monthly" },
  institutional_annual: { name: "Institutional Annual", cents: 99900, period: "yearly" },
};

export function isTestModeKey(keyId: string | null | undefined): boolean {
  return !!keyId && /^rzp_test_/.test(keyId);
}

// Real customer payments require PAYMENTS_ENABLED=true. Test Mode
// subscriptions additionally require the explicit RAZORPAY_ALLOW_TEST_MODE
// opt-in and a test-mode (rzp_test_) key, so test activity can never grant
// real production premium privileges.
export function isPaymentProcessingEnabled(config: PaymentConfig): boolean {
  if (config.paymentsEnabled) return true;
  return config.testMode && config.allowTestMode;
}

// Format integer cents as a US dollar string. Never expose raw cents.
export function formatUsd(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function loadPaymentConfig(env: Record<string, string | undefined> = process.env): PaymentConfig {
  const plans: Record<PlanKey, PaymentPlanConfig> = {} as Record<PlanKey, PaymentPlanConfig>;
  for (const key of Object.keys(PLAN_DEFINITIONS) as PlanKey[]) {
    const id = env[PLAN_ENV_KEYS[key]];
    const definition = PLAN_DEFINITIONS[key];
    if (!id) continue;
    plans[key] = { id, cents: definition.cents, period: definition.period };
  }
  return {
    paymentsEnabled: env.PAYMENTS_ENABLED === "true",
    allowTestMode: env.RAZORPAY_ALLOW_TEST_MODE === "true",
    razorpayKeyId: env.RAZORPAY_KEY_ID ?? null,
    razorpayKeySecret: env.RAZORPAY_KEY_SECRET ?? null,
    webhookSecret: env.RAZORPAY_WEBHOOK_SECRET ?? null,
    plans,
    testMode: isTestModeKey(env.RAZORPAY_KEY_ID),
  };
}
