import { describe, expect, it } from "vitest";
import { isCurrentPaidPlan, planKeyFor } from "@/lib/payments/plan-ui";

describe("plan UI helpers", () => {
  it("maps tier + billing period to plan key", () => {
    expect(planKeyFor("free", false)).toBeNull();
    expect(planKeyFor("premium", false)).toBe("premium_monthly");
    expect(planKeyFor("premium", true)).toBe("premium_annual");
    expect(planKeyFor("institutional", true)).toBe("institutional_annual");
  });

  it("detects current active paid plan only for exact match", () => {
    expect(isCurrentPaidPlan({ isActivePaid: true, currentPlanKey: "premium_monthly", tier: "premium", yearly: false })).toBe(true);
    expect(isCurrentPaidPlan({ isActivePaid: true, currentPlanKey: "premium_monthly", tier: "premium", yearly: true })).toBe(false);
    expect(isCurrentPaidPlan({ isActivePaid: false, currentPlanKey: "premium_monthly", tier: "premium", yearly: false })).toBe(false);
    expect(isCurrentPaidPlan({ isActivePaid: true, currentPlanKey: "premium_monthly", tier: "free", yearly: false })).toBe(false);
  });
});
