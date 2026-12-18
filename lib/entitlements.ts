import type { SessionUser } from "@/lib/auth-types";
import { PLAN_DEFINITIONS, type PlanKey } from "@/lib/payments/config";
import { getSubscriptionForUser } from "@/lib/payments/subscriptions";

export type PlanTier = "free" | "premium" | "professional" | "institutional";

export interface Entitlements {
  tier: PlanTier;
  planKey: PlanKey | null;
  isActivePaid: boolean;
  isOwner: boolean;
  aiChatLimitPerMinute: number;
}

const TIER_LIMITS: Record<PlanTier, number> = {
  free: 8,
  premium: 20,
  professional: 40,
  institutional: 60,
};

export function isOwnerUser(user: Pick<SessionUser, "id" | "email" | "role"> | null | undefined): boolean {
  if (!user) return false;
  const ownerEmails = normalizeList(process.env.OWNER_EMAILS);
  const ownerIds = normalizeList(process.env.OWNER_USER_IDS);
  if (user.email && ownerEmails.includes(user.email.toLowerCase())) return true;
  if (user.id && ownerIds.includes(user.id.toLowerCase())) return true;
  // Administrator role is an explicit DB role (provisioned manually);
  // it grants owner dashboard access but never premium payment bypass.
  if (user.role === "administrator") return true;
  return false;
}

export function tierForPlanId(planId: string | null | undefined): { tier: PlanTier; planKey: PlanKey | null } {
  if (!planId) return { tier: "free", planKey: null };
  for (const key of Object.keys(PLAN_DEFINITIONS) as PlanKey[]) {
    const def = PLAN_DEFINITIONS[key];
    // Match by configured env plan id is done by caller when available;
    // here we fall back to matching by known plan id pattern in the record.
    if (planId === key || planId.endsWith(key)) return { tier: defTier(key), planKey: key };
  }
  // Infer from stored plan id by looking up known configured IDs.
  const envMap: Record<string, PlanKey> = {
    [process.env.RAZORPAY_PREMIUM_MONTHLY_PLAN_ID ?? ""]: "premium_monthly",
    [process.env.RAZORPAY_PREMIUM_ANNUAL_PLAN_ID ?? ""]: "premium_annual",
    [process.env.RAZORPAY_PROFESSIONAL_MONTHLY_PLAN_ID ?? ""]: "professional_monthly",
    [process.env.RAZORPAY_PROFESSIONAL_ANNUAL_PLAN_ID ?? ""]: "professional_annual",
    [process.env.RAZORPAY_INSTITUTIONAL_MONTHLY_PLAN_ID ?? ""]: "institutional_monthly",
    [process.env.RAZORPAY_INSTITUTIONAL_ANNUAL_PLAN_ID ?? ""]: "institutional_annual",
  };
  const mapped = envMap[planId];
  if (mapped) return { tier: defTier(mapped), planKey: mapped };
  // Fallback: infer from plan name patterns stored in record.
  const lower = planId.toLowerCase();
  if (lower.includes("institutional")) return { tier: "institutional", planKey: null };
  if (lower.includes("professional")) return { tier: "professional", planKey: null };
  if (lower.includes("premium")) return { tier: "premium", planKey: null };
  return { tier: "free", planKey: null };
}

function defTier(key: PlanKey): PlanTier {
  if (key.startsWith("premium")) return "premium";
  if (key.startsWith("professional")) return "professional";
  return "institutional";
}

function normalizeList(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
}

export function isAuthorizedTestPayer(user: Pick<SessionUser, "id" | "email"> | null | undefined): boolean {
  if (!user) return false;
  const emails = normalizeList(process.env.PAYMENT_TEST_ALLOWED_EMAILS);
  const ids = normalizeList(process.env.PAYMENT_TEST_ALLOWED_USER_IDS);
  if (emails.length === 0 && ids.length === 0) return false; // explicit allowlist required
  if (user.email && emails.includes(user.email.toLowerCase())) return true;
  if (user.id && ids.includes(user.id.toLowerCase())) return true;
  return false;
}

export async function getEntitlements(user: SessionUser | null | undefined): Promise<Entitlements> {
  const owner = isOwnerUser(user);
  if (!user) {
    return { tier: "free", planKey: null, isActivePaid: false, isOwner: false, aiChatLimitPerMinute: TIER_LIMITS.free };
  }
  const subscription = await getSubscriptionForUser(user.id).catch(() => null);
  const paymentsEnabled = process.env.PAYMENTS_ENABLED === "true";
  const testModeAllowed = process.env.RAZORPAY_ALLOW_TEST_MODE === "true";
  const envOk = paymentsEnabled
    ? subscription?.environment === "live"
    : subscription?.environment === "test";
  // Real production entitlements only when PAYMENTS_ENABLED=true and record is live.
  // Test-mode activations may unlock only for explicitly allowlisted test users and test records.
  const paidThroughAtMs = subscription?.paidThroughAt ? Date.parse(subscription.paidThroughAt) : NaN;
  const paidThroughOk = Number.isFinite(paidThroughAtMs) && paidThroughAtMs > Date.now();
  const activePaid =
    subscription?.status === "active" &&
    paidThroughOk &&
    envOk &&
    (paymentsEnabled || (testModeAllowed && isAuthorizedTestPayer(user)));
  const { tier, planKey } = activePaid ? tierForPlanId(subscription?.planId) : { tier: "free" as const, planKey: null };
  return {
    tier,
    planKey,
    isActivePaid: activePaid,
    isOwner: owner,
    aiChatLimitPerMinute: TIER_LIMITS[tier],
  };
}
