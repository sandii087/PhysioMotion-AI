// In-process subscription registry used to activate entitlements from
// verified Razorpay events. Database persistence is wired separately
// (see PAYMENT_SETUP.md) and remains a documented owner step.

export type SubscriptionStatus = "active" | "cancelled";

export interface SubscriptionRecord {
  id: string;
  userId: string;
  planId: string;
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

export function applyEventToRegistry(eventName: string, subscriptionId: string): SubscriptionRecord | null {
  const record = records.get(subscriptionId);
  if (!record) return null;
  if (eventName === "subscription.created" || eventName === "subscription.active" || eventName === "payment.captured") {
    if (record.status !== "active") record.status = "active";
  } else if (eventName === "subscription.cancelled" || eventName === "subscription.expired") {
    if (record.status !== "cancelled") record.status = "cancelled";
  }
  return record;
}
