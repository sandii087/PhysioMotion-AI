import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getEntitlements } from "@/lib/entitlements";
import { loadPaymentConfig, formatUsd, PLAN_DEFINITIONS, PLAN_ENV_KEYS, type PlanKey } from "@/lib/payments/config";
import { getSubscriptionForUser } from "@/lib/payments/subscriptions";

export const metadata: Metadata = {
  title: "Owner dashboard | PhysioMotion AI",
  description: "Owner-only operational and revenue status. No fabricated analytics.",
};

export const dynamic = "force-dynamic";

function boolLabel(value: boolean, yes = "Yes", no = "No") {
  return value ? yes : no;
}

export default async function OwnerPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login?next=%2Fowner");
  }
  const entitlements = await getEntitlements(user);
  if (!entitlements.isOwner) {
    redirect("/");
  }

  const config = loadPaymentConfig();
  const subscription = await getSubscriptionForUser(user.id).catch(() => null);
  const hasServiceRole = Boolean(process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
  const hasSupabaseUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL);

  const planKeys = Object.keys(PLAN_DEFINITIONS) as PlanKey[];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-8">
        <p className="text-sm font-medium text-slate-500">Owner only</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Revenue & operations</h1>
        <p className="mt-3 max-w-3xl text-sm text-slate-600">
          This dashboard shows only configuration and records available to this deployment. It does not fabricate
          financial analytics. Real payments are disabled until explicitly enabled.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-5 shadow-sm backdrop-blur">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Payments enabled</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{boolLabel(config.paymentsEnabled)}</p>
          <p className="mt-2 text-xs text-slate-500">Real payments must stay disabled until readiness is verified.</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-5 shadow-sm backdrop-blur">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Test mode</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{boolLabel(config.testMode)}</p>
          <p className="mt-2 text-xs text-slate-500">Test mode requires rzp_test_ key and explicit opt-in.</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-5 shadow-sm backdrop-blur">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Webhook secret</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{boolLabel(Boolean(config.webhookSecret), "Configured", "Missing")}</p>
          <p className="mt-2 text-xs text-slate-500">Required for webhook signature verification.</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white/70 p-5 shadow-sm backdrop-blur">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Durable store</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{boolLabel(hasServiceRole && hasSupabaseUrl, "Configured", "Not configured")}</p>
          <p className="mt-2 text-xs text-slate-500">Service role + Supabase URL needed for persistent payment records.</p>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200/80 bg-white/70 p-6 shadow-sm backdrop-blur">
          <h2 className="text-lg font-semibold text-slate-900">Plans (USD)</h2>
          <p className="mt-1 text-sm text-slate-600">Configured plan IDs and owner-confirmed prices. Raw cents are never displayed.</p>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Plan</th>
                  <th className="py-2 pr-4">Price</th>
                  <th className="py-2 pr-4">Period</th>
                  <th className="py-2">Configured</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80">
                {planKeys.map((key) => {
                  const def = PLAN_DEFINITIONS[key];
                  const configured = Boolean(config.plans[key]?.id);
                  return (
                    <tr key={key}>
                      <td className="py-2 pr-4 font-medium text-slate-800">{def.name}</td>
                      <td className="py-2 pr-4 text-slate-700">${formatUsd(def.cents)} USD</td>
                      <td className="py-2 pr-4 text-slate-700">{def.period}</td>
                      <td className="py-2 text-slate-700">{boolLabel(configured)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white/70 p-6 shadow-sm backdrop-blur">
          <h2 className="text-lg font-semibold text-slate-900">Revenue status (honest)</h2>
          <div className="mt-4 space-y-3 text-sm text-slate-700">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200/80 pb-2">
              <span>Real revenue recorded</span>
              <span className="font-medium">$0.00 USD (payments disabled)</span>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-slate-200/80 pb-2">
              <span>Test revenue recorded</span>
              <span className="font-medium">Not available without durable store / no test charges recorded</span>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-slate-200/80 pb-2">
              <span>Registered users / subscribers</span>
              <span className="font-medium">Unavailable (service role not configured)</span>
            </div>
            <div className="flex items-center justify-between gap-4 border-b border-slate-200/80 pb-2">
              <span>Webhook events</span>
              <span className="font-medium">Unavailable (service role not configured)</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span>Your subscription record</span>
              <span className="font-medium">{subscription ? `${subscription.status} (${subscription.planId})` : "None"}</span>
            </div>
          </div>
          <p className="mt-4 text-xs text-slate-500">
            User counts, payment transactions, and webhook logs require a configured Supabase service role and applied
            migrations. No values are estimated or fabricated.
          </p>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-slate-200/80 bg-white/70 p-6 shadow-sm backdrop-blur">
        <h2 className="text-lg font-semibold text-slate-900">Operational checklist</h2>
        <ul className="mt-4 space-y-2 text-sm text-slate-700">
          <li>{config.paymentsEnabled ? "⚠️" : "✅"} Real payments disabled (`PAYMENTS_ENABLED=false`).</li>
          <li>{config.razorpayKeyId ? "✅" : "⚠️"} Razorpay key ID configured.</li>
          <li>{config.razorpayKeySecret ? "✅" : "⚠️"} Razorpay key secret configured.</li>
          <li>{config.webhookSecret ? "✅" : "⚠️"} Webhook secret configured.</li>
          <li>{hasServiceRole && hasSupabaseUrl ? "✅" : "⚠️"} Durable Supabase store configured (required before production payments).</li>
          <li>⚠️ Hosted migration application / webhook delivery verification still require owner action.</li>
          <li>⚠️ Commercial hosting eligibility (Vercel Hobby is non-commercial) must be resolved before live subscriptions.</li>
        </ul>
      </section>
    </div>
  );
}
