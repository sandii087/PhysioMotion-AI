import type { Metadata } from "next";
import { BookOpen, CreditCard, Layers, ListChecks, LogOut, ShieldCheck, Sparkles } from "lucide-react";
import Link from "next/link";
import { signOutAction } from "@/app/auth/actions";
import { AccountSettingsForm } from "@/components/account-settings-form";
import { requireUser } from "@/lib/auth";
import { getEntitlements } from "@/lib/entitlements";
import { getSubscriptionForUser } from "@/lib/payments/subscriptions";
import { formatUsd, PLAN_DEFINITIONS, type PlanKey } from "@/lib/payments/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Account | PhysioMotion AI" };

type RecentEvent = {
  event_type: string;
  event_metadata: Record<string, unknown> | null;
  created_at: string;
};

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

export default async function AccountPage() {
  const user = await requireUser("/account");
  const supabase = await createSupabaseServerClient();

  const [profileResult, eventsCount, cardsCount, plansCount, recentResult, entitlements, subscription] = await Promise.all([
    supabase.from("profiles").select("display_name,education_stage,preferred_language,created_at").eq("id", user.id).maybeSingle(),
    supabase.from("learning_events").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("flashcards").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("study_plans").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    supabase
      .from("learning_events")
      .select("event_type,event_metadata,created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5),
    getEntitlements(user),
    getSubscriptionForUser(user.id).catch(() => null),
  ]);

  const profile = profileResult.data;
  const recentEvents = (recentResult.data as RecentEvent[] | null) ?? [];

  return (
    <div className="account-page">
      <section className="page-heading-row">
        <div>
          <p className="eyebrow"><span className="eyebrow-line" /> YOUR ACCOUNT</p>
          <h1>Learning <em>settings</em></h1>
          <p>Manage how you appear in the studio and review what is stored in your account.</p>
        </div>
        <form action={signOutAction}>
          <button className="control-soft" type="submit"><LogOut size={14} /> Sign out</button>
        </form>
      </section>

      {profileResult.error && (
        <p className="form-message form-message-error" role="alert">The profile could not be loaded. Refresh to try again.</p>
      )}

      <div className="account-grid">
        <section className="panel-card">
          <div className="panel-title-row">
            <div>
              <h2>Profile</h2>
              <p>Signed in as <strong>{user.email ?? "account"}</strong> · role: {user.role ?? "student"}</p>
            </div>
          </div>
          <AccountSettingsForm
            displayName={user.displayName ?? ""}
            educationStage={user.educationStage ?? ""}
            preferredLanguage={user.preferredLanguage}
          />
          <p className="field-hint">Email address changes and account deletion are not available in this prototype.</p>
        </section>

        <section className="panel-card">
          <div className="panel-title-row">
            <div>
              <h2>Account summary</h2>
              <p>Member since {formatDate(profile?.created_at)}.</p>
            </div>
          </div>
          <div className="account-stat-grid">
            <Link href="/study" className="account-stat">
              <ListChecks size={17} />
              <strong>{plansCount.count ?? 0}</strong>
              <span>Study plans</span>
            </Link>
            <Link href="/flashcards" className="account-stat">
              <Layers size={17} />
              <strong>{cardsCount.count ?? 0}</strong>
              <span>Flashcards</span>
            </Link>
            <Link href="/library" className="account-stat">
              <BookOpen size={17} />
              <strong>{eventsCount.count ?? 0}</strong>
              <span>Learning events</span>
            </Link>
            <Link href="/tutor" className="account-stat">
              <Sparkles size={17} />
              <strong>Open</strong>
              <span>AI study partner</span>
            </Link>
          </div>
        </section>

        <section className="panel-card">
          <div className="panel-title-row">
            <div>
              <h2><CreditCard size={18} style={{display:'inline', verticalAlign:'-3px'}} /> Subscription</h2>
              <p>Plan status is based on verified server-side records. Real payments remain disabled.</p>
            </div>
            <Link className="button-secondary button-compact" href="/pricing">View plans</Link>
          </div>
          <div className="account-subscription">
            <p><strong>Current tier:</strong> {entitlements.tier.charAt(0).toUpperCase() + entitlements.tier.slice(1)}</p>
            <p><strong>Status:</strong> {entitlements.isActivePaid ? "Active" : subscription?.status === "cancelled" ? "Cancelled" : subscription?.status === "expired" || subscription?.status === "halted" ? subscription.status : subscription?.status === "pending" ? "Pending verification" : "No active paid subscription"}</p>
            {subscription?.planId ? <p><strong>Plan:</strong> {subscription.planId}</p> : null}
            {subscription?.paidThroughAt ? <p><strong>Access through:</strong> {formatDate(subscription.paidThroughAt)}</p> : null}
            {subscription && !entitlements.isActivePaid && subscription.status === "active" ? <p className="field-hint">Subscription record exists but is not currently entitled (expired or not eligible in this environment).</p> : null}
            <p className="field-hint">Upgrades use Razorpay Test Mode only when explicitly enabled on the server. Live payments are disabled.</p>
          </div>
        </section>

        <section className="panel-card">
          <div className="panel-title-row">
            <div>
              <h2>Recent learning activity</h2>
              <p>Only recorded when you are signed in and open a movement term, play its draft movement illustration or compare movements.</p>
            </div>
          </div>
          {recentEvents.length > 0 ? (
            <ul className="activity-list">
              {recentEvents.map((event, index) => {
                const movementName = typeof event.event_metadata?.movementName === "string" ? event.event_metadata.movementName : "Movement term";
                return (
                  <li key={`${event.created_at}-${index}`}>
                    <span className="activity-dot" />
                    <span>
                      <strong>{event.event_type === "animation_play" ? "Played draft movement illustration" : event.event_type === "comparison" ? "Compared movement" : "Viewed draft term"}</strong>
                      <small>{movementName} · {formatDate(event.created_at)}</small>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="plan-empty">No learning activity recorded yet. Open a movement term from the library to begin.</p>
          )}
        </section>

        <section className="panel-card panel-card-muted">
          <div className="side-info-icon"><ShieldCheck size={17} /></div>
          <div>
            <h2>What is stored</h2>
            <ul className="side-list">
              <li>Profile details, study plans and tasks, flashcards and review ratings.</li>
              <li>Learning-event metadata (movement slug/name, event type, timestamp).</li>
              <li>AI chat transcripts stay in this browser only; they are not saved to your account.</li>
              <li>No patient records or clinical assessment data should be entered.</li>
            </ul>
            <p className="field-hint">Row-level security restricts each table to your own authenticated user id. Draft movement content remains local and unreviewed.</p>
          </div>
        </section>
      </div>
    </div>
  );
}
