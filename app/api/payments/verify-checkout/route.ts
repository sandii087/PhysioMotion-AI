import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { isPaymentProcessingEnabled, loadPaymentConfig } from "@/lib/payments/config";
import { getPayment, getSubscription } from "@/lib/payments/razorpay";
import { activateSubscriptionRecord, getSubscriptionById } from "@/lib/payments/subscriptions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "cache-control": "no-store" } });
}

function safeEqualHex(expectedHex: string, received: string): boolean {
  try {
    const a = Buffer.from(expectedHex, "hex");
    const b = Buffer.from(received.trim(), "hex");
    if (a.length === 0 || a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

// Razorpay subscription checkout signature: hmac_sha256(subscription_id + "|" + payment_id, key_secret)
function verifySubscriptionCheckoutSignature(subscriptionId: string, paymentId: string, signature: string, secret: string): boolean {
  const payload = `${subscriptionId}|${paymentId}`;
  const expected = createHmac("sha256", secret).update(payload).digest("hex");
  return safeEqualHex(expected, signature);
}

export async function POST(request: NextRequest) {
  const config = loadPaymentConfig();
  if (!isPaymentProcessingEnabled(config)) return jsonError("Payments are disabled on this deployment.", 503);
  if (!config.razorpayKeyId || !config.razorpayKeySecret) return jsonError("Razorpay credentials are not configured.", 503);

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return jsonError("Sign in required.", 401);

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

  if (!verifySubscriptionCheckoutSignature(subscriptionId, paymentId, signature, config.razorpayKeySecret)) {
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
    const planId = typeof sub.plan_id === "string" ? sub.plan_id : "";
    if (planId && planId !== record.planId) return jsonError("Subscription plan mismatch.", 400);

    await activateSubscriptionRecord(subscriptionId, { lastPaymentId: paymentId });
    return NextResponse.json({ ok: true, status: "active" }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Payment verification failed.", 502);
  }
}
