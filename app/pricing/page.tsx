import type { Metadata } from "next";
import Link from "next/link";
import { loadPaymentConfig, formatUsd, PLAN_DEFINITIONS, type PlanKey } from "@/lib/payments/config";

export const metadata: Metadata = {
  title: "Subscription plans | PhysioMotion AI",
  description: "USD subscription plans for PhysioMotion AI. Prices are displayed in US dollars.",
};

// The pricing page reads plan configuration from the server environment
// (never from client code). Live payments are disabled; only plans whose
// Razorpay plan IDs are configured are shown.
export default function PricingPage() {
  const config = loadPaymentConfig();
  const keys = Object.keys(PLAN_DEFINITIONS) as PlanKey[];
  return (
    <div className="pricing-page">
      <section className="glass-panel pricing-hero">
        <p className="eyebrow">
          <span className="eyebrow-line" /> SUBSCRIPTION PLANS
        </p>
        <h1>
          USD pricing, <em>clear.</em>
        </h1>
        <p className="pricing-lede">
          All prices are displayed in US dollars. Internal verification uses integer cents only; raw cent values are
          never shown as dollar prices.
        </p>
        <p className="pricing-note">
          Real payments are disabled (PAYMENTS_ENABLED=false). These plans exist in Razorpay Test Mode; feature
          entitlements are enforced server-side and only implemented features are active.
        </p>
      </section>

      <section className="pricing-grid" aria-label="Subscription plans">
        {keys
          .filter((key) => config.plans[key])
          .map((key) => {
            const plan = config.plans[key];
            return (
              <article key={key} className="glass-panel pricing-card">
                <h2>{PLAN_DEFINITIONS[key].name}</h2>
                <p className="pricing-price">{formatUsd(plan.cents)}</p>
                <p className="pricing-frequency">
                  Every {plan.period === "monthly" ? 1 : 12} month{plan.period === "monthly" ? "" : "s"}
                </p>
                <p className="pricing-plan-id">{plan.id}</p>
              </article>
            );
          })}
      </section>

      <Link href="/" className="back-link">
        ← Overview
      </Link>
    </div>
  );
}
