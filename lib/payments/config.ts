// Payment configuration loaded from environment variables.
// Never logs or returns secret values.

export type PlanKey =
  | "premium_monthly"
  | "premium_annual"
  | "professional_monthly"
  | "professional_annual"
  | "institutional_monthly"
  | "institutional_annual";

export type PlanFrequency = "monthly" | "yearly";

export interface PaymentPlanConfig {
  id: string;
  amount: number;
  frequency: PlanFrequency;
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

export const PLAN_DEFINITIONS: Record<PlanKey, { name: string; amount: number; frequency: PlanFrequency }> = {
  premium_monthly: { name: "Premium Monthly", amount: 9.99, frequency: "monthly" },
  premium_annual: { name: "Premium Annual", amount: 99, frequency: "yearly" },
  professional_monthly: { name: "Professional Monthly", amount: 19.99, frequency: "monthly" },
  professional_annual: { name: "Professional Annual", amount: 199, frequency: "yearly" },
  institutional_monthly: { name: "Institutional Monthly", amount: 99, frequency: "monthly" },
  institutional_annual: { name: "Institutional Annual", amount: 999, frequency: "yearly" },
};

// Real customer payments require PAYMENTS_ENABLED=true. Test Mode
// subscriptions additionally require the explicit RAZORPAY_ALLOW_TEST_MODE
// opt-in and a test-mode (rzp_test_) key, so test activity can never grant
// real production premium privileges.
export function isPaymentProcessingEnabled(config: PaymentConfig): boolean {
  if (config.paymentsEnabled) return true;
  return config.testMode && config.allowTestMode;
}

export function isTestModeKey(keyId: string | null | undefined): boolean {
  return !!keyId && /^rzp_test_/.test(keyId);
}

export function loadPaymentConfig(env: Record<string, string | undefined> = process.env): PaymentConfig {
  const plans: Record<PlanKey, PaymentPlanConfig> = {} as Record<PlanKey, PaymentPlanConfig>;
  for (const key of Object.keys(PLAN_DEFINITIONS) as PlanKey[]) {
    const id = env[PLAN_ENV_KEYS[key]];
    const definition = PLAN_DEFINITIONS[key];
    if (!id) continue;
    plans[key] = { id, amount: definition.amount, frequency: definition.frequency };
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
