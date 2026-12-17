import { ArrowDownRight, ArrowRight, ArrowUpRight, BookOpen, Check, Clock3, Sparkles } from "lucide-react";
import Link from "next/link";
import { MovementCard } from "@/components/movement-card";
import { MovementViewer } from "@/components/movement-viewer";
import { movements } from "@/lib/movements";

export default function DashboardPage() {
  const featured = movements[0];
  const recent = movements.slice(1, 4);

  return (
    <div className="dashboard-page">
      <section className="welcome-row">
        <div><p className="eyebrow"><span className="eyebrow-line" /> YOUR LEARNING STUDIO</p><h1>Good morning, <span>learner.</span></h1><p className="welcome-subtitle">Build a clearer picture of movement, one concept at a time.</p></div>
        <div className="today-pill"><span className="today-dot" /> Your learning space is ready</div>
      </section>

      <section className="hero-panel">
        <div className="hero-copy">
          <div className="hero-chip"><Sparkles size={14} /> MOVEMENT, MADE VISIBLE</div>
          <h2>Understand the<br /><em>why</em> behind every move.</h2>
          <p>Explore foundational movement terms and see a conceptual joint demonstration. Reviewed anatomy and live AI are still in development.</p>
          <div className="hero-actions"><Link className="button-primary" href="/library">Explore the library <ArrowRight size={16} /></Link><Link className="button-text" href={`/movements/${featured.slug}`}>See the 3D preview <ArrowUpRight size={15} /></Link></div>
          <div className="hero-proof"><span><Check size={14} /> Source-aware content workflow</span><span><Check size={14} /> Interactive learning prototype</span></div>
        </div>
        <div className="hero-visual" aria-hidden="true"><div className="hero-orbit hero-orbit-one" /><div className="hero-orbit hero-orbit-two" /><div className="hero-visual-glow" /><div className="hero-joint hero-joint-top" /><div className="hero-joint hero-joint-bottom" /><div className="hero-limb hero-limb-main" /><div className="hero-limb hero-limb-branch" /><span className="hero-coordinate">01 — 03</span><span className="hero-coordinate hero-coordinate-bottom">KINEMATIC STUDY / 001</span><div className="hero-label-card"><span className="hero-label-dot" /><span><strong>Shoulder abduction</strong><small>Interactive concept preview</small></span><ArrowUpRight size={16} /></div></div>
      </section>

      <div className="metric-row" aria-label="Learning overview">
        <article className="metric-card"><div className="metric-icon metric-icon-green"><BookOpen size={18} /></div><div className="metric-content"><span>STARTER VOCABULARY</span><strong>08 <small>draft terms</small></strong><p>Source review pending</p></div><div className="metric-decoration" aria-hidden="true" /></article>
        <article className="metric-card"><div className="metric-icon metric-icon-peach"><Clock3 size={18} /></div><div className="metric-content"><span>YOUR STUDY TIME</span><strong>— <small>not tracked</small></strong><p>Learning history not connected</p></div><div className="metric-decoration metric-decoration-clock" aria-hidden="true" /></article>
        <article className="metric-card metric-card-highlight"><div className="metric-icon metric-icon-purple"><Sparkles size={18} /></div><div className="metric-content"><span>AI STUDY PARTNER</span><strong className="metric-pending">In setup</strong><p>Runtime provider not configured</p></div><div className="metric-decoration metric-decoration-star" aria-hidden="true" /></article>
      </div>

      <div className="content-grid dashboard-content-grid">
        <section className="section-block movement-section">
          <div className="section-heading"><div><p className="eyebrow">A PLACE TO BEGIN</p><h2>Explore movement</h2><p>Start with a foundational term. These local sample records are drafts, not reviewed content.</p></div><Link className="section-link" href="/library">View all terms <ArrowRight size={15} /></Link></div>
          <div className="movement-grid dashboard-movement-grid">{recent.map((movement, index) => <MovementCard key={movement.id} movement={movement} index={index} />)}</div>
        </section>

        <aside className="study-aside">
          <div className="aside-heading"><div><span className="aside-kicker">YOUR NEXT STEP</span><h3>Try a visual</h3></div><span className="aside-number">01</span></div>
          <div className="aside-preview"><div className="mini-anatomy"><span className="mini-spine" /><span className="mini-joint" /><span className="mini-arm" /></div><span className="aside-preview-label">CONCEPT ONLY</span></div>
          <p className="aside-title">Shoulder abduction</p><p className="aside-description">Move from a name to a spatial idea with an orbitable joint sketch.</p>
          <Link className="aside-button" href={`/movements/${featured.slug}`}>Open concept preview <ArrowUpRight size={16} /></Link>
          <div className="aside-footnote"><span><ArrowDownRight size={14} /></span> No measurement or clinical validation claimed.</div>
        </aside>
      </div>

      <section className="lab-spotlight">
        <div className="lab-spotlight-copy"><p className="eyebrow"><span className="eyebrow-line" /> INTERACTIVE LAB · PROTOTYPE</p><h2>Move around the<br /><em>idea.</em></h2><p>Orbit, zoom, switch the camera view, and scrub a conceptual shoulder illustration. Real rigged anatomy and movement-specific reviewed clips are not available yet.</p><Link className="button-light" href={`/movements/${featured.slug}`}>Open the movement lab <ArrowRight size={16} /></Link></div>
        <div className="lab-spotlight-viewer"><MovementViewer /></div>
      </section>

      <section className="empty-progress"><div className="empty-progress-icon"><Clock3 size={18} /></div><div><strong>Your learning history will live here</strong><p>There’s no activity to show yet. Your practice data is not connected or being collected in this preview.</p></div><span className="empty-progress-tag">NO ACTIVITY YET</span></section>
      <div className="dashboard-disclaimer"><span>EDUCATIONAL PREVIEW</span><span>Not a diagnostic or treatment tool</span></div>
    </div>
  );
}
