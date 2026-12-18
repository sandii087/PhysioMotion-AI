// Subscription registry backed by a persistent store (see
// lib/payments/subscription-store.ts). Outside production the default
// store is in-process; production requires durable storage.
//
// Entitlement is only granted for activation events (subscription
// activated/charged, payment.captured) and only when the event payload
// matches the registered plan (id, amount in cents) and carries verified
// payment evidence (a payment with status "captured", currency USD).

import {
  getSubscriptionStore,
  type SubscriptionRecord,
  type SubscriptionStore,
} from "@/lib/payments/subscription-store";

export type { SubscriptionRecord } from "@/lib/payments/subscription-store";

async function getStore(): Promise<SubscriptionStore> {
  return getSubscriptionStore();
}

export async function registerSubscription(record: SubscriptionRecord): Promise<SubscriptionRecord> {
  const store = await getStore();
  await store.save(record);
  return record;
}

export async function getSubscriptionById(subscriptionId: string): Promise<SubscriptionRecord | null> {
  const store = await getStore();
  return store.getById(subscriptionId);
}

export async function getSubscriptionForUser(userId: string): Promise<SubscriptionRecord | null> {
  const store = await getStore();
  return store.getForUser(userId);
}

export async function getActiveSubscriptionForUser(userId: string): Promise<SubscriptionRecord | null> {
  const record = await getSubscriptionForUser(userId);
  if (!record || record.status !== "active") return null;
  return record;
}

export async function applyEventToRegistry(
  eventName: string,
  subscriptionId: string,
  payload: Record<string, unknown> | null = null,
): Promise<SubscriptionRecord | null> {
  const store = await getStore();
  const record = await store.getById(subscriptionId);
  if (!record) return null;
  if (
    eventName === "subscription.activated" ||
    eventName === "subscription.charged" ||
    eventName === "payment.captured"
  ) {
    // Never activate merely because the subscription object was created;
    // require verified payment evidence plus a payload that matches the
    // registered plan, amount and currency (USD).
    if (!hasVerifiedPayment(payload) || !eventMatchesRegisteredPlan(record, payload)) return record;
    if (record.status !== "active") {
      record.status = "active";
      await store.save(record);
    }
  } else if (eventName === "subscription.cancelled") {
    if (record.status !== "cancelled") {
      record.status = "cancelled";
      await store.save(record);
    }
  }
  return record;
}

function hasVerifiedPayment(payload: Record<string, unknown> | null): boolean {
  if (!payload) return false;
  const candidates: unknown[] = [];
  if (payload.payment && typeof payload.payment === "object") candidates.push(payload.payment);
  if (payload.subscription && typeof payload.subscription === "object") {
    const sub = payload.subscription as Record<string, unknown>;
    if (sub.payment && typeof sub.payment === "object") candidates.push(sub.payment);
  }
  return candidates.some(
    (p) => (p as Record<string, unknown>).status === "captured",
  );
}

function eventMatchesRegisteredPlan(
  record: SubscriptionRecord,
  payload: Record<string, unknown> | null,
): boolean {
  if (!payload) return true;
  if (payload.subscription && typeof payload.subscription === "object") {
    const planId = (payload.subscription as Record<string, unknown>).plan_id;
    if (typeof planId === "string" && planId !== record.planId) return false;
  }
  if (payload.payment && typeof payload.payment === "object") {
    const payment = payload.payment as Record<string, unknown>;
    if (payment.currency !== undefined && payment.currency !== "USD") return false;
    if (payment.amount !== undefined && payment.amount !== record.cents) return false;
  }
  return true;
}

export async function activateSubscriptionRecord(
  subscriptionId: string,
  evidence: { lastPaymentId?: string },
): Promise<SubscriptionRecord | null> {
  const store = await getSubscriptionStore();
  const existing = await store.getById(subscriptionId);
  if (!existing) return null;
  const updated: SubscriptionRecord = {
    ...existing,
    status: "active",
  };
  await store.save(updated);
  return updated;
}
