import type { Metadata } from "next";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock3,
  History,
  Layers,
  ListChecks,
  PlayCircle,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { InteractiveCard } from "@/components/interactive-card";
import { requireUser } from "@/lib/auth";
import { isCardDue } from "@/lib/flashcards";
import { getMovementBySlug, movements } from "@/lib/movements";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Learning progress | PhysioMotion AI" };

type RawEvent = {
  event_type: string;
  event_metadata: Record<string, unknown> | null;
  created_at: string;
};

type RawCard = {
  id: string;
  flashcard_reviews: Array<{
    reviewed_at: string;
    next_review_at: string | null;
    quality: number;
  }> | null;
};

type RawPlan = {
  id: string;
  title: string;
  status: string;
  goal_date: string | null;
  study_tasks: Array<{ id: string; completed_at: string | null }> | null;
};

function formatWhen(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function eventLabel(eventType: string) {
  if (eventType === "animation_play") return "Played draft movement illustration";
  if (eventType === "comparison") return "Compared draft movement";
  return "Viewed draft movement";
}

function eventSlug(event: RawEvent): string | null {
  const slug = event.event_metadata?.movementSlug;
  return typeof slug === "string" ? slug : null;
}

export default async function ProgressPage() {
  const user = await requireUser("/progress");
  const supabase = await createSupabaseServerClient();

  const [eventsResult, eventCountResult, cardsResult, plansResult] = await Promise.all([
    supabase
      .from("learning_events")
      .select("event_type,event_metadata,created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("learning_events").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    supabase
      .from("flashcards")
      .select("id,flashcard_reviews(reviewed_at,next_review_at,quality)")
      .eq("user_id", user.id)
      .limit(200),
    supabase
      .from("study_plans")
      .select("id,title,status,goal_date,study_tasks(id,completed_at)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const loadError = Boolean(
    eventsResult.error || eventCountResult.error || cardsResult.error || plansResult.error,
  );
  const events = (eventsResult.data as RawEvent[] | null) ?? [];
  const cards = (cardsResult.data as RawCard[] | null) ?? [];
  const plans = (plansResult.data as RawPlan[] | null) ?? [];

  const explored = new Map<string, { count: number; lastAt: string; lastType: string }>();
  for (const event of events) {
    const slug = eventSlug(event);
    if (!slug || !getMovementBySlug(slug)) continue;
    const existing = explored.get(slug);
    if (existing) {
      existing.count += 1;
    } else {
      explored.set(slug, { count: 1, lastAt: event.created_at, lastType: event.event_type });
    }
  }

  const reviewedCards = cards.filter((card) => (card.flashcard_reviews ?? []).length > 0).length;
  const dueCards = cards.filter((card) => {
    const reviews = [...(card.flashcard_reviews ?? [])].sort(
      (a, b) => new Date(b.reviewed_at).getTime() - new Date(a.reviewed_at).getTime(),
    );
    return isCardDue(reviews[0]?.next_review_at ?? null);
  }).length;

  const activePlans = plans.filter((plan) => plan.status === "active");
  const totalTasks = plans.reduce((sum, plan) => sum + (plan.study_tasks ?? []).length, 0);
  const doneTasks = plans.reduce(
    (sum, plan) => sum + (plan.study_tasks ?? []).filter((task) => task.completed_at).length,
    0,
  );
  const plays = events.filter((event) => event.event_type === "animation_play").length;
  const comparisons = events.filter((event) => event.event_type === "comparison").length;
  const eventCount = eventCountResult.count ?? events.length;

  return (
    <div className="progress-page">
      <section className="page-heading-row">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-line" /> LEARNING PROGRESS
          </p>
          <h1>
            Your learning <em>trail.</em>
          </h1>
          <p>
            Signed in as <strong>{user.email ?? "your account"}</strong>. Only activity recorded while signed in is
            counted here; AI conversations stay in the browser tab and are not saved.
          </p>
        </div>
        <div className="page-heading-actions">
          <Link className="button-secondary button-compact" href="/library">
            <BookOpen size={15} /> Open library
          </Link>
          <Link className="button-primary button-compact" href="/tutor">
            <Sparkles size={15} /> AI study partner
          </Link>
        </div>
      </section>

      {loadError && (
        <p className="form-message form-message-error" role="alert">
          Some progress data could not be loaded right now. Refresh to try again.
        </p>
      )}

      <section className="progress-overview-grid" aria-label="Progress summary">
        <InteractiveCard className="progress-stat-card glass-panel" maxTilt={2.5}>
          <span className="progress-stat-icon">
            <BookOpen size={19} />
          </span>
          <div>
            <span className="progress-stat-label">MOVEMENTS EXPLORED</span>
            <strong>
              {explored.size} <small>/ {movements.length} draft terms</small>
            </strong>
            <p>Unique terms with a recorded view in the 3D movement viewer.</p>
          </div>
        </InteractiveCard>
        <InteractiveCard className="progress-stat-card glass-panel" maxTilt={2.5}>
          <span className="progress-stat-icon">
            <History size={19} />
          </span>
          <div>
            <span className="progress-stat-label">LEARNING EVENTS</span>
            <strong>
              {eventCount} <small>recorded</small>
            </strong>
            <p>
              {plays} illustration play{plays === 1 ? "" : "s"} · {comparisons} comparison
              {comparisons === 1 ? "" : "s"}
            </p>
          </div>
        </InteractiveCard>
        <InteractiveCard className="progress-stat-card glass-panel" maxTilt={2.5}>
          <span className="progress-stat-icon">
            <Layers size={19} />
          </span>
          <div>
            <span className="progress-stat-label">FLASHCARDS</span>
            <strong>
              {dueCards} <small>due · {cards.length} saved</small>
            </strong>
            <p>{reviewedCards} card{reviewedCards === 1 ? "" : "s"} reviewed at least once.</p>
          </div>
        </InteractiveCard>
        <InteractiveCard className="progress-stat-card glass-panel" maxTilt={2.5}>
          <span className="progress-stat-icon">
            <ListChecks size={19} />
          </span>
          <div>
            <span className="progress-stat-label">STUDY TASKS</span>
            <strong>
              {doneTasks} <small>/ {totalTasks} complete</small>
            </strong>
            <p>
              {activePlans.length} active plan{activePlans.length === 1 ? "" : "s"} · {plans.length} total.
            </p>
          </div>
        </InteractiveCard>
      </section>

      <div className="progress-columns">
        <section className="panel-card progress-terms-panel">
          <div className="panel-title-row">
            <div>
              <h2>Draft movement coverage</h2>
              <p>Every term stays marked draft until source-checked and clinically reviewed.</p>
            </div>
            <span className="draft-chip">Review pending</span>
          </div>
          <ul className="progress-term-list">
            {movements.map((movement) => {
              const stat = explored.get(movement.slug);
              return (
                <li key={movement.id} className={stat ? "explored" : ""}>
                  <span className="progress-term-status" aria-hidden="true">
                    {stat ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                  </span>
                  <span className="progress-term-copy">
                    <strong>{movement.name}</strong>
                    <small>
                      {stat
                        ? `${stat.count} event${stat.count === 1 ? "" : "s"} · last ${formatWhen(stat.lastAt)}`
                        : `${movement.region} · not opened yet`}
                    </small>
                  </span>
                  <Link
                    className="text-button"
                    href={`/movements/${movement.slug}`}
                    aria-label={`Open ${movement.name}`}
                  >
                    {stat ? "Open" : "Explore"} <ArrowUpRight size={14} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="progress-stack">
          <section className="panel-card">
            <div className="panel-title-row">
              <div>
                <h2>Study plans</h2>
                <p>Task completion across your saved plans.</p>
              </div>
              <Link className="section-link" href="/study">
                Planner <ArrowRight size={14} />
              </Link>
            </div>
            {plans.length === 0 ? (
              <div className="progress-empty">
                <CalendarDays size={20} />
                <div>
                  <strong>No study plans yet</strong>
                  <p>Create one in the study planner and break it into a few small tasks.</p>
                </div>
              </div>
            ) : (
              <ul className="progress-plan-list">
                {plans.map((plan) => {
                  const tasks = plan.study_tasks ?? [];
                  const done = tasks.filter((task) => task.completed_at).length;
                  const percent = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
                  return (
                    <li key={plan.id}>
                      <div className="progress-plan-head">
                        <strong>{plan.title}</strong>
                        <span className={`status-pill status-${plan.status}`}>{plan.status}</span>
                      </div>
                      <div
                        className="progress-track"
                        role="progressbar"
                        aria-label={`${plan.title}: ${percent}% complete`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={percent}
                      >
                        <span style={{ width: `${percent}%` }} />
                      </div>
                      <small>
                        {done}/{tasks.length} tasks done
                        {plan.goal_date ? ` · goal ${plan.goal_date}` : ""}
                      </small>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="panel-card">
            <div className="panel-title-row">
              <div>
                <h2>Recent activity</h2>
                <p>Latest recorded views, illustration plays and comparisons.</p>
              </div>
              <Link className="section-link" href="/flashcards">
                Flashcards <ArrowRight size={14} />
              </Link>
            </div>
            {events.length === 0 ? (
              <div className="progress-empty">
                <Clock3 size={20} />
                <div>
                  <strong>No activity yet</strong>
                  <p>Open a movement term and press play on its draft illustration to record an event.</p>
                </div>
              </div>
            ) : (
              <ul className="activity-list">
                {events.slice(0, 8).map((event, index) => {
                  const slug = eventSlug(event);
                  const movement = slug ? getMovementBySlug(slug) : undefined;
                  const name =
                    typeof event.event_metadata?.movementName === "string"
                      ? event.event_metadata.movementName
                      : movement?.name ?? "Draft movement term";
                  return (
                    <li key={`${event.created_at}-${index}`}>
                      <span className="activity-dot" />
                      <span>
                        <strong>
                          {eventLabel(event.event_type)}: {name}
                        </strong>
                        <small>{formatWhen(event.created_at)}</small>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      <section className="progress-next glass-panel">
        <div>
          <p className="eyebrow">KEEP GOING</p>
          <h2>Turn review into recall.</h2>
          <p>
            Open the draft movement you explored last, ask the AI study partner to quiz you, or turn a term into a
            flashcard.
          </p>
        </div>
        <div className="progress-next-actions">
          <Link className="button-primary button-compact" href="/flashcards">
            <Layers size={15} /> Review flashcards
          </Link>
          <Link className="button-secondary button-compact" href="/tutor">
            <Sparkles size={15} /> Ask the study partner
          </Link>
          <Link className="button-secondary button-compact" href="/anatomy">
            <PlayCircle size={15} /> 3D anatomy lab
          </Link>
        </div>
      </section>
    </div>
  );
}
