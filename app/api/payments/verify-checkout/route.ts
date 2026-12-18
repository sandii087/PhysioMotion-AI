import { NextResponse, type NextRequest } from "next/server";
import { isPaymentProcessingEnabled, loadPaymentConfig } from "@/lib/payments/config";
import { getPayment, getSubscription, verifySubscriptionCheckoutSignature, formatRazorpayErrorForLog, formatRazorpayErrorForClient } from "@/lib/payments/razorpay";
import { activateSubscriptionRecord, getSubscriptionById } from "@/lib/payments/subscriptions";
import { processVerifiedPaymentAtomically } from "@/lib/payments/activate-verified";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAuthorizedTestPayer } from "@/lib/entitlements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "cache-control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const config = loadPaymentConfig();
  if (!isPaymentProcessingEnabled(config)) return jsonError("Payments are disabled on this deployment.", 503);
  if (!config.razorpayKeyId || !config.razorpayKeySecret) return jsonError("Razorpay credentials are not configured.", 503);

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return jsonError("Sign in required.", 401);
  if (config.testMode && !config.paymentsEnabled && !isAuthorizedTestPayer({ id: user.id, email: user.email ?? null })) {
    return jsonError("Test checkout is restricted to authorized test users on this deployment.", 403);
  }

  let body: unknown;
  try { body = await request.json(); } catch { return jsonError("Invalid JSON.", 400); }
  if (!body || typeof body !== "object") return jsonError("Invalid body.", 400);
  const b = body as Record<string, unknown>;
  const subscriptionId = typeof b.razorpay_subscription_id === "string" ? b.razorpay_subscription_id : "";
  const paymentId = typeof b.razorpay_payment_id === "string" ? b.razorpay_payment_id : "";
  const signature = typeof b.razorpay_signature === "string" ? b.razorpay_signature : "";
  if (!subscriptionId || !paymentId || !signature) return jsonError("Missing checkout verification fields.", 400);

  const record = await getSubscriptionById(subscriptionId);
  if (!record) return jsonError("Subscription record not found.", 404);
  if (record.userId !== user.id) return jsonError("Not authorized.", 403);

  if (!verifySubscriptionCheckoutSignature({
    paymentId,
    subscriptionId,
    signature,
    keySecret: config.razorpayKeySecret,
  })) {
    return jsonError("Invalid checkout signature.", 400);
  }

  try {
    const payment = await getPayment(config, paymentId) as Record<string, unknown>;
    const status = typeof payment.status === "string" ? payment.status : "";
    const amount = typeof payment.amount === "number" ? payment.amount : null;
    const currency = typeof payment.currency === "string" ? payment.currency : "";
    const paymentSubId = typeof payment.subscription_id === "string" ? payment.subscription_id : "";

    if (paymentSubId && paymentSubId !== subscriptionId) return jsonError("Payment does not match subscription.", 400);
    if (status !== "captured") return jsonError(`Payment not captured (status: ${status || "unknown"}).`, 402);
    if (currency !== "USD") return jsonError("Payment currency mismatch.", 400);
    if (amount !== record.cents) return jsonError("Payment amount mismatch.", 400);

    const sub = await getSubscription(config, subscriptionId) as Record<string, unknown>;
    const planId = typeof sub.plan_id === "string" ? sub.plan_id : record.planId;
    if (planId !== record.planId) return jsonError("Subscription plan mismatch.", 400);

    const environment = config.paymentsEnabled ? "live" : "test";

    // Atomic durable path (same logic as webhook). Dedupes by stable payment-id event key.
    const atomic = await processVerifiedPaymentAtomically({
      providerEventId: `checkout:payment:${paymentId}`,
      eventName: "payment.captured",
      environment,
      subscriptionId,
      paymentId,
      paymentStatus: "captured",
      planId,
      amountCents: amount,
      currency,
      payload: { source: "checkout_verification", payment, subscription: sub },
    });

    if (atomic.ok) {
      if (atomic.action === "ignored_terminal_state") return jsonError("Subscription is no longer eligible for activation.", 409);
      if (atomic.action?.startsWith("ignored_")) return jsonError("Payment verification did not satisfy activation rules.", 402);
      return NextResponse.json({ ok: true, status: "active" }, { headers: { "cache-control": "no-store" } });
    }

    // Fallback only when durable store is unavailable and real payments are disabled.
    if (atomic.status === "unavailable" && !config.paymentsEnabled) {
      await activateSubscriptionRecord(subscriptionId, { lastPaymentId: paymentId });
      return NextResponse.json({ ok: true, status: "active", mode: "local-fallback" }, { headers: { "cache-control": "no-store" } });
    }

    return jsonError("Payment verification could not be recorded durably.", 503);
  } catch (error) {
    console.error("[payments/verify-checkout] failed:", formatRazorpayErrorForLog(error));
    return jsonError(formatRazorpayErrorForClient(error), 502);
  }
}
