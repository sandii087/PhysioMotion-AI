// Minimal Razorpay REST client (official API, fetch-based; no SDK dependency).
// Credentials are server-side only and never exposed to the frontend.

import type { PaymentConfig } from "./config";

export interface RazorpaySubscription {
  id: string;
  status?: string;
  plan_id?: string;
  short_url?: string;
  [key: string]: unknown;
}

export interface CreateSubscriptionParams {
  planId: string;
  totalCount: number;
  customer?: { name?: string; email?: string };
  notes?: Record<string, string>;
}

export interface RazorpayClientOptions {
  fetchImpl?: typeof fetch;
}

export class RazorpayApiError extends Error {
  status: number;
  code?: string;
  description?: string;
  constructor(message: string, opts: { status: number; code?: string; description?: string }) {
    super(message);
    this.name = "RazorpayApiError";
    this.status = opts.status;
    this.code = opts.code;
    this.description = opts.description;
  }
}

function authHeader(keyId: string, keySecret: string): string {
  return "Basic " + Buffer.from(`${keyId}:${keySecret}`).toString("base64");
}

function extractRazorpayError(data: unknown): { code?: string; description?: string } {
  if (!data || typeof data !== "object") return {};
  const err = (data as Record<string, unknown>).error;
  if (!err || typeof err !== "object") return {};
  const e = err as Record<string, unknown>;
  return {
    code: typeof e.code === "string" ? e.code : undefined,
    description: typeof e.description === "string" ? e.description : undefined,
  };
}

function sanitizeErrorDetail(value: string | undefined, max = 200): string | undefined {
  if (!value) return undefined;
  // Never leak secrets; keep only printable short text.
  const cleaned = value.replace(/[A-Za-z0-9_-]{20,}/g, "[redacted]").replace(/\s+/g, " ").trim();
  return cleaned.slice(0, max) || undefined;
}

export function formatRazorpayErrorForLog(err: unknown): string {
  if (err instanceof RazorpayApiError) {
    const code = sanitizeErrorDetail(err.code, 80) ?? "unknown_code";
    const desc = sanitizeErrorDetail(err.description, 200) ?? "no_description";
    return `RazorpayApiError status=${err.status} code=${code} description=${desc}`;
  }
  if (err instanceof Error) return `Error: ${sanitizeErrorDetail(err.message, 200) ?? "unknown"}`;
  return "Unknown error";
}

export function formatRazorpayErrorForClient(err: unknown): string {
  if (err instanceof RazorpayApiError) {
    const code = sanitizeErrorDetail(err.code, 80);
    const desc = sanitizeErrorDetail(err.description, 160);
    if (code && desc) return `Razorpay request failed (${err.status}: ${code}: ${desc}).`;
    if (desc) return `Razorpay request failed (${err.status}: ${desc}).`;
    return `Razorpay request failed (HTTP ${err.status}).`;
  }
  if (err instanceof Error) return sanitizeErrorDetail(err.message, 160) ?? "Razorpay request failed.";
  return "Razorpay request failed.";
}

async function razorpayFetch(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    config: PaymentConfig;
    fetchImpl?: typeof fetch;
  },
): Promise<{ status: number; data: unknown }> {
  const { method = "GET", body, config, fetchImpl } = options;
  if (!config.razorpayKeyId || !config.razorpayKeySecret) {
    throw new RazorpayApiError("Razorpay credentials are not configured", { status: 500 });
  }
  const doFetch = fetchImpl ?? fetch;
  const init: RequestInit = {
    method,
    headers: {
      Authorization: authHeader(config.razorpayKeyId, config.razorpayKeySecret),
      "Content-Type": "application/json",
    },
  };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
  }
  const res = await doFetch(`https://api.razorpay.com/v1/${path}`, init);
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

export async function createSubscription(
  config: PaymentConfig,
  params: CreateSubscriptionParams,
  options?: RazorpayClientOptions,
): Promise<{ status: number; data: RazorpaySubscription & Record<string, unknown> }> {
  const { status, data } = await razorpayFetch("subscriptions", {
    method: "POST",
    body: {
      plan_id: params.planId,
      // total_count is required by Razorpay Subscriptions API (number of billing cycles).
      total_count: params.totalCount,
      // Optional: notify customer (Razorpay-managed). Safe default.
      customer_notify: 1,
      ...(params.notes ? { notes: params.notes } : {}),
    },
    config,
    fetchImpl: options?.fetchImpl,
  });
  if (status >= 400 || !data || typeof data !== "object") {
    const { code, description } = extractRazorpayError(data);
    throw new RazorpayApiError(`Razorpay subscription creation failed (HTTP ${status})`, { status, code, description });
  }
  return { status, data: data as RazorpaySubscription & Record<string, unknown> };
}

export async function getSubscription(
  config: PaymentConfig,
  subscriptionId: string,
  options?: RazorpayClientOptions,
): Promise<RazorpaySubscription & Record<string, unknown>> {
  const { status, data } = await razorpayFetch(`subscriptions/${encodeURIComponent(subscriptionId)}`, {
    config,
    fetchImpl: options?.fetchImpl,
  });
  if (status >= 400 || !data || typeof data !== "object") {
    const { code, description } = extractRazorpayError(data);
    throw new RazorpayApiError(`Razorpay subscription lookup failed (HTTP ${status})`, { status, code, description });
  }
  return data as RazorpaySubscription & Record<string, unknown>;
}

export async function getPlan(config: PaymentConfig, planId: string): Promise<Record<string, unknown>> {
  const { status, data } = await razorpayFetch(`plans/${encodeURIComponent(planId)}`, { config });
  if (status >= 400 || !data || typeof data !== "object") {
    const { code, description } = extractRazorpayError(data);
    throw new RazorpayApiError(`Razorpay plan lookup failed (HTTP ${status})`, { status, code, description });
  }
  return data as Record<string, unknown>;
}

import { createHmac, timingSafeEqual } from "node:crypto";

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

// Razorpay subscription checkout signature (official):
// generated_signature = hmac_sha256(razorpay_payment_id + "|" + razorpay_subscription_id, key_secret)
export function verifySubscriptionCheckoutSignature(params: {
  paymentId: string;
  subscriptionId: string;
  signature: string;
  keySecret: string;
}): boolean {
  const payload = `${params.paymentId}|${params.subscriptionId}`;
  const expected = createHmac("sha256", params.keySecret).update(payload).digest("hex");
  return safeEqualHex(expected, params.signature);
}

export async function getPayment(
  config: PaymentConfig,
  paymentId: string,
): Promise<Record<string, unknown>> {
  const { status, data } = await razorpayFetch(`payments/${encodeURIComponent(paymentId)}`, { config });
  if (status < 200 || status >= 300) {
    const { code, description } = extractRazorpayError(data);
    throw new RazorpayApiError(description ?? `Razorpay payment lookup failed (${status}).`, { status, code, description });
  }
  return (data ?? {}) as Record<string, unknown>;
}
