import type { Metadata } from "next";
import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { PricingCheckout } from "@/components/pricing-checkout";
import { loadPaymentConfig, PLAN_DEFINITIONS, type PlanKey } from "@/lib/payments/config";

export const metadata: Metadata = {
  title: "Plans & pricing | PhysioMotion AI",
  description: "Free and paid USD subscription plans for PhysioMotion AI.",
};

const COMPARISON = [
  { feature: "Movement library (draft records)", free: "Yes", premium: "Yes", professional: "Yes", institutional: "Yes" },
  { feature: "3D anatomy viewer (draft)", free: "Yes", premium: "Yes", professional: "Yes", institutional: "Yes" },
  { feature: "Quizzes & viva practice (draft)", free: "Yes", premium: "Yes", professional: "Yes", institutional: "Yes" },
  { feature: "Flashcards / study planner", free: "Signed in", premium: "Signed in", professional: "Signed in", institutional: "Signed in" },
  { feature: "AI study partner (Gemini/Rival when configured)", free: "8/min · 30/day", premium: "20/min · 200/day", professional: "40/min · 500/day", institutional: "60/min · 1500/day" },
  { feature: "Priority support / admin controls", free: "No", premium: "No", professional: "Planned", institutional: "Planned" },
] as const;

export default function PricingPage() {
  const config = loadPaymentConfig();
  const keys = Object.keys(PLAN_DEFINITIONS) as PlanKey[];
  const plans = keys.map((key) => ({
    key,
    name: PLAN_DEFINITIONS[key].name,
    cents: PLAN_DEFINITIONS[key].cents,
    period: PLAN_DEFINITIONS[key].period,
    configured: Boolean(config.plans[key]?.id),
  }));

  return (
    <div className="pricing-page">
      <section className="glass-panel pricing-hero">
        <p className="eyebrow">
          <span className="eyebrow-line" /> PLANS &amp; PRICING
        </p>
        <h1>
          Clear USD plans. <em>No hidden math.</em>
        </h1>
        <p className="pricing-lede">
          All prices are in US dollars. Real payments are disabled (<code>PAYMENTS_ENABLED=false</code>). Checkout
          works only when server-side Test Mode is explicitly enabled.
        </p>
      </section>

      <section aria-label="Free plan" className="mt-6">
        <div className="glass-panel rounded-2xl p-6" style={{maxWidth: 420}}>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Free</p>
          <h2 className="mt-2 text-2xl font-semibold text-slate-900">$0 <span className="text-sm font-normal text-slate-500">USD</span></h2>
          <p className="mt-2 text-sm text-slate-700">Access draft learning tools with free-tier AI limits. No payment required.</p>
        </div>
      </section>

      <section aria-label="Paid subscription plans" className="mt-6">
        <PricingCheckout plans={plans} />
      </section>

      <section className="glass-panel mt-8 rounded-2xl p-6" aria-label="Feature comparison">
        <h2 className="text-lg font-semibold text-slate-900">Feature comparison (implemented / honest)</h2>
        <p className="mt-2 text-sm text-slate-600">Only implemented or clearly planned items are shown. No clinical validation claims.</p>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-2 pr-4">Feature</th>
                <th className="py-2 pr-4">Free</th>
                <th className="py-2 pr-4">Premium</th>
                <th className="py-2 pr-4">Professional</th>
                <th className="py-2">Institutional</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {COMPARISON.map((row) => (
                <tr key={row.feature}>
                  <td className="py-2 pr-4 font-medium text-slate-800">{row.feature}</td>
                  <td className="py-2 pr-4 text-slate-700">{row.free}</td>
                  <td className="py-2 pr-4 text-slate-700">{row.premium}</td>
                  <td className="py-2 pr-4 text-slate-700">{row.professional}</td>
                  <td className="py-2 text-slate-700">{row.institutional}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-8">
        <Link href="/" className="back-link">
          ← Overview
        </Link>
      </div>
    </div>
  );
}
