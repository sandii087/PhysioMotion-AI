import type { Metadata } from "next";
import Link from "next/link";
import { PricingCheckout } from "@/components/pricing-checkout";
import { loadPaymentConfig, PLAN_DEFINITIONS, type PlanKey } from "@/lib/payments/config";

export const metadata: Metadata = {
  title: "Subscription plans | PhysioMotion AI",
  description: "USD subscription plans for PhysioMotion AI. Prices are displayed in US dollars.",
};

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
          Real payments are disabled (PAYMENTS_ENABLED=false). Feature entitlements are enforced server-side.
        </p>
      </section>

      <section aria-label="Subscription plans" className="mt-6">
        <PricingCheckout plans={plans} />
      </section>

      <div className="mt-8">
        <Link href="/" className="back-link">
          ← Overview
        </Link>
      </div>
    </div>
  );
}
