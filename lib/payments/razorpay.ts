// Minimal Razorpay REST client (official API, fetch-based; no SDK dependency).
// Credentials are server-side only and never exposed to the frontend.

import type { PaymentConfig } from "./config";

export interface RazorpaySubscription {
  id: string;
  status?: string;
  plan_id?: string;
  [key: string]: unknown;
}

export interface CreateSubscriptionParams {
  planId: string;
  customer: { name?: string; email?: string };
  description?: string;
  startDate?: string;
  metadata?: Record<string, string>;
}

export interface RazorpayClientOptions {
  fetchImpl?: typeof fetch;
}

function authHeader(keyId: string, keySecret: string): string {
  return "Basic " + Buffer.from(`${keyId}:${keySecret}`).toString("base64");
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
    throw new Error("Razorpay credentials are not configured");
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
      customer: params.customer,
      ...(params.description ? { description: params.description } : {}),
      ...(params.startDate ? { start_date: params.startDate } : {}),
      ...(params.metadata ? { metadata: params.metadata } : {}),
    },
    config,
    fetchImpl: options?.fetchImpl,
  });
  if (status >= 400 || !data || typeof data !== "object") {
    throw new Error(`Razorpay subscription creation failed (HTTP ${status})`);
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
    throw new Error(`Razorpay subscription lookup failed (HTTP ${status})`);
  }
  return data as RazorpaySubscription & Record<string, unknown>;
}

export async function getPlan(config: PaymentConfig, planId: string): Promise<Record<string, unknown>> {
  const { status, data } = await razorpayFetch(`plans/${encodeURIComponent(planId)}`, { config });
  if (status >= 400 || !data || typeof data !== "object") {
    throw new Error(`Razorpay plan lookup failed (HTTP ${status})`);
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
    const err = (data as Record<string, unknown> | null)?.error as Record<string, unknown> | undefined;
    throw new Error(typeof err?.description === "string" ? err.description : `Razorpay payment lookup failed (${status}).`);
  }
  return (data ?? {}) as Record<string, unknown>;
}
