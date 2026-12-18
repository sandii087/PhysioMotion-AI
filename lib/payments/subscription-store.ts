// Persistent subscription storage.
// Default is an in-process store (sufficient for single-instance
// deployments and local Test Mode). If a Supabase secret key (and URL)
// are configured, the public.user_subscriptions table is used.
// Preferred env: SUPABASE_SECRET_KEY (new sb_secret_... format).
// Backward-compatible fallback: SUPABASE_SERVICE_ROLE_KEY.
// For production payment processing (PAYMENTS_ENABLED=true) a durable
// store is mandatory; silent in-memory fallback is not allowed.

import { createSupabaseAdminClient, getSupabaseSecretKey, getSupabaseUrl } from "@/lib/supabase/admin";

export function parseAmountUsdToCents(amountUsd: unknown): number {
  const parsed = typeof amountUsd === "number" ? amountUsd : typeof amountUsd === "string" ? Number(amountUsd) : NaN;
  if (!Number.isFinite(parsed)) return 0;
  return Math.round(parsed * 100);
}

export interface SubscriptionRecord {
  id: string;
  userId: string;
  planId: string;
  cents: number;
  status: "pending" | "active" | "cancelled" | "expired" | "halted";
  createdAt: string;
  environment?: "test" | "live";
  paidThroughAt?: string | null;
  lastPaymentId?: string | null;
}

export interface SubscriptionStore {
  save(record: SubscriptionRecord): Promise<void>;
  getById(id: string): Promise<SubscriptionRecord | null>;
  getForUser(userId: string): Promise<SubscriptionRecord | null>;
}

export function pickBestSubscriptionForUser(records: SubscriptionRecord[], now = Date.now()): SubscriptionRecord | null {
  if (records.length === 0) return null;
  const score = (r: SubscriptionRecord) => {
    const paidThroughMs = r.paidThroughAt ? Date.parse(r.paidThroughAt) : NaN;
    const hasValidPaidThrough = Number.isFinite(paidThroughMs) && paidThroughMs > now;
    const isActivePaid = r.status === "active" && hasValidPaidThrough;
    // Only prefer a subscription that is actually entitled. Otherwise do not let
    // stale active/pending rows shadow a newer record.
    return isActivePaid ? 1 : 0;
  };
  const sorted = [...records].sort((a, b) => {
    const ds = score(b) - score(a);
    if (ds !== 0) return ds;
    const ta = Date.parse(a.createdAt || "") || 0;
    const tb = Date.parse(b.createdAt || "") || 0;
    return tb - ta;
  });
  return sorted[0] ?? null;
}

export class InMemorySubscriptionStore implements SubscriptionStore {
  private readonly records = new Map<string, SubscriptionRecord>();

  async save(record: SubscriptionRecord): Promise<void> {
    this.records.set(record.id, record);
  }

  async getById(id: string): Promise<SubscriptionRecord | null> {
    return this.records.get(id) ?? null;
  }

  async getForUser(userId: string): Promise<SubscriptionRecord | null> {
    return pickBestSubscriptionForUser([...this.records.values()].filter((r) => r.userId === userId));
  }
}

const defaultStore = new InMemorySubscriptionStore();

export async function getSubscriptionStore(): Promise<SubscriptionStore> {
  const serviceKey = getSupabaseSecretKey();
  const url = getSupabaseUrl();
  if (!serviceKey || !url) {
    const durableRequired = process.env.PAYMENTS_ENABLED === "true" || (process.env.RAZORPAY_ALLOW_TEST_MODE === "true" && Boolean(process.env.VERCEL));
    if (durableRequired) {
      throw new Error(
        "Durable subscription storage requires SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY) and a Supabase URL for hosted payment processing.",
      );
    }
    return defaultStore;
  }
  const _client = createSupabaseAdminClient();
  if (!_client) return defaultStore;
  const client = _client;

  async function loadRecord(row: Record<string, unknown>): Promise<SubscriptionRecord> {
    const planId = (row.plan_id as string) ?? "";
    let cents = 0;
    if (planId) {
      const { data: plan } = await client
        .from("payment_plans")
        .select("amount_usd")
        .eq("id", planId)
        .maybeSingle();
      cents = parseAmountUsdToCents(plan?.amount_usd);
    }
    return {
      id: String(row.razorpay_subscription_id),
      userId: String(row.user_id),
      planId,
      cents,
      status: (row.status as SubscriptionRecord["status"]) ?? "pending",
      createdAt: String(row.created_at),
      environment: (row.environment as "test" | "live" | undefined) ?? "test",
      paidThroughAt: typeof row.paid_through_at === "string" ? row.paid_through_at : null,
      lastPaymentId: typeof row.last_payment_id === "string" ? row.last_payment_id : null,
    };
  }

  return {
    async save(record: SubscriptionRecord): Promise<void> {
      const environment = process.env.PAYMENTS_ENABLED === "true" ? "live" : "test";
      const { error } = await client
        .from("user_subscriptions")
        .upsert(
          {
            razorpay_subscription_id: record.id,
            user_id: record.userId,
            plan_id: record.planId,
            status: record.status,
            environment,
            created_at: record.createdAt,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "razorpay_subscription_id" },
        );
      if (error) throw error;
    },
    async getById(id: string): Promise<SubscriptionRecord | null> {
      const { data } = await client
        .from("user_subscriptions")
        .select("razorpay_subscription_id, user_id, plan_id, status, created_at, environment, paid_through_at, last_payment_id")
        .eq("razorpay_subscription_id", id)
        .maybeSingle();
      return data ? loadRecord(data as Record<string, unknown>) : null;
    },
    async getForUser(userId: string): Promise<SubscriptionRecord | null> {
      const { data } = await client
        .from("user_subscriptions")
        .select("razorpay_subscription_id, user_id, plan_id, status, created_at, environment, paid_through_at, last_payment_id, updated_at")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false })
        .limit(20);
      const rows = Array.isArray(data) ? (data as Array<Record<string, unknown>>) : [];
      if (rows.length === 0) return null;
      const records = await Promise.all(rows.map((row) => loadRecord(row)));
      return pickBestSubscriptionForUser(records);
    },
  };
}
