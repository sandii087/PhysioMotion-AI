// Webhook signature verification and event classification.
// Official Razorpay webhook signature: the X-Razorpay-Signature header
// contains the hex HMAC-SHA256 of the exact raw request body, keyed with
// the webhook secret. There is no timestamp prefix and no timestamp
// tolerance check.

import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyWebhookSignature(rawBody: string, signature: string | null | undefined, secret: string | undefined): boolean {
  if (!secret || !signature) return false;
  const trimmed = signature.trim();
  if (!/^[0-9a-fA-F]{64}$/.test(trimmed)) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(trimmed.toLowerCase(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export type WebhookEventAction =
  | "activate"
  | "deactivate"
  | "refund"
  | "ignore";

// Official Razorpay subscription/payment event names.
const ACTIVATION_EVENTS = new Set([
  "subscription.activated",
  "subscription.charged",
  "payment.captured",
]);
// Activation is only honored when the event carries verified payment
// evidence (a payment with status "captured"); see subscriptions.ts.

const DEACTIVATION_EVENTS = new Set([
  "subscription.cancelled",
]);

const REFUND_EVENTS = new Set([
  "payment.refunded",
]);

// subscription.created, subscription.updated, subscription.authenticated,
// subscription.pending, subscription.paused, subscription.halted,
// subscription.resumed, subscription.completed, subscription.expired (if
// emitted), payment.authorized, payment.failed and unknown events must not
// change paid access on their own.
export function classifyWebhookEvent(eventName: string): WebhookEventAction {
  if (ACTIVATION_EVENTS.has(eventName)) return "activate";
  if (DEACTIVATION_EVENTS.has(eventName)) return "deactivate";
  if (REFUND_EVENTS.has(eventName)) return "refund";
  return "ignore";
}

export function extractEventName(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return null;
  const record = body as Record<string, unknown>;
  if (typeof record.event === "string") return record.event;
  if (typeof record.payload === "object" && record.payload !== null) {
    const payload = record.payload as Record<string, unknown>;
    if (typeof payload.event === "string") return payload.event;
  }
  return null;
}

export function extractEventId(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return null;
  const record = body as Record<string, unknown>;
  const payload = record.payload && typeof record.payload === "object" ? (record.payload as Record<string, unknown>) : record;
  if (typeof payload.id === "string") return payload.id;
  if (payload.subscription && typeof payload.subscription === "object") {
    const subId = (payload.subscription as Record<string, unknown>).id;
    if (typeof subId === "string") return subId;
  }
  if (typeof payload.subscription_id === "string") return payload.subscription_id;
  if (payload.payment && typeof payload.payment === "object") {
    const payId = (payload.payment as Record<string, unknown>).id;
    if (typeof payId === "string") return payId;
  }
  return null;
}

export class WebhookEventDeduper {
  private seen = new Set<string>();
  constructor(private readonly ttlMs: number = 24 * 60 * 60 * 1000) {}

  has(eventId: string): boolean {
    return this.seen.has(eventId);
  }

  add(eventId: string): void {
    this.seen.add(eventId);
  }
}
