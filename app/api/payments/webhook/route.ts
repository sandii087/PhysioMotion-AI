import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  extractEventId,
  extractEventName,
  verifyWebhookSignature,
} from "@/lib/payments/webhook";
import { isPaymentProcessingEnabled, loadPaymentConfig } from "@/lib/payments/config";
import { applyEventToRegistry } from "@/lib/payments/subscriptions";
import { getWebhookEventStore } from "@/lib/payments/webhook-store";
import { formatRazorpayErrorForLog } from "@/lib/payments/razorpay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 256 * 1024;

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

function getObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function extractSubscriptionId(body: Record<string, unknown>): string | null {
  const payload = getObject(body.payload) ?? body;
  const sub = getObject(payload.subscription);
  const subEntity = getObject(sub?.entity);
  const id = (subEntity?.id ?? sub?.id ?? payload.subscription_id) as unknown;
  if (typeof id === "string" && id) return id;
  const payment = getObject(getObject(payload.payment)?.entity) ?? getObject(payload.payment);
  const paySub = payment?.subscription_id;
  return typeof paySub === "string" && paySub ? paySub : null;
}

function extractPayment(payload: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!payload) return null;
  const payment = getObject(payload.payment);
  const entity = getObject(payment?.entity);
  return entity ?? payment;
}

function extractPlanId(payload: Record<string, unknown> | null): string | null {
  if (!payload) return null;
  const sub = getObject(payload.subscription);
  const entity = getObject(sub?.entity) ?? sub;
  const planId = entity?.plan_id;
  return typeof planId === "string" ? planId : null;
}

function toCents(amount: unknown): number | null {
  return typeof amount === "number" && Number.isFinite(amount) ? amount : null;
}

function getServiceClient() {
  return createSupabaseAdminClient();
}

export async function POST(request: NextRequest) {
  const config = loadPaymentConfig();
  if (!isPaymentProcessingEnabled(config)) {
    return jsonError("Payments are disabled on this deployment.", 503);
  }
  if (!config.webhookSecret) {
    return jsonError("Webhook secret is not configured (RAZORPAY_WEBHOOK_SECRET).", 503);
  }

  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return jsonError("The request is too large.", 413);
  const signature = request.headers.get("x-razorpay-signature");
  if (!verifyWebhookSignature(raw, signature, config.webhookSecret)) {
    console.error("[payments/webhook] signature verification failed (missing/invalid signature)");
    return jsonError("Invalid or missing webhook signature.", 401);
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return jsonError("Send a valid JSON event body.", 400);
  }
  const record = getObject(body);
  if (!record) return jsonError("Send a valid JSON event body.", 400);

  const eventName = extractEventName(record);
  if (!eventName) return jsonError("Webhook event has no event name.", 400);
  const eventId = extractEventId(record);
  if (!eventId) return jsonError("Webhook event has no event id.", 400);

  const payload = getObject(record.payload) ?? record;
  let subscriptionId = extractSubscriptionId(record);
  const payment = extractPayment(payload);
  const paymentId = typeof payment?.id === "string" ? payment.id : null;
  const paymentStatus = typeof payment?.status === "string" ? payment.status : null;
  const amountCents = toCents(payment?.amount);
  const currency = typeof payment?.currency === "string" ? payment.currency : "USD";
  let planId = extractPlanId(payload);
  const environment = config.paymentsEnabled ? "live" : "test";

  // Fallback: some payment/invoice events omit subscription_id in payload.
  // Resolve via trusted Razorpay API using invoice_id (no client trust).
  if (!subscriptionId && paymentId && config.razorpayKeyId && config.razorpayKeySecret) {
    const invoiceId = payment && typeof (payment as Record<string, unknown>).invoice_id === "string" ? String((payment as Record<string, unknown>).invoice_id) : null;
    if (invoiceId) {
      try {
        const auth = "Basic " + Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString("base64");
        const invRes = await fetch(`https://api.razorpay.com/v1/invoices/${encodeURIComponent(invoiceId)}`, { headers: { Authorization: auth } });
        const inv = await invRes.json().catch(() => null) as Record<string, unknown> | null;
        const invSub = typeof inv?.subscription_id === "string" ? inv.subscription_id : null;
        if (invSub) subscriptionId = invSub;
        if (!planId) {
          const lineItems = Array.isArray(inv?.line_items) ? (inv?.line_items as Array<Record<string, unknown>>) : [];
          const p = lineItems?.[0]?.plan_id;
          if (typeof p === "string") planId = p;
        }
      } catch (e) {
        console.error("[payments/webhook] invoice lookup fallback failed:", formatRazorpayErrorForLog(e));
      }
    }
  }

  // Atomic durable path when service-role DB is configured.
  const service = getServiceClient();
  if (service) {
    const eventCreatedAt = typeof (record as Record<string, unknown>).created_at === "number"
      ? new Date(((record as Record<string, unknown>).created_at as number) * 1000).toISOString()
      : null;
    const { data, error } = await service.rpc("process_payment_webhook_event", {
      p_provider_event_id: eventId,
      p_event_name: eventName,
      p_environment: environment,
      p_payload: record,
      p_subscription_id: subscriptionId,
      p_payment_id: paymentId,
      p_payment_status: paymentStatus,
      p_plan_id: planId,
      p_amount_cents: amountCents,
      p_currency: currency,
      p_event_created_at: eventCreatedAt,
    });
    if (error) {
      console.error("[payments/webhook] atomic processing failed:", typeof (error as any)?.message === "string" ? (error as any).message.slice(0,200) : "unknown");
      // Fallback-safe failure: do not acknowledge as processed.
      return jsonError("Webhook processing failed.", 500);
    }
    const result = (data ?? {}) as Record<string, unknown>;
    if (result.status === "duplicate") {
      return NextResponse.json({ status: "duplicate", event: eventName, id: eventId });
    }
    if (result.status === "pending_subscription") {
      // Leave unprocessed so Razorpay retries after subscription record exists.
      return jsonError("Subscription record not available yet.", 503);
    }
    return NextResponse.json({ status: "ok", event: eventName, id: eventId, action: result.action ?? "recorded" });
  }

  // Non-durable fallback (only allowed when PAYMENTS_ENABLED is false by store guard).
  let store: Awaited<ReturnType<typeof getWebhookEventStore>>;
  try {
    store = await getWebhookEventStore();
  } catch {
    return jsonError("Durable webhook event storage is not configured.", 503);
  }
  if (await store.hasEventId(eventId)) {
    return NextResponse.json({ status: "duplicate", event: eventName, id: eventId });
  }
  if (subscriptionId) {
    await applyEventToRegistry(eventName, subscriptionId, payload);
  }
  await store.insertEvent({
    provider_event_id: eventId,
    event_name: eventName,
    payload: record,
    received_at: new Date().toISOString(),
    environment,
  });

  return NextResponse.json({ status: "ok", event: eventName, id: eventId });
}
