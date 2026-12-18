import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  Clock3,
  Layers,
  LogIn,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { MovementCard } from "@/components/movement-card";
import { MovementViewer } from "@/components/movement-viewer";
import { getSessionUser, type SessionUser } from "@/lib/auth";
import { isCardDue } from "@/lib/flashcards";
import { movements } from "@/lib/movements";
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
  if (eventType === "animation_play") return "Played a concept preview";
  if (eventType === "comparison") return "Compared movement";
  return "Viewed a draft term";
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
      .limit(4),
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
  const featured = movements[0];
  const recent = movements.slice(1, 4);
  const greetingName = user ? user.displayName || user.email?.split("@")[0] || "learner" : "learner";

  return (
    <div className="dashboard-page">
      <section className="welcome-row">
        <div>
          <p className="eyebrow"><span className="eyebrow-line" /> YOUR LEARNING STUDIO</p>
          <h1>Good morning, <span>{greetingName}.</span></h1>
          <p className="welcome-subtitle">
            Build a clearer picture of movement, one concept at a time.
          </p>
        </div>
        <div className="today-pill">
          <span className="today-dot" />
          {user ? "Signed in · progress saves to your account" : "Guest preview · sign in to save progress"}
        </div>
      </section>

      <section className="hero-panel">
        <div className="hero-copy">
          <div className="hero-chip"><Sparkles size={14} /> MOVEMENT, MADE VISIBLE</div>
          <h2>Understand the<br /><em>why</em> behind every move.</h2>
          <p>
            Explore eight draft movement terms with movement-specific schematic previews. Signed-in learners can
            plan study sessions, practise flashcards, and ask the live AI study partner for explanations or quizzes.
            Source verification and clinical review are still pending.
          </p>
          <div className="hero-actions">
            <Link className="button-primary" href="/library">Explore the library <ArrowRight size={16} /></Link>
            <Link className="button-text" href={`/movements/${featured.slug}`}>
              See the concept preview <ArrowUpRight size={15} />
            </Link>
          </div>
          <div className="hero-proof">
            <span><Check size={14} /> Draft, source-aware content workflow</span>
            <span><Check size={14} /> Interactive learning prototype</span>
          </div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="hero-orbit hero-orbit-one" />
          <div className="hero-orbit hero-orbit-two" />
          <div className="hero-visual-glow" />
          <div className="hero-joint hero-joint-top" />
          <div className="hero-joint hero-joint-bottom" />
          <div className="hero-limb hero-limb-main" />
          <div className="hero-limb hero-limb-branch" />
          <span className="hero-coordinate">01 — 08</span>
          <span className="hero-coordinate hero-coordinate-bottom">KINEMATIC STUDY / 001</span>
          <div className="hero-label-card">
            <span className="hero-label-dot" />
            <span><strong>{featured.name}</strong><small>Schematic concept preview</small></span>
            <ArrowUpRight size={16} />
          </div>
        </div>
      </section>

      <div className="metric-row" aria-label="Learning overview">
        <article className="metric-card">
          <div className="metric-icon metric-icon-green"><BookOpen size={18} /></div>
          <div className="metric-content">
            <span>STARTER VOCABULARY</span>
            <strong>08 <small>draft terms</small></strong>
            <p>Source review pending</p>
          </div>
          <div className="metric-decoration" aria-hidden="true" />
        </article>
        <article className="metric-card">
          <div className="metric-icon metric-icon-peach">
            {snapshot ? <Layers size={18} /> : <Clock3 size={18} />}
          </div>
          <div className="metric-content">
            <span>{snapshot ? "YOUR STUDY" : "SAVED PROGRESS"}</span>
            {snapshot ? (
              <>
                <strong>{snapshot.activePlans} <small>plans · {snapshot.cardsDue} due</small></strong>
                <p>{snapshot.cardsTotal} flashcards · {snapshot.tasksTotal - snapshot.tasksDone} tasks open</p>
              </>
            ) : (
              <>
                <strong>Sign in <small>to save</small></strong>
                <p>Plans, flashcards, and activity stay with your account</p>
              </>
            )}
          </div>
          <div className="metric-decoration metric-decoration-clock" aria-hidden="true" />
        </article>
        <article className="metric-card metric-card-highlight">
          <div className="metric-icon metric-icon-purple"><Sparkles size={18} /></div>
          <div className="metric-content">
            <span>AI STUDY PARTNER</span>
            {user ? (
              <>
                <strong>Live <small>Gemini + Rival</small></strong>
                <p>Server-side keys · per-user rate limited</p>
              </>
            ) : (
              <>
                <strong>Sign in <small>to chat</small></strong>
                <p>Gemini streaming or CortexOne Rival A2A</p>
              </>
            )}
          </div>
          <div className="metric-decoration metric-decoration-star" aria-hidden="true" />
        </article>
      </div>

      <div className="content-grid dashboard-content-grid">
        <section className="section-block movement-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">A PLACE TO BEGIN</p>
              <h2>Explore movement</h2>
              <p>Start with a foundational term. These local sample records are drafts, not reviewed content.</p>
            </div>
            <Link className="section-link" href="/library">View all terms <ArrowRight size={15} /></Link>
          </div>
          <div className="movement-grid dashboard-movement-grid">
            {recent.map((movement, index) => (
              <MovementCard key={movement.id} movement={movement} index={index} />
            ))}
          </div>
        </section>

        <aside className="study-aside">
          <div className="aside-heading">
            <div><span className="aside-kicker">YOUR NEXT STEP</span><h3>Try a visual</h3></div>
            <span className="aside-number">01</span>
          </div>
          <div className="aside-preview">
            <div className="mini-anatomy">
              <span className="mini-spine" /><span className="mini-joint" /><span className="mini-arm" />
            </div>
            <span className="aside-preview-label">CONCEPT ONLY</span>
          </div>
          <p className="aside-title">{featured.name}</p>
          <p className="aside-description">Move from a name to a spatial idea with an orbitable joint sketch.</p>
          <Link className="aside-button" href={`/movements/${featured.slug}`}>
            Open concept preview <ArrowUpRight size={16} />
          </Link>
          <div className="aside-footnote">
            <span><ArrowDownRight size={14} /></span> No measurement or clinical validation claimed.
          </div>
        </aside>
      </div>

      <section className="lab-spotlight">
        <div className="lab-spotlight-copy">
          <p className="eyebrow"><span className="eyebrow-line" /> INTERACTIVE LAB · PROTOTYPE</p>
          <h2>Move around the<br /><em>idea.</em></h2>
          <p>
            Orbit, zoom, switch camera views, and scrub a movement-specific schematic for each of the eight draft
            terms. Real rigged anatomy and reviewed clips are not available yet.
          </p>
          <Link className="button-light" href={`/movements/${featured.slug}`}>
            Open the movement lab <ArrowRight size={16} />
          </Link>
        </div>
        <div className="lab-spotlight-viewer">
          <MovementViewer key={featured.slug} movement={featured} />
        </div>
      </section>

      {user && snapshot ? (
        <section className="progress-panel" aria-label="Recent learning activity">
          <div className="progress-panel-head">
            <div>
              <p className="eyebrow">YOUR LEARNING TRAIL</p>
              <h2>Recent activity</h2>
              <p>{snapshot.eventCount} learning event{snapshot.eventCount === 1 ? "" : "s"} recorded on your account.</p>
            </div>
            <Link className="section-link" href="/account">Account details <ArrowRight size={15} /></Link>
          </div>
          {snapshot.loadError && (
            <p className="form-message form-message-error" role="alert">
              Some dashboard stats could not be loaded. Refresh to try again.
            </p>
          )}
          {snapshot.recentEvents.length > 0 ? (
            <ul className="activity-list">
              {snapshot.recentEvents.map((event, index) => {
                const name =
                  typeof event.event_metadata?.movementName === "string"
                    ? event.event_metadata.movementName
                    : "Draft movement term";
                return (
                  <li key={`${event.created_at}-${index}`}>
                    <span className="activity-dot" />
                    <span>
                      <strong>{eventLabel(event.event_type)}: {name}</strong>
                      <small>{formatWhen(event.created_at)} · draft content</small>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="plan-empty">
              No activity yet. Open a movement term from the library to record your first view.
            </p>
          )}
        </section>
      ) : (
        <section className="empty-progress">
          <div className="empty-progress-icon"><Clock3 size={18} /></div>
          <div>
            <strong>Sign in to keep your learning history</strong>
            <p>Study plans, flashcards, and activity are saved only when you are signed in.</p>
          </div>
          <Link className="button-primary" href="/login"><LogIn size={14} /> Sign in</Link>
        </section>
      )}
      <div className="dashboard-disclaimer">
        <span>EDUCATIONAL PROTOTYPE</span>
        <span>Not a diagnostic or treatment tool</span>
      </div>
    </div>
  );
}
