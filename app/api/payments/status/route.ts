import { NextResponse, type NextRequest } from "next/server";
import { isPaymentProcessingEnabled, loadPaymentConfig } from "@/lib/payments/config";
import { getSubscriptionForUser } from "@/lib/payments/subscriptions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

export async function GET(request: NextRequest) {
  const config = loadPaymentConfig();
  if (!isPaymentProcessingEnabled(config)) {
    return jsonError("Payments are disabled on this deployment.", 503);
  }
  void request;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return jsonError("Sign in to check subscription status.", 401);
  }
  const subscription = await getSubscriptionForUser(user.id);
  if (!subscription || subscription.status !== "active") {
    return NextResponse.json({ active: false, plan: null, status: "free" });
  }
  return NextResponse.json({
    active: true,
    plan: subscription.planId,
    status: subscription.status,
  });
}
