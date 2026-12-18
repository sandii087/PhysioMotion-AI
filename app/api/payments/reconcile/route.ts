import { NextResponse, type NextRequest } from "next/server";
import { isPaymentProcessingEnabled, loadPaymentConfig } from "@/lib/payments/config";
import { getPayment, getPlan, getSubscription, formatRazorpayErrorForClient, formatRazorpayErrorForLog } from "@/lib/payments/razorpay";
import { getSubscriptionById, getSubscriptionForUser } from "@/lib/payments/subscriptions";
import { processVerifiedPaymentAtomically } from "@/lib/payments/activate-verified";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAuthorizedTestPayer } from "@/lib/entitlements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "cache-control": "no-store" } });
}

function getObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

export async function POST(request: NextRequest) {
  const config = loadPaymentConfig();
  if (!isPaymentProcessingEnabled(config)) return jsonError("Payments are disabled on this deployment.", 503);
  if (!config.razorpayKeyId || !config.razorpayKeySecret) return jsonError("Razorpay credentials are not configured.", 503);

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return jsonError("Sign in required.", 401);
  if (config.testMode && !config.paymentsEnabled && !isAuthorizedTestPayer({ id: user.id, email: user.email ?? null })) {
    return jsonError("Test reconciliation is restricted to authorized test users on this deployment.", 403);
  }

  let body: unknown = {};
  try { body = await request.json(); } catch { /* empty body ok */ }
  const b = getObject(body) ?? {};
  const requestedSubId = typeof b.subscriptionId === "string" ? b.subscriptionId : null;

  const record = requestedSubId ? await getSubscriptionById(requestedSubId) : await getSubscriptionForUser(user.id);
  if (!record) return jsonError("No subscription record found to reconcile.", 404);
  if (record.userId !== user.id) return jsonError("Not authorized.", 403);

  try {
    const sub = await getSubscription(config, record.id) as Record<string, unknown>;
    const planId = typeof sub.plan_id === "string" ? sub.plan_id : record.planId;
    if (planId !== record.planId) return jsonError("Subscription plan mismatch.", 400);
    const status = typeof sub.status === "string" ? sub.status : "";
    // Only reconcile when Razorpay shows evidence of a paid/active subscription.
    if (!["active", "authenticated", "charged", "completed"].includes(status)) {
      return NextResponse.json({ ok: false, status, message: "No captured payment state found to reconcile." }, { headers: { "cache-control": "no-store" } });
    }

    // Find latest paid invoice for this subscription (trusted Razorpay API).
    const auth = "Basic " + Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString("base64");
    const invRes = await fetch(`https://api.razorpay.com/v1/invoices?subscription_id=${encodeURIComponent(record.id)}`, { headers: { Authorization: auth } });
    const invData = await invRes.json().catch(() => null) as Record<string, unknown> | null;
    const items = Array.isArray(invData?.items) ? (invData!.items as Array<Record<string, unknown>>) : [];
    const paidInvoice = items.find((i) => i.status === "paid" && typeof i.payment_id === "string");
    const paymentId = typeof paidInvoice?.payment_id === "string" ? paidInvoice.payment_id : null;
    if (!paymentId) return NextResponse.json({ ok: false, status, message: "No paid invoice/payment found for this subscription." }, { headers: { "cache-control": "no-store" } });

    const payment = await getPayment(config, paymentId) as Record<string, unknown>;
    const pStatus = typeof payment.status === "string" ? payment.status : "";
    const amount = typeof payment.amount === "number" ? payment.amount : null;
    const currency = typeof payment.currency === "string" ? payment.currency : "";
    if (pStatus !== "captured") return jsonError(`Payment not captured (status: ${pStatus || "unknown"}).`, 402);
    if (currency !== "USD") return jsonError("Payment currency mismatch.", 400);
    if (amount !== record.cents) return jsonError("Payment amount mismatch.", 400);

    // Verify plan via Razorpay plan API too (defense in depth).
    const plan = await getPlan(config, planId) as Record<string, unknown>;
    const item = (plan.item as Record<string, unknown> | undefined);
    if (item?.amount !== amount || item?.currency !== "USD") return jsonError("Plan does not match captured payment.", 400);

    const environment = config.paymentsEnabled ? "live" : "test";
    const atomic = await processVerifiedPaymentAtomically({
      providerEventId: `reconcile:payment:${paymentId}`,
      eventName: "payment.captured",
      environment,
      subscriptionId: record.id,
      paymentId,
      paymentStatus: "captured",
      planId,
      amountCents: amount,
      currency,
      payload: { source: "reconcile", payment, subscription: sub, invoice: paidInvoice },
    });
    if (!atomic.ok) {
      if (atomic.status === "unavailable") return jsonError("Durable storage is not configured.", 503);
      return jsonError("Reconciliation could not be recorded.", 503);
    }
    return NextResponse.json({ ok: true, action: atomic.action ?? "activated", paymentId }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("[payments/reconcile] failed:", formatRazorpayErrorForLog(error));
    return jsonError(formatRazorpayErrorForClient(error), 502);
  }
}
