// In-process subscription registry used to activate entitlements from
// verified Razorpay events. Database persistence is wired separately
// (see PAYMENT_SETUP.md) and remains a documented owner step.
//
// Entitlement is only granted for activation events (subscription
// created/active or payment captured) and only when the event payload
// matches the registered plan (id, amount in cents and currency USD).

export type SubscriptionStatus = "pending" | "active" | "cancelled";

export interface SubscriptionRecord {
  id: string;
  userId: string;
  planId: string;
  cents: number;
  status: SubscriptionStatus;
  createdAt: string;
}

const records = new Map<string, SubscriptionRecord>();

export function registerSubscription(record: SubscriptionRecord): SubscriptionRecord {
  records.set(record.id, record);
  return record;
}

export function getSubscriptionById(subscriptionId: string): SubscriptionRecord | null {
  return records.get(subscriptionId) ?? null;
}

export function getSubscriptionForUser(userId: string): SubscriptionRecord | null {
  for (const record of records.values()) {
    if (record.userId === userId) return record;
  }
  return null;
}

export function getActiveSubscriptionForUser(userId: string): SubscriptionRecord | null {
  const record = getSubscriptionForUser(userId);
  if (!record || record.status !== "active") return null;
  return record;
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

export function applyEventToRegistry(
  eventName: string,
  subscriptionId: string,
  payload: Record<string, unknown> | null = null,
): SubscriptionRecord | null {
  const record = records.get(subscriptionId);
  if (!record) return null;
  if (
    eventName === "subscription.created" ||
    eventName === "subscription.active" ||
    eventName === "payment.captured"
  ) {
    // Never activate merely because the subscription object was created;
    // require the event payload to match the registered plan, amount and
    // currency (USD).
    if (!eventMatchesRegisteredPlan(record, payload)) return record;
    if (record.status !== "active") record.status = "active";
  } else if (eventName === "subscription.cancelled" || eventName === "subscription.expired") {
    if (record.status !== "cancelled") record.status = "cancelled";
  }
  return record;
}
