import { afterEach, describe, expect, it } from "vitest";
import { getSubscriptionStore, InMemorySubscriptionStore, parseAmountUsdToCents } from "@/lib/payments/subscription-store";

describe("getSubscriptionStore", () => {
  afterEach(() => {
    delete process.env.SUPABASE_SECRET_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.SUPABASE_URL;
    delete process.env.PAYMENTS_ENABLED;
  });

  it("uses a shared in-process store outside production", async () => {
    const store = await getSubscriptionStore();
    expect(store).toBeInstanceOf(InMemorySubscriptionStore);
    const store2 = await getSubscriptionStore();
    expect(store2).toBe(store);
  });

  it("rejects silent in-memory fallback for production payment processing", async () => {
    process.env.PAYMENTS_ENABLED = "true";
    await expect(getSubscriptionStore()).rejects.toThrow(/Durable subscription storage/);
  });
});


describe("parseAmountUsdToCents", () => {
  it("parses numeric strings returned by Supabase/PostgREST", () => {
    expect(parseAmountUsdToCents("9.99")).toBe(999);
    expect(parseAmountUsdToCents("99.00")).toBe(9900);
  });
  it("parses numbers", () => {
    expect(parseAmountUsdToCents(19.99)).toBe(1999);
  });
  it("returns 0 for invalid values", () => {
    expect(parseAmountUsdToCents(null)).toBe(0);
    expect(parseAmountUsdToCents(undefined)).toBe(0);
    expect(parseAmountUsdToCents("nope")).toBe(0);
  });
});
