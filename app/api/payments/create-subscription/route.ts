import { NextResponse, type NextRequest } from "next/server";
import { formatUsd, isPaymentProcessingEnabled, loadPaymentConfig, type PlanKey } from "@/lib/payments/config";
import { createSubscription, getPlan, formatRazorpayErrorForClient, formatRazorpayErrorForLog } from "@/lib/payments/razorpay";
import { registerSubscription } from "@/lib/payments/subscriptions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAuthorizedTestPayer } from "@/lib/entitlements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16 * 1024;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

// Verify the Razorpay plan matches the server-controlled configuration
// (id, integer cents amount, USD currency, interval 1, matching period).
function planMatchesConfig(planData: Record<string, unknown>, plan: { cents: number; period: string }): boolean {
  const item = planData.item as Record<string, unknown> | undefined;
  return (
    item?.amount === plan.cents &&
    item?.currency === "USD" &&
    planData.interval === 1 &&
    planData.period === plan.period
  );
}

export async function POST(request: NextRequest) {
  const config = loadPaymentConfig();
  if (!isPaymentProcessingEnabled(config)) {
    return jsonError("Payments are disabled on this deployment.", 503);
  }
  if (!config.razorpayKeyId || !config.razorpayKeySecret) {
    return jsonError("Razorpay credentials are not configured.", 503);
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return jsonError("Sign in to use Razorpay checkout.", 401);
  }

  // Test mode is restricted to explicitly authorized test users.
  if (config.testMode && !config.paymentsEnabled && !isAuthorizedTestPayer({ id: user.id, email: user.email ?? null })) {
    return jsonError("Test checkout is restricted to authorized test users on this deployment.", 403);
  }

  let raw: unknown;
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) return jsonError("The request is too large.", 413);
    raw = JSON.parse(text);
  } catch {
    return jsonError("Send a JSON request body.", 400);
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return jsonError("Send a JSON request body.", 400);

  const requestedPlan = (raw as Record<string, unknown>).planKey;
  let planKey: PlanKey | undefined;
  if (requestedPlan !== undefined) {
    if (typeof requestedPlan !== "string") return jsonError("planKey must be a string.", 400);
    planKey = requestedPlan as PlanKey;
  } else if (user.email) {
    // Default to the Premium Monthly plan until the owner configures another default.
    planKey = "premium_monthly";
  } else {
    return jsonError("A planKey is required when the account has no email.", 400);
  }
  if (!config.plans[planKey]) return jsonError(`Unknown plan '${String(requestedPlan)}'.`, 400);

  const plan = config.plans[planKey];

  // Verify the Razorpay plan before creating a subscription: server
  // controls pricing and plan selection; the customer never chooses a
  // plan id directly.
  try {
    const planData = await getPlan(config, plan.id);
    if (!planMatchesConfig(planData as Record<string, unknown>, plan)) {
      return jsonError("The Razorpay plan does not match the configured USD price, interval or currency.", 502);
    }
  } catch (error) {
    console.error("[payments/create-subscription] plan lookup failed:", formatRazorpayErrorForLog(error));
    return jsonError(formatRazorpayErrorForClient(error), 502);
  }

  try {
    // Razorpay Subscriptions API requires total_count (billing cycles).
    // Keep pricing unchanged; use a long horizon (10 years).
    const totalCount = plan.period === "yearly" ? 10 : 120;
    const { data } = await createSubscription(config, {
      planId: plan.id,
      totalCount,
      notes: { app_user_id: user.id, plan_key: planKey },
    });
    const subscriptionId = typeof data.id === "string" ? data.id : null;
    if (!subscriptionId) return jsonError("Razorpay did not return a subscription id.", 502);
    // Register as pending: access is granted only after a verified
    // activation event (subscription.activated or subscription.charged,
    // or payment.captured).
    await registerSubscription({
      id: subscriptionId,
      userId: user.id,
      planId: plan.id,
      cents: plan.cents,
      status: "pending",
      createdAt: new Date().toISOString(),
    });
    const checkoutUrl = typeof data.checkout_url === "string" ? data.checkout_url : null;
    return NextResponse.json({
      url: checkoutUrl,
      subscriptionId,
      keyId: config.razorpayKeyId,
      planKey,
      planId: plan.id,
      plan: { id: plan.id, cents: plan.cents, period: plan.period, price: formatUsd(plan.cents), name: planKey },
      prefill: { email: user.email ?? undefined, name: (user.user_metadata?.name as string | undefined) ?? undefined },
      notes: { app_user_id: user.id, plan_key: planKey },
    });
  } catch (error) {
    console.error("[payments/create-subscription] create subscription failed:", formatRazorpayErrorForLog(error));
    return jsonError(formatRazorpayErrorForClient(error), 502);
  }
}
