import { NextRequest, NextResponse } from "next/server";
import {
  extractEventId,
  extractEventName,
  verifyWebhookSignature,
  WebhookEventDeduper,
} from "@/lib/payments/webhook";
import { isPaymentProcessingEnabled, loadPaymentConfig } from "@/lib/payments/config";
import { applyEventToRegistry } from "@/lib/payments/subscriptions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 256 * 1024;
const eventDeduper = new WebhookEventDeduper();

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

function extractSubscriptionId(body: Record<string, unknown>): string | null {
  const payload = body.payload && typeof body.payload === "object" ? (body.payload as Record<string, unknown>) : body;
  if (typeof payload.subscription === "object" && payload.subscription !== null) {
    const sub = (payload.subscription as Record<string, unknown>).id;
    if (typeof sub === "string") return sub;
  }
  if (typeof payload.subscription_id === "string") return payload.subscription_id;
  if (payload.payment && typeof payload.payment === "object") {
    const pay = (payload.payment as Record<string, unknown>);
    if (typeof pay.subscription_id === "string") return pay.subscription_id;
  }
  return null;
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
    return jsonError("Invalid or missing webhook signature.", 401);
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return jsonError("Send a valid JSON event body.", 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return jsonError("Send a valid JSON event body.", 400);

  const eventName = extractEventName(body);
  if (!eventName) return jsonError("Webhook event has no event name.", 400);
  const eventId = extractEventId(body);
  if (!eventId) return jsonError("Webhook event has no event id.", 400);

  if (eventDeduper.has(eventId)) {
    return NextResponse.json({ status: "duplicate", event: eventName, id: eventId });
  }
  eventDeduper.add(eventId);

  const subscriptionId = extractSubscriptionId(body as Record<string, unknown>);
  if (subscriptionId) {
    applyEventToRegistry(eventName, subscriptionId);
  }

  return NextResponse.json({ status: "ok", event: eventName, id: eventId });
}
