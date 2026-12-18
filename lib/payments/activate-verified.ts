import "server-only";

import { createClient } from "@supabase/supabase-js";

function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export type VerifiedActivationInput = {
  providerEventId: string;
  eventName: string;
  environment: "test" | "live";
  subscriptionId: string;
  paymentId: string;
  paymentStatus: string;
  planId: string;
  amountCents: number;
  currency: string;
  eventCreatedAt?: string | null;
  payload?: unknown;
};

export async function processVerifiedPaymentAtomically(input: VerifiedActivationInput): Promise<{
  ok: boolean;
  status: string;
  action?: string;
  error?: string;
}> {
  const client = getServiceClient();
  if (!client) return { ok: false, status: "unavailable", error: "durable_store_unavailable" };
  const { data, error } = await client.rpc("process_payment_webhook_event", {
    p_provider_event_id: input.providerEventId,
    p_event_name: input.eventName,
    p_environment: input.environment,
    p_payload: (input.payload ?? {}) as Record<string, unknown>,
    p_subscription_id: input.subscriptionId,
    p_payment_id: input.paymentId,
    p_payment_status: input.paymentStatus,
    p_plan_id: input.planId,
    p_amount_cents: input.amountCents,
    p_currency: input.currency,
    p_event_created_at: input.eventCreatedAt ?? null,
  });
  if (error) return { ok: false, status: "error", error: error.message };
  const result = (data ?? {}) as Record<string, unknown>;
  return { ok: result.status === "ok", status: String(result.status ?? "unknown"), action: typeof result.action === "string" ? result.action : undefined };
}
