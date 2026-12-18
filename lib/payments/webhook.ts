// Webhook signature verification and event classification.
// Signatures are verified against the raw request body.
import { createHmac, timingSafeEqual } from "node:crypto";

export interface ParsedSignature {
  timestamp: number;
  signature: string;
}

export function parseWebhookSignature(signature: string): ParsedSignature | null {
  const parts = signature.split(",");
  if (parts.length !== 2) return null;
  const tsPart = parts[0]?.trim();
  const sigPart = parts[1]?.trim();
  if (!tsPart?.startsWith("t=") || !sigPart?.startsWith("v1=")) return null;
  const timestamp = Number.parseInt(tsPart.slice(2), 10);
  if (!Number.isFinite(timestamp)) return null;
  const signatureHex = sigPart.slice(3);
  if (!/^[0-9a-fA-F]{64}$/.test(signatureHex)) return null;
  return { timestamp, signature: signatureHex.toLowerCase() };
}

export function verifyWebhookSignature(rawBody: string, signature: string | null | undefined, secret: string | undefined): boolean {
  if (!secret || !signature) return false;
  const parsed = parseWebhookSignature(signature);
  if (!parsed) return false;
  // Reject stale or future-dated signatures (Razorpay may retry quickly).
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - parsed.timestamp) > 10 * 60) return false;
  const expected = createHmac("sha256", secret).update(`${parsed.timestamp}.${rawBody}`).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(parsed.signature, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export type WebhookEventAction =
  | "activate"
  | "deactivate"
  | "refund"
  | "ignore";

export function classifyWebhookEvent(eventName: string): WebhookEventAction {
  switch (eventName) {
    case "subscription.created":
    case "subscription.active":
    case "payment.captured":
      return "activate";
    case "subscription.cancelled":
    case "subscription.expired":
      return "deactivate";
    case "payment.refunded":
    case "payment.dispute.closed":
      return "refund";
    default:
      // subscription.updated, payment.failed, payment.dispute.created,
      // unknown event types, and anything else must not change entitlement.
      return "ignore";
  }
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
