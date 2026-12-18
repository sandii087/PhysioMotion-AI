"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Crown, Shield, Sparkles, Building2 } from "lucide-react";
import { isCurrentPaidPlan, planKeyFor, type TierId } from "@/lib/payments/plan-ui";

type Plan = {
  key: string;
  name: string;
  cents: number;
  period: "monthly" | "yearly";
  configured: boolean;
};

type CheckoutResponse = {
  url?: string;
  subscriptionId?: string;
  keyId?: string;
  planKey?: string;
  plan?: { price?: string; period?: string; name?: string };
  prefill?: { email?: string; name?: string };
  notes?: Record<string, string>;
  error?: string;
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpay(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const TIERS = [
  {
    tier: "free",
    name: "Free",
    icon: Sparkles,
    monthly: 0,
    annual: 0,
    description: "For exploring the anatomy studio and draft learning tools.",
    cta: "Get started free",
    featured: false,
    features: ["Draft movement library & 3D anatomy viewer", "Quizzes & viva practice (draft)", "Flashcards & study planner (signed in)", "AI study partner (limited daily use)"],
  },
  {
    tier: "premium",
    name: "Premium",
    icon: Crown,
    monthly: 9.99,
    annual: 99,
    description: "For physiotherapy students who want higher AI limits and full study access.",
    cta: "Upgrade to Premium",
    featured: true,
    features: ["Everything in Free", "Higher AI study partner limits", "Full practice workflow access", "Priority access to new study tools (as released)"],
  },
  {
    tier: "professional",
    name: "Professional",
    icon: Shield,
    monthly: 19.99,
    annual: 199,
    description: "For clinicians and educators who need expanded AI usage.",
    cta: "Choose Professional",
    featured: false,
    features: ["Everything in Premium", "Higher professional AI limits", "Advanced learning workflows (as released)", "Priority support (planned)"],
  },
  {
    tier: "institutional",
    name: "Institutional",
    icon: Building2,
    monthly: 99,
    annual: 999,
    description: "For institutions needing the highest limits and admin controls.",
    cta: "Choose Institutional",
    featured: false,
    features: ["Everything in Professional", "Highest AI usage limits", "Institution/admin controls (planned)", "Institutional onboarding (planned)"],
  },
] as const;



export function PricingCheckout({ plans, paymentsEnabled, currentTier, currentPlanKey, isActivePaid }: { plans: Plan[]; paymentsEnabled: boolean; currentTier: "free" | "premium" | "professional" | "institutional"; currentPlanKey: string | null; isActivePaid: boolean; }) {
  const router = useRouter();
  const [yearly, setYearly] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: "error" | "success" | "info"; text: string } | null>(null);

  const byKey = useMemo(() => new Map(plans.map((p) => [p.key, p])), [plans]);

  async function startCheckout(tier: TierId) {
    const planKey = planKeyFor(tier, yearly);
    if (!planKey) {
      router.push("/register");
      return;
    }
    if (isActivePaid && currentPlanKey === planKey) {
      setMessage({ type: "info", text: "This is already your current active plan." });
      return;
    }
    const plan = byKey.get(planKey);
    setMessage(null);
    if (!plan?.configured || !paymentsEnabled) {
      setMessage({ type: "info", text: "Checkout is not available on this deployment yet. You can still use the free plan." });
      return;
    }
    setLoading(planKey);
    try {
      const res = await fetch("/api/payments/create-subscription", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ planKey }),
      });
      const data = (await res.json().catch(() => null)) as CheckoutResponse | null;
      if (!res.ok) {
        setMessage({ type: "error", text: data?.error ?? "Unable to start checkout. Please sign in and try again." });
        return;
      }
      if (data?.subscriptionId && data?.keyId) {
        const ok = await loadRazorpay();
        if (ok && window.Razorpay) {
          const rzp = new window.Razorpay({
            key: data.keyId,
            subscription_id: data.subscriptionId,
            name: "PhysioMotion AI",
            description: `${data.plan?.name ?? plan.name} (${yearly ? "Annual" : "Monthly"})`,
            prefill: data.prefill ?? {},
            notes: data.notes ?? {},
            theme: { color: "#0f766e" },
            handler: async (response: Record<string, unknown>) => {
              try {
                const verify = await fetch("/api/payments/verify-checkout", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify(response),
                });
                const verifyData = (await verify.json().catch(() => null)) as { error?: string } | null;
                if (!verify.ok) {
                  setMessage({ type: "error", text: verifyData?.error ?? "Payment was received but verification failed. Please contact support." });
                  return;
                }
                setMessage({ type: "success", text: "Payment verified. Your subscription will be active shortly." });
                router.push("/account");
              } catch {
                setMessage({ type: "error", text: "Payment verification failed. If you were charged, contact support with your payment ID." });
              }
            },
            modal: { ondismiss: () => setMessage({ type: "info", text: "Checkout was cancelled. No payment was completed." }) },
          });
          rzp.open();
          return;
        }
      }
      if (data?.url) {
        window.location.assign(data.url);
        return;
      }
      setMessage({ type: "error", text: "Checkout could not be started." });
    } catch {
      setMessage({ type: "error", text: "Unable to start checkout. Please try again." });
    } finally {
      setLoading(null);
    }
  }

  return (
    <div>
      <div className="pricing-toggle" role="radiogroup" aria-label="Billing period">
        <button type="button" className={`pricing-toggle-btn${!yearly ? " active" : ""}`} onClick={() => { setYearly(false); setMessage(null); }} aria-pressed={!yearly}>Monthly</button>
        <button type="button" className={`pricing-toggle-btn${yearly ? " active" : ""}`} onClick={() => { setYearly(true); setMessage(null); }} aria-pressed={yearly}>
          Annual <span className="pricing-save">Save ~17%</span>
        </button>
      </div>

      <div className="pricing-cards">
        {TIERS.map((t) => {
          const price = yearly ? t.annual : t.monthly;
          const period = yearly ? "/year" : "/month";
          const planKey = planKeyFor(t.tier, yearly);
          const configured = planKey ? Boolean(byKey.get(planKey)?.configured) : true;
          const unavailable = planKey ? (!configured || !paymentsEnabled) : false;
          const isLoading = planKey !== null && loading === planKey;
          const isCurrentPlan = isActivePaid && planKey !== null && currentPlanKey === planKey;
          const isCurrentFree = !isActivePaid && t.tier === "free";
          return (
            <article key={t.tier} className={`pricing-card${t.featured ? " pricing-card-featured" : ""}${isCurrentPlan || isCurrentFree ? " pricing-card-current" : ""}`}>
              {isCurrentPlan ? <div className="pricing-badge">Current plan</div> : t.featured ? <div className="pricing-badge">Recommended for students</div> : null}
              <div className="pricing-card-head">
                <div className="pricing-card-icon"><t.icon size={20} /></div>
                <h2>{t.name}</h2>
                <p className="pricing-card-desc">{t.description}</p>
              </div>
              <div className="pricing-price">
                <span className="pricing-amount">${price === 0 ? "0" : price.toFixed(2).replace(/\.00$/, "")}</span>
                <span className="pricing-period">USD {period}</span>
              </div>
              {yearly && t.monthly > 0 ? <p className="pricing-annual-note">Billed ${t.annual} USD yearly (2 months free)</p> : <p className="pricing-annual-note">{t.monthly === 0 ? "No card required" : "Billed monthly"}</p>}
              <ul className="pricing-features">
                {t.features.map((f) => (
                  <li key={f}><Check size={15} className="pricing-check" aria-hidden="true" /><span>{f}</span></li>
                ))}
              </ul>
              <button
                type="button"
                className={t.featured ? "button-primary pricing-cta" : "button-secondary pricing-cta"}
                disabled={isLoading || isCurrentPlan}
                onClick={() => {
                  if (isCurrentPlan) return;
                  if (isCurrentFree) { router.push("/register"); return; }
                  void startCheckout(t.tier);
                }}
              >
                {isLoading ? "Starting checkout..." : isCurrentPlan ? "Current plan" : isCurrentFree ? (currentTier === "free" ? "Current free plan" : t.cta) : t.cta}
              </button>
              {isCurrentPlan ? <p className="pricing-unavailable"><a href="/account">Manage subscription in Account</a></p> : t.tier !== "free" && unavailable ? <p className="pricing-unavailable">Test checkout not enabled on this deployment yet.</p> : null}
            </article>
          );
        })}
      </div>

      {message ? (
        <div className={`pricing-message pricing-message-${message.type}`} role="status" aria-live="polite">{message.text}</div>
      ) : null}

      <p className="pricing-trust">
        <Shield size={14} aria-hidden="true" /> Secure checkout by Razorpay. Payments are verified server-side. Real payments remain disabled until authorized.
      </p>
    </div>
  );
}
