export type PaidTier = "premium" | "professional" | "institutional";
export type TierId = "free" | PaidTier;

export function planKeyFor(tier: TierId, yearly: boolean): string | null {
  if (tier === "free") return null;
  return `${tier}_${yearly ? "annual" : "monthly"}`;
}

export function isCurrentPaidPlan(input: { isActivePaid: boolean; currentPlanKey: string | null; tier: TierId; yearly: boolean; }): boolean {
  const key = planKeyFor(input.tier, input.yearly);
  return input.isActivePaid && key !== null && input.currentPlanKey === key;
}
