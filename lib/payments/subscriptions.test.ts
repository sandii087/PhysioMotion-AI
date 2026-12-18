import { describe, expect, it } from "vitest";
import {
  applyEventToRegistry,
  getActiveSubscriptionForUser,
  getSubscriptionForUser,
  registerSubscription,
} from "@/lib/payments/subscriptions";

function seed() {
  return registerSubscription({
    id: "sub_1",
    userId: "user_1",
    planId: "plan_UDRVcegfiBaSbW",
    cents: 999,
    status: "pending",
    createdAt: new Date().toISOString(),
  });
}

describe("subscription registry", () => {
  it("does not grant access while the subscription is pending", () => {
    seed();
    expect(getSubscriptionForUser("user_1")?.status).toBe("pending");
    expect(getActiveSubscriptionForUser("user_1")).toBeNull();
  });

  it("activates only when the event payload matches the registered plan, amount and currency", () => {
    const record = seed();
    // Wrong plan id must not activate.
    const wrongPlan = applyEventToRegistry("subscription.active", record.id, {
      subscription: { id: "sub_1", plan_id: "plan_WRONG" },
    });
    expect(wrongPlan?.status).toBe("pending");
    // Matching plan id activates.
    const rightPlan = applyEventToRegistry("subscription.active", record.id, {
      subscription: { id: "sub_1", plan_id: record.planId },
    });
    expect(rightPlan?.status).toBe("active");
    expect(getActiveSubscriptionForUser("user_1")?.id).toBe("sub_1");
  });

  it("validates payment captured amount and currency before activation", () => {
    const record = seed();
    const wrongAmount = applyEventToRegistry("payment.captured", record.id, {
      payment: { subscription_id: "sub_1", amount: 1234, currency: "USD" },
    });
    expect(wrongAmount?.status).toBe("pending");
    const wrongCurrency = applyEventToRegistry("payment.captured", record.id, {
      payment: { subscription_id: "sub_1", amount: 999, currency: "INR" },
    });
    expect(wrongCurrency?.status).toBe("pending");
    const correct = applyEventToRegistry("payment.captured", record.id, {
      payment: { subscription_id: "sub_1", amount: 999, currency: "USD" },
    });
    expect(correct?.status).toBe("active");
  });

  it("deactivates on cancellation and reactivation is required for access again", () => {
    const record = seed();
    applyEventToRegistry("subscription.active", record.id, { subscription: { id: "sub_1", plan_id: record.planId } });
    expect(getActiveSubscriptionForUser("user_1")).not.toBeNull();
    applyEventToRegistry("subscription.cancelled", record.id);
    expect(getActiveSubscriptionForUser("user_1")).toBeNull();
    // A later subscription.active event may reactivate the record.
    const reactivated = applyEventToRegistry("subscription.active", record.id, {
      subscription: { id: "sub_1", plan_id: record.planId },
    });
    expect(reactivated?.status).toBe("active");
  });

  it("ignores events for unknown subscriptions", () => {
    expect(applyEventToRegistry("subscription.active", "sub_missing", {})).toBeNull();
  });
});
