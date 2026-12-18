import { describe, expect, it } from "vitest";
import {
  applyEventToRegistry,
  getActiveSubscriptionForUser,
  getSubscriptionForUser,
  registerSubscription,
} from "@/lib/payments/subscriptions";

function seed() {
  return {
    id: "sub_1",
    userId: "user_1",
    planId: "plan_UDRVcegfiBaSbW",
    cents: 999,
    status: "pending" as const,
    createdAt: new Date().toISOString(),
  };
}

// Verified payment evidence as it appears in official Razorpay events
// such as subscription.activated / subscription.charged / payment.captured.
function verifiedPaymentPayload(planId: string, amount = 999) {
  return {
    subscription: { id: "sub_1", plan_id: planId },
    payment: { status: "captured", amount, currency: "USD" },
  };
}

describe("subscription registry (persistent store)", () => {
  it("does not grant access while the subscription is pending", async () => {
    await registerSubscription(seed());
    const record = await getSubscriptionForUser("user_1");
    expect(record?.status).toBe("pending");
    expect(await getActiveSubscriptionForUser("user_1")).toBeNull();
  });

  it("requires verified payment evidence before activation", async () => {
    await registerSubscription(seed());
    const record = await getSubscriptionForUser("user_1");
    const withoutPayment = await applyEventToRegistry("subscription.activated", record!.id, {
      subscription: { id: "sub_1", plan_id: record!.planId },
    });
    expect(withoutPayment?.status).toBe("pending");
  });

  it("activates only when the event payload matches the registered plan, amount and currency", async () => {
    await registerSubscription(seed());
    const record = await getSubscriptionForUser("user_1");
    const wrongPlan = await applyEventToRegistry("subscription.activated", record!.id, {
      subscription: { id: "sub_1", plan_id: "plan_WRONG" },
      payment: { status: "captured", amount: 999, currency: "USD" },
    });
    expect(wrongPlan?.status).toBe("pending");
    const rightPlan = await applyEventToRegistry("subscription.activated", record!.id, verifiedPaymentPayload(record!.planId));
    expect(rightPlan?.status).toBe("active");
    expect((await getActiveSubscriptionForUser("user_1"))?.id).toBe("sub_1");
  });

  it("validates payment captured amount and currency before activation", async () => {
    await registerSubscription(seed());
    const record = await getSubscriptionForUser("user_1");
    const wrongAmount = await applyEventToRegistry("payment.captured", record!.id, {
      payment: { status: "captured", amount: 1234, currency: "USD" },
    });
    expect(wrongAmount?.status).toBe("pending");
    const wrongCurrency = await applyEventToRegistry("payment.captured", record!.id, {
      payment: { status: "captured", amount: 999, currency: "INR" },
    });
    expect(wrongCurrency?.status).toBe("pending");
    const correct = await applyEventToRegistry("payment.captured", record!.id, {
      payment: { status: "captured", amount: 999, currency: "USD" },
    });
    expect(correct?.status).toBe("active");
  });

  it("deactivates on cancellation and a later verified activation reactivates the record", async () => {
    await registerSubscription(seed());
    const record = await getSubscriptionForUser("user_1");
    await applyEventToRegistry("subscription.activated", record!.id, verifiedPaymentPayload(record!.planId));
    expect(await getActiveSubscriptionForUser("user_1")).not.toBeNull();
    await applyEventToRegistry("subscription.cancelled", record!.id);
    expect(await getActiveSubscriptionForUser("user_1")).toBeNull();
    const reactivated = await applyEventToRegistry("subscription.activated", record!.id, verifiedPaymentPayload(record!.planId));
    expect(reactivated?.status).toBe("active");
  });

  it("ignores events for unknown subscriptions", async () => {
    expect(await applyEventToRegistry("subscription.activated", "sub_missing", {})).toBeNull();
  });
});
