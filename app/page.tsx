import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  Clock3,
  Layers,
  LogIn,
  PlayCircle,
  Rotate3D,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import AnatomyViewer from "@/components/anatomy-viewer";
import { InteractiveCard } from "@/components/interactive-card";
import { MovementCard } from "@/components/movement-card";
import { MovementPreview } from "@/components/movement-preview";
import { STRUCTURE_COUNTS } from "@/lib/anatomy";
import { getAnatomyMotion } from "@/lib/anatomy-motions";
import { getSessionUser, type SessionUser } from "@/lib/auth";
import { isCardDue } from "@/lib/flashcards";
import { getMovementBySlug, movements } from "@/lib/movements";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type DashboardSnapshot = {
  activePlans: number;
  tasksDone: number;
  tasksTotal: number;
  cardsTotal: number;
  cardsDue: number;
  eventCount: number;
  recentEvents: Array<{
    event_type: string;
    event_metadata: Record<string, unknown> | null;
    created_at: string;
  }>;
  loadError: boolean;
};

type RawCard = {
  id: string;
  flashcard_reviews: Array<{ reviewed_at: string; next_review_at: string | null }> | null;
};

function formatWhen(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

function eventLabel(eventType: string) {
  if (eventType === "animation_play") return "Played draft movement illustration";
  if (eventType === "comparison") return "Compared draft movement";
  return "Viewed draft movement";
}

function eventMovementSlug(event: DashboardSnapshot["recentEvents"][number]): string | null {
  const slug = event.event_metadata?.movementSlug;
  return typeof slug === "string" && getMovementBySlug(slug) ? slug : null;
}

async function loadSnapshot(user: SessionUser): Promise<DashboardSnapshot> {
  const supabase = await createSupabaseServerClient();

  const [plansResult, tasksResult, cardsResult, eventsCountResult, recentResult] = await Promise.all([
    supabase.from("study_plans").select("id,status").eq("user_id", user.id).limit(100),
    supabase.from("study_tasks").select("id,completed_at").eq("user_id", user.id).limit(300),
    supabase
      .from("flashcards")
      .select("id,flashcard_reviews(reviewed_at,next_review_at)")
      .eq("user_id", user.id)
      .limit(200),
    supabase.from("learning_events").select("id", { count: "exact", head: true }).eq("user_id", user.id),
    supabase
      .from("learning_events")
      .select("event_type,event_metadata,created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const plans = (plansResult.data as Array<{ id: string; status: string }> | null) ?? [];
  const tasks = (tasksResult.data as Array<{ id: string; completed_at: string | null }> | null) ?? [];
  const cards = (cardsResult.data as RawCard[] | null) ?? [];

  const cardsDue = cards.filter((card) => {
    const reviews = [...(card.flashcard_reviews ?? [])].sort(
      (left, right) => new Date(right.reviewed_at).getTime() - new Date(left.reviewed_at).getTime(),
    );
    return isCardDue(reviews[0]?.next_review_at ?? null);
  }).length;

  return {
    activePlans: plans.filter((plan) => plan.status === "active").length,
    tasksDone: tasks.filter((task) => task.completed_at).length,
    tasksTotal: tasks.length,
    cardsTotal: cards.length,
    cardsDue,
    eventCount: eventsCountResult.count ?? 0,
    recentEvents: (recentResult.data as DashboardSnapshot["recentEvents"] | null) ?? [],
    loadError: Boolean(plansResult.error || tasksResult.error || cardsResult.error || recentResult.error),
  };
}

export default async function DashboardPage() {
  const user = await getSessionUser();
  const snapshot = user ? await loadSnapshot(user) : null;
  const greetingName = user ? user.displayName || user.email?.split("@")[0] || "learner" : "learner";
  const featured = movements[0];
  const featuredMotion = getAnatomyMotion(featured.slug);

  // Deterministic "movement of the day" based on the UTC calendar day.
  const now = new Date();
  const dayNumber = Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 86_400_000);
  const movementOfDay = movements[dayNumber % movements.length] ?? featured;
  const movementOfDayMotion = getAnatomyMotion(movementOfDay.slug);

  const latestEventSlug = snapshot?.recentEvents.map(eventMovementSlug).find(Boolean) ?? null;
  const continueMovement = latestEventSlug ? getMovementBySlug(latestEventSlug) ?? featured : featured;
  const continueMotion = getAnatomyMotion(continueMovement.slug);
  const continueIsRecent = Boolean(latestEventSlug);

  const starterMovements = [
    movementOfDay,
    ...movements.filter((m) => m.slug !== movementOfDay.slug).slice(0, 5),
  ].slice(0, 6);

  return (
    <div className="dashboard-page">
      <section className="welcome-row">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-line" /> YOUR LEARNING STUDIO
          </p>
          <h1>
            Good morning, <em>{greetingName}.</em>
          </h1>
          <p className="welcome-subtitle">
            A clear, spatial way to learn movement vocabulary — built on licensed anatomy and honest draft notes.
          </p>
        </div>
        <div className="today-pill">
          <span className="today-dot" aria-hidden="true" />
          {user ? "Signed in · progress saves to your account" : "Guest preview · sign in to save progress"}
        </div>
      </section>

      <section className="dashboard-hero glass-panel">
        <div className="hero-copy">
          <div className="hero-chip">
            <Sparkles size={14} /> MOVEMENT, MADE VISIBLE
          </div>
          <h2>
            Understand the structure
            <br />
            behind every <em>movement.</em>
          </h2>
          <p>
            Orbit a real licensed anatomy model, isolate muscles and bones, and play movement-specific draft
            illustrations. Source-checked notes and clinical review are still in progress — nothing here is clinical
            guidance.
          </p>
          <div className="hero-actions">
            <Link className="button-primary" href="/library">
              Explore the movement library <ArrowRight size={16} />
            </Link>
            <Link className="button-secondary" href="/anatomy">
              <Rotate3D size={16} /> Open 3D anatomy lab
            </Link>
          </div>
          <div className="hero-proof">
            <span>
              <Check size={14} /> {STRUCTURE_COUNTS.total} licensed structures
            </span>
            <span>
              <Check size={14} /> CC BY-SA 4.0 attribution
            </span>
            <span>
              <Check size={14} /> Draft status shown clearly
            </span>
          </div>
        </div>
        <div className="dashboard-hero-visual">
          <AnatomyViewer variant="hero" autoRotate />
        </div>
      </section>

      <section className="dashboard-focus-grid" aria-label="Featured study paths">
        <InteractiveCard className="ai-entry-card glass-panel" maxTilt={3} lift={5}>
          <div className="ai-entry-orbit" aria-hidden="true" />
          <div className="card-icon-badge">
            <Sparkles size={19} />
          </div>
          <p className="eyebrow">AI STUDY PARTNER</p>
          <h2>
            Ask a question. <em>See the answer.</em>
          </h2>
          <p>
            A readable streaming tutor grounded in the draft library can explain terms, quiz you, and drive the 3D
            anatomy viewer with validated tools — Gemini or CortexOne Rival, configured server-side.
          </p>
          <div className="ai-entry-actions">
            <Link className="button-primary" href={user ? "/tutor" : "/login?next=%2Ftutor"}>
              {user ? "Open AI study partner" : "Sign in to study with AI"} <ArrowRight size={16} />
            </Link>
            <span className="ai-entry-note">Educational only · no personal medical advice</span>
          </div>
        </InteractiveCard>

        <InteractiveCard as="article" className="movement-of-day-card glass-panel" maxTilt={3} lift={5}>
          <div className="movement-of-day-head">
            <div>
              <p className="eyebrow">MOVEMENT OF THE DAY</p>
              <h2>{movementOfDay.name}</h2>
            </div>
            <span className="draft-chip">Draft · review pending</span>
          </div>
          <p className="movement-of-day-description">{movementOfDay.shortDescription}</p>
          <dl className="movement-of-day-facts">
            <div>
              <dt>Region</dt>
              <dd>{movementOfDay.region}</dd>
            </div>
            <div>
              <dt>Plane</dt>
              <dd>{movementOfDayMotion?.plane ?? movementOfDay.plane?.split(" (")[0] ?? "Not assigned"}</dd>
            </div>
            <div>
              <dt>Axis</dt>
              <dd>{movementOfDayMotion?.axis ?? "Not assigned"}</dd>
            </div>
          </dl>
          <p className="movement-of-day-muscles">
            <strong>Draft muscle mapping:</strong> {movementOfDay.muscles.join(", ")}
          </p>
          <div className="movement-of-day-footer">
            <Link className="button-primary button-compact" href={`/movements/${movementOfDay.slug}`}>
              <PlayCircle size={16} /> Study this movement
            </Link>
            <Link className="button-text" href="/anatomy">
              Explore in lab <ArrowUpRight size={15} />
            </Link>
          </div>
        </InteractiveCard>
      </section>

      <section className="dashboard-stats-row" aria-label="Learning overview">
        <article className="stat-tile">
          <div className="stat-icon">
            <Rotate3D size={18} />
          </div>
          <div>
            <span>LICENSED ANATOMY</span>
            <strong>
              {STRUCTURE_COUNTS.total} <small>structures</small>
            </strong>
            <p>
              {STRUCTURE_COUNTS.bones} bones · {STRUCTURE_COUNTS.muscles} muscles · CC BY-SA 4.0
            </p>
          </div>
        </article>
        <article className="stat-tile">
          <div className="stat-icon">
            <BookOpen size={18} />
          </div>
          <div>
            <span>DRAFT VOCABULARY</span>
            <strong>
              {String(movements.length).padStart(2, "0")} <small>terms</small>
            </strong>
            <p>Each linked to a movement-specific draft illustration</p>
          </div>
        </article>
        <article className="stat-tile">
          <div className="stat-icon">
            {snapshot ? <CalendarDays size={18} /> : <Clock3 size={18} />}
          </div>
          <div>
            <span>{snapshot ? "YOUR STUDY" : "SAVED PROGRESS"}</span>
            {snapshot ? (
              <>
                <strong>
                  {snapshot.cardsDue} <small>cards due</small>
                </strong>
                <p>
                  {snapshot.activePlans} active plan{snapshot.activePlans === 1 ? "" : "s"} ·{" "}
                  {snapshot.tasksDone}/{snapshot.tasksTotal} tasks done
                </p>
              </>
            ) : (
              <>
                <strong>
                  Sign in <small>to save</small>
                </strong>
                <p>Plans, flashcards and activity stay with your account</p>
              </>
            )}
          </div>
        </article>
        <article className="stat-tile">
          <div className="stat-icon">
            <ShieldCheck size={18} />
          </div>
          <div>
            <span>CONTENT STATUS</span>
            <strong>
              Draft <small>unreviewed</small>
            </strong>
            <p>No clinical review or measured ranges claimed</p>
          </div>
        </article>
      </section>

      <section className="anatomy-explorer-flagship glass-panel" aria-label="Interactive 3D Anatomy Explorer">
        <div className="section-heading section-heading-explore">
          <div>
            <p className="eyebrow">3D ANATOMY EXPLORER</p>
            <h2>Explore the human body in <em>3D.</em></h2>
            <p>Rotate, zoom, select structures, and study licensed anatomy layers. Educational draft model — not for diagnosis or treatment.</p>
          </div>
          <div className="explore-heading-meta">
            <span className="explore-count-pill"><Rotate3D size={14} /> {STRUCTURE_COUNTS.total} licensed structures</span>
            <Link className="button-primary button-compact" href="/anatomy">
              Open full anatomy lab <ArrowRight size={15} />
            </Link>
          </div>
        </div>
        <div className="anatomy-explorer-flagship-canvas">
          <AnatomyViewer variant="lab" initialMode="combined" initialView="threeQuarter" />
        </div>
      </section>

      <section className="section-block movement-section movement-section-primary" aria-label="Explore movement">
        <div className="section-heading section-heading-explore">
          <div>
            <p className="eyebrow">EXPLORE MOVEMENT</p>
            <h2>Discover how the body <em>moves.</em></h2>
            <p>Browse draft movement terms with 3D anatomical previews. Open any card to study the motion, plane, and muscles involved.</p>
          </div>
          <div className="explore-heading-meta">
            <span className="explore-count-pill"><BookOpen size={14} /> {movements.length} movements available</span>
            <Link className="button-primary button-compact" href="/library">
              View all {movements.length} terms <ArrowRight size={15} />
            </Link>
          </div>
        </div>
        <div className="movement-grid dashboard-movement-grid dashboard-movement-grid-wide">
          {starterMovements.map((movement, index) => (
            <MovementCard key={movement.id} movement={movement} index={index + 1} preview="lazy" />
          ))}
        </div>
        <div className="explore-footer-cta">
          <p>Showing {starterMovements.length} of {movements.length} draft movement terms across shoulder, elbow, wrist, hip, knee, ankle, spine, and more.</p>
          <Link className="section-link" href="/library">
            Browse the full movement library <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      <div className="dashboard-content-grid dashboard-content-grid-secondary">
        <InteractiveCard className="continue-card glass-panel continue-card-compact" maxTilt={2.5}>
          <div className="continue-card-compact-head">
            <div>
              <p className="eyebrow">CONTINUE LEARNING</p>
              <h2>{continueIsRecent ? "Pick up where you left off" : "Start with a guided illustration"}</h2>
            </div>
            <Link className="section-link" href="/library">All terms <ArrowRight size={14} /></Link>
          </div>
          <div className="continue-card-compact-body">
            <div className="continue-movement continue-movement-with-preview">
              <span className="continue-thumb continue-thumb-preview" aria-hidden="true">
                <MovementPreview movement={continueMovement} eager />
              </span>
              <div>
                <strong>{continueMovement.name}</strong>
                <small>
                  {continueIsRecent ? "Last opened draft term" : "Movement of the day"} · {continueMovement.region}
                </small>
              </div>
            </div>
            <div className="continue-actions">
              <Link className="button-primary button-compact" href={`/movements/${continueMovement.slug}`}>
                <PlayCircle size={16} /> {continueIsRecent ? "Continue in 3D" : "Open illustration"}
              </Link>
              <Link className="button-text" href="/anatomy">
                Open lab <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
        </InteractiveCard>

        <InteractiveCard className="progress-card glass-panel progress-card-secondary" maxTilt={2.5}>
            <div className="progress-card-head">
              <div>
                <p className="eyebrow">STUDY PROGRESS</p>
                <h2>{snapshot ? "Your learning snapshot" : "Keep your progress"}</h2>
              </div>
              {snapshot && (
                <Link className="section-link" href="/progress">
                  Details <ArrowRight size={14} />
                </Link>
              )}
            </div>
            {snapshot ? (
              <>
                {snapshot.loadError && (
                  <p className="form-message form-message-error" role="alert">
                    Some study stats could not be loaded. Refresh to try again.
                  </p>
                )}
                <div className="progress-figures">
                  <div>
                    <strong>{snapshot.cardsDue}</strong>
                    <span>cards due</span>
                  </div>
                  <div>
                    <strong>{snapshot.activePlans}</strong>
                    <span>active plans</span>
                  </div>
                  <div>
                    <strong>{snapshot.eventCount}</strong>
                    <span>learning events</span>
                  </div>
                </div>
                <div className="progress-bar" aria-hidden="true">
                  <span
                    style={{
                      width: `${snapshot.tasksTotal ? Math.round((snapshot.tasksDone / snapshot.tasksTotal) * 100) : 0}%`,
                    }}
                  />
                </div>
                <p className="progress-caption">
                  {snapshot.tasksTotal > 0
                    ? `${snapshot.tasksDone} of ${snapshot.tasksTotal} study tasks complete · ${snapshot.cardsTotal} flashcard${snapshot.cardsTotal === 1 ? "" : "s"} saved`
                    : snapshot.cardsTotal > 0
                      ? `${snapshot.cardsTotal} flashcard${snapshot.cardsTotal === 1 ? "" : "s"} saved · no study tasks yet`
                      : "No study tasks yet. Add a small, specific task in the planner to begin."}
                </p>
                <div className="progress-actions">
                  <Link className="button-secondary button-compact" href="/flashcards">
                    <Layers size={15} /> Review flashcards
                  </Link>
                  <Link className="button-secondary button-compact" href="/study">
                    <CalendarDays size={15} /> Study planner
                  </Link>
                </div>
                {snapshot.recentEvents.length > 0 && (
                  <ul className="activity-list activity-list-compact">
                    {snapshot.recentEvents.slice(0, 3).map((event, index) => {
                      const slug = eventMovementSlug(event);
                      const name =
                        typeof event.event_metadata?.movementName === "string"
                          ? event.event_metadata.movementName
                          : slug
                            ? getMovementBySlug(slug)?.name
                            : "Draft movement term";
                      return (
                        <li key={`${event.created_at}-${index}`}>
                          <span className="activity-dot" />
                          <span>
                            <strong>
                              {eventLabel(event.event_type)}: {name ?? "Draft movement"}
                            </strong>
                            <small>{formatWhen(event.created_at)} · draft content</small>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            ) : (
              <>
                <p className="progress-guest-copy">
                  Sign in to save study plans, flashcards and recent activity to your account. The anatomy lab and
                  movement library remain open to explore as a guest.
                </p>
                <Link className="button-primary" href="/login">
                  <LogIn size={15} /> Sign in to save progress
                </Link>
              </>
            )}
          </InteractiveCard>
      </div>

      <section className="lab-spotlight glass-panel">
        <div className="lab-spotlight-copy">
          <p className="eyebrow">
            <span className="eyebrow-line" /> 3D ANATOMY LAB
          </p>
          <h2>
            Move around the
            <br />
            <em>structure.</em>
          </h2>
          <p>
            The full lab adds 151 browsable structures grouped by region, six visual layers plus isolation, joint
            focus presets, anatomical planes and axes, floating labels, transparent study mode and side-by-side
            movement comparison.
          </p>
          <div className="hero-actions">
            <Link className="button-light" href="/anatomy">
              Enter the anatomy lab <ArrowRight size={16} />
            </Link>
            <Link className="button-text button-text-light" href={`/movements/${featured.slug}`}>
              See {featured.name.toLowerCase()} <ArrowUpRight size={15} />
            </Link>
          </div>
          <p className="lab-spotlight-note">
            Draft rig preview · {featuredMotion?.draftRangeLabel ?? "unreviewed motion arc"} · not clinical guidance.
          </p>
        </div>
        <div className="lab-spotlight-panel">
          <div className="lab-spotlight-rings" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <p className="lab-spotlight-kicker">INSIDE THE LAB</p>
          <ul className="lab-spotlight-list">
            <li><strong>151</strong> structures from the licensed atlas</li>
            <li><strong>7</strong> viewer modes including transparent &amp; isolate</li>
            <li><strong>7</strong> joint-focus presets with floating labels</li>
            <li><strong>8</strong> movement illustrations with comparison arcs</li>
          </ul>
          <Link className="button-primary button-compact" href="/anatomy">
            Open 3D anatomy lab <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      <div className="dashboard-disclaimer">
        <span>EDUCATIONAL PROTOTYPE</span>
        <span>Licensed anatomy: Z-Anatomy / BodyParts3D · CC BY-SA 4.0</span>
        <span>Draft content · not medical advice</span>
      </div>
    </div>
  );
}
