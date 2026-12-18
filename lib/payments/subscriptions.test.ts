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
    status: "active",
    createdAt: new Date().toISOString(),
  });
}

describe("subscription registry", () => {
  it("registers a subscription and resolves it for its user", () => {
    seed();
    expect(getSubscriptionForUser("user_1")?.id).toBe("sub_1");
    expect(getActiveSubscriptionForUser("user_1")?.id).toBe("sub_1");
    expect(getActiveSubscriptionForUser("user_2")).toBeNull();
  });

  it("activates on subscription.active and deactivates on cancellation", () => {
    const record = seed();
    const sub = applyEventToRegistry("subscription.active", record.id);
    expect(sub?.status).toBe("active");
    const cancelled = applyEventToRegistry("subscription.cancelled", record.id);
    expect(cancelled?.status).toBe("cancelled");
    expect(getActiveSubscriptionForUser("user_1")).toBeNull();
  });

  it("ignores events for unknown subscriptions", () => {
    expect(applyEventToRegistry("subscription.active", "sub_missing")).toBeNull();
  });
});
