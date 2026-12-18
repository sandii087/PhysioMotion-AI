import { NextResponse, type NextRequest } from "next/server";
import { isPaymentProcessingEnabled, loadPaymentConfig, type PlanKey } from "@/lib/payments/config";
import { createSubscription } from "@/lib/payments/razorpay";
import { registerSubscription } from "@/lib/payments/subscriptions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16 * 1024;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

export async function POST(request: NextRequest) {
  const config = loadPaymentConfig();
  if (!isPaymentProcessingEnabled(config)) {
    return jsonError("Payments are disabled on this deployment (PAYMENTS_ENABLED is not 'true').", 503);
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
  try {
    const { data } = await createSubscription(config, {
      planId: plan.id,
      customer: { name: user.user_metadata?.name ?? user.email ?? undefined, email: user.email ?? undefined },
    });
    const subscriptionId = typeof data.id === "string" ? data.id : null;
    if (!subscriptionId) return jsonError("Razorpay did not return a subscription id.", 502);
    registerSubscription({
      id: subscriptionId,
      userId: user.id,
      planId: plan.id,
      status: "active",
      createdAt: new Date().toISOString(),
    });
    const checkoutUrl = typeof data.checkout_url === "string" ? data.checkout_url : null;
    return NextResponse.json({
      url: checkoutUrl,
      subscriptionId,
      planId: plan.id,
      plan: { id: plan.id, amount: plan.amount, frequency: plan.frequency },
    });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Razorpay subscription creation failed.", 502);
  }
}
