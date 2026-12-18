import type { Metadata } from "next";
import Link from "next/link";
import { PricingCheckout } from "@/components/pricing-checkout";
import { loadPaymentConfig, PLAN_DEFINITIONS, type PlanKey } from "@/lib/payments/config";
import { isPaymentProcessingEnabled } from "@/lib/payments/config";
import { getSessionUser } from "@/lib/auth";
import { getEntitlements } from "@/lib/entitlements";

export const metadata: Metadata = {
  title: "Plans & pricing | PhysioMotion AI",
  description: "Free and paid USD subscription plans for PhysioMotion AI.",
};

const COMPARISON = [
  { feature: "Draft movement library & 3D anatomy viewer", free: "Yes", premium: "Yes", professional: "Yes", institutional: "Yes" },
  { feature: "Quizzes & viva practice (draft)", free: "Yes", premium: "Yes", professional: "Yes", institutional: "Yes" },
  { feature: "Flashcards & study planner (signed in)", free: "Yes", premium: "Yes", professional: "Yes", institutional: "Yes" },
  { feature: "AI study partner", free: "8/min · 30/day", premium: "20/min · 200/day", professional: "40/min · 500/day", institutional: "60/min · 1500/day" },
  { feature: "Advanced workflows / priority support", free: "—", premium: "—", professional: "Planned", institutional: "Planned" },
];

const FAQS = [
  { q: "Are real payments enabled?", a: "No. Real payments remain disabled until security, hosting eligibility, and end-to-end testing are complete. Test-mode checkout is only available when explicitly enabled by the owner." },
  { q: "What currency do you use?", a: "All prices are shown in US dollars (USD). Payment processing uses integer cents internally for accuracy." },
  { q: "Can I cancel?", a: "Yes. Subscription management and cancellation controls are available in Account settings (and will reflect verified subscription status once enabled)." },
  { q: "Is this medical advice?", a: "No. PhysioMotion AI is an educational draft tool. Content is not clinically validated and must not be used for diagnosis or treatment." },
];

export default async function PricingPage() {
  const [config, user] = [loadPaymentConfig(), await getSessionUser()];
  const entitlements = await getEntitlements(user).catch(() => ({ tier: "free" as const, planKey: null, isActivePaid: false, isOwner: false, aiChatLimitPerMinute: 8 }));
  const keys = Object.keys(PLAN_DEFINITIONS) as PlanKey[];
  const plans = keys.map((key) => ({
    key,
    name: PLAN_DEFINITIONS[key].name,
    cents: PLAN_DEFINITIONS[key].cents,
    period: PLAN_DEFINITIONS[key].period,
    configured: Boolean(config.plans[key]?.id),
  }));
  const paymentsEnabled = isPaymentProcessingEnabled(config);

  return (
    <div className="pricing-page">
      <section className="pricing-hero-v2">
        <p className="eyebrow"><span className="eyebrow-line" /> PLANS &amp; PRICING</p>
        <h1>Learn anatomy with a <em>plan that fits.</em></h1>
        <p className="pricing-lede">
          Clear USD pricing for students, professionals, and institutions. Start free, upgrade when you need more AI
          study capacity.
        </p>
      </section>

      <section aria-label="Subscription plans" className="mt-6">
        <PricingCheckout plans={plans} paymentsEnabled={paymentsEnabled} currentTier={entitlements.tier} currentPlanKey={entitlements.planKey} isActivePaid={entitlements.isActivePaid} />
      </section>

      <section className="glass-panel pricing-compare" aria-label="Feature comparison">
        <h2>Feature comparison</h2>
        <p className="pricing-compare-lede">Only features that exist now (or are clearly marked planned) are listed.</p>
        <div className="pricing-table-wrap">
          <table className="pricing-table">
            <thead>
              <tr><th>Feature</th><th>Free</th><th>Premium</th><th>Professional</th><th>Institutional</th></tr>
            </thead>
            <tbody>
              {COMPARISON.map((row) => (
                <tr key={row.feature}>
                  <td>{row.feature}</td><td>{row.free}</td><td>{row.premium}</td><td>{row.professional}</td><td>{row.institutional}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="pricing-faq" aria-label="Frequently asked questions">
        <h2>Questions &amp; answers</h2>
        <div className="pricing-faq-grid">
          {FAQS.map((item) => (
            <details key={item.q} className="pricing-faq-item glass-panel">
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <div className="mt-8">
        <Link href="/" className="back-link">← Overview</Link>
      </div>
    </div>
  );
}
