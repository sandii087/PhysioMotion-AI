"use client";

import { useState } from "react";
import { formatUsd, type PlanKey } from "@/lib/payments/config";

type Plan = {
  key: PlanKey;
  name: string;
  cents: number;
  period: "monthly" | "yearly";
  configured: boolean;
};

export function PricingCheckout({ plans }: { plans: Plan[] }) {
  const [loading, setLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function startCheckout(planKey: PlanKey) {
    setLoading(planKey);
    setMessage(null);
    try {
      const res = await fetch("/api/payments/create-subscription", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ planKey }),
      });
      const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
      if (!res.ok) {
        setMessage(data?.error ?? "Unable to start checkout.");
        return;
      }
      if (data?.url) {
        window.location.assign(data.url);
        return;
      }
      setMessage("Subscription created in Test Mode, but no checkout URL was returned.");
    } catch {
      setMessage("Unable to start checkout.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {plans.map((plan) => (
          <article key={plan.key} className="glass-panel rounded-2xl p-6">
            <h2 className="text-lg font-semibold text-slate-900">{plan.name}</h2>
            <p className="mt-3 text-3xl font-semibold text-slate-900">${formatUsd(plan.cents)} <span className="text-sm font-normal text-slate-500">USD</span></p>
            <p className="mt-1 text-sm text-slate-600">Every {plan.period === "monthly" ? "1 month" : "1 year"}</p>
            <button
              type="button"
              className="button-primary mt-5 w-full"
              disabled={!plan.configured || loading === plan.key}
              onClick={() => startCheckout(plan.key)}
            >
              {loading === plan.key ? "Starting..." : "Subscribe (Test Mode)"}
            </button>
            {!plan.configured ? <p className="mt-2 text-xs text-slate-500">Plan ID not configured.</p> : null}
          </article>
        ))}
      </div>
      {message ? <p className="mt-4 text-sm text-slate-700">{message}</p> : null}
      <p className="mt-4 text-xs text-slate-500">
        Checkout requires sign-in and Test Mode/Payments to be explicitly enabled on the server. Live payments remain disabled.
      </p>
    </div>
  );
}
