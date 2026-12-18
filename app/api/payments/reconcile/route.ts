import { NextResponse, type NextRequest } from "next/server";
import { isPaymentProcessingEnabled, loadPaymentConfig } from "@/lib/payments/config";
import { getPayment, getPlan, getSubscription, formatRazorpayErrorForClient, formatRazorpayErrorForLog } from "@/lib/payments/razorpay";
import { getSubscriptionById } from "@/lib/payments/subscriptions";
import { processVerifiedPaymentAtomically } from "@/lib/payments/activate-verified";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAuthorizedTestPayer } from "@/lib/entitlements";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "cache-control": "no-store" } });
}

function getObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

type Candidate = { id: string; planId: string; cents: number; status: string };

async function getOwnedCandidates(userId: string, requestedSubId: string | null): Promise<Candidate[]> {
  if (requestedSubId) {
    const record = await getSubscriptionById(requestedSubId);
    if (!record || record.userId !== userId) return [];
    return [{ id: record.id, planId: record.planId, cents: record.cents, status: record.status }];
  }
  const admin = createSupabaseAdminClient();
  if (!admin) return [];
  const { data } = await admin
    .from("user_subscriptions")
    .select("razorpay_subscription_id, plan_id, status")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20);
  const rows = Array.isArray(data) ? data : [];
  const out: Candidate[] = [];
  for (const row of rows as Array<Record<string, unknown>>) {
    const id = typeof row.razorpay_subscription_id === "string" ? row.razorpay_subscription_id : null;
    const planId = typeof row.plan_id === "string" ? row.plan_id : null;
    if (!id || !planId) continue;
    const { data: plan } = await admin.from("payment_plans").select("amount_usd").eq("id", planId).maybeSingle();
    const amountUsd = (plan as Record<string, unknown> | null)?.amount_usd;
    const parsed = typeof amountUsd === "number" ? amountUsd : typeof amountUsd === "string" ? Number(amountUsd) : NaN;
    const cents = Number.isFinite(parsed) ? Math.round(parsed * 100) : 0;
    out.push({ id, planId, cents, status: String(row.status ?? "pending") });
  }
  return out;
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

  const candidates = await getOwnedCandidates(user.id, requestedSubId);
  if (candidates.length === 0) return jsonError("No subscription record found to reconcile.", 404);

  try {
    const attempts: Array<Record<string, unknown>> = [];
    for (const record of candidates) {
      const sub = await getSubscription(config, record.id) as Record<string, unknown>;
      const planId = typeof sub.plan_id === "string" ? sub.plan_id : record.planId;
      if (planId !== record.planId) { attempts.push({ subscriptionId: record.id, skipped: "plan_mismatch" }); continue; }
      const status = typeof sub.status === "string" ? sub.status : "";

      // Only reconcile when Razorpay shows evidence of a paid/active subscription.
      if (!["active", "authenticated", "charged", "completed"].includes(status)) {
        attempts.push({ subscriptionId: record.id, status, skipped: "no_paid_state" });
        continue;
      }

      // Find latest paid invoice for this subscription (trusted Razorpay API).
      const auth = "Basic " + Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString("base64");
      const invRes = await fetch(`https://api.razorpay.com/v1/invoices?subscription_id=${encodeURIComponent(record.id)}`, { headers: { Authorization: auth } });
      const invData = await invRes.json().catch(() => null) as Record<string, unknown> | null;
      const items = Array.isArray(invData?.items) ? (invData!.items as Array<Record<string, unknown>>) : [];
      const paidInvoice = items.find((i) => i.status === "paid" && typeof i.payment_id === "string");
      const paymentId = typeof paidInvoice?.payment_id === "string" ? paidInvoice.payment_id : null;
      if (!paymentId) { attempts.push({ subscriptionId: record.id, status, skipped: "no_paid_invoice" }); continue; }

      const payment = await getPayment(config, paymentId) as Record<string, unknown>;
      const pStatus = typeof payment.status === "string" ? payment.status : "";
      const amount = typeof payment.amount === "number" ? payment.amount : null;
      const currency = typeof payment.currency === "string" ? payment.currency : "";
      if (pStatus !== "captured") { attempts.push({ subscriptionId: record.id, paymentId, skipped: "payment_not_captured" }); continue; }
      if (currency !== "USD" || amount !== record.cents) { attempts.push({ subscriptionId: record.id, paymentId, skipped: "amount_or_currency_mismatch" }); continue; }

      // Verify plan via Razorpay plan API too (defense in depth).
      const plan = await getPlan(config, planId) as Record<string, unknown>;
      const item = (plan.item as Record<string, unknown> | undefined);
      if (item?.amount !== amount || item?.currency !== "USD") { attempts.push({ subscriptionId: record.id, paymentId, skipped: "plan_mismatch" }); continue; }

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
        attempts.push({ subscriptionId: record.id, paymentId, skipped: "not_recorded", action: atomic.action });
        continue;
      }
      return NextResponse.json({ ok: true, action: atomic.action ?? "activated", paymentId, subscriptionId: record.id }, { headers: { "cache-control": "no-store" } });
    }

    return NextResponse.json({ ok: false, message: "No captured payment state found to reconcile.", attempts }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error("[payments/reconcile] failed:", formatRazorpayErrorForLog(error));
    return jsonError(formatRazorpayErrorForClient(error), 502);
  }
}
