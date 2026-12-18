import type { Metadata } from "next";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CircleAlert,
  ExternalLink,
  Layers,
  MoveUpRight,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MovementViewer } from "@/components/movement-viewer";
import { getSessionUser } from "@/lib/auth";
import { getConceptMotion } from "@/lib/movement-motion";
import { getMovementBySlug, movements } from "@/lib/movements";

type PageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return movements.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const movement = getMovementBySlug(slug);
  return { title: movement ? `${movement.name} | PhysioMotion AI` : "Movement | PhysioMotion AI" };
}

export default async function MovementDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const movement = getMovementBySlug(slug);
  if (!movement) notFound();

  const user = await getSessionUser();
  const motion = getConceptMotion(movement.slug);
  const hasConceptPreview = movement.animationStatus === "conceptual-only" && Boolean(motion);
  const related = movements.filter((item) => item.slug !== movement.slug && item.region === movement.region).slice(0, 3);

  return (
    <div className="detail-page">
      <Link href="/library" className="back-link"><ArrowLeft size={15} /> Movement library</Link>
      <div className="detail-heading">
        <div>
          <div className="detail-breadcrumb">{movement.category}<span>/</span>{movement.region}</div>
          <h1>{movement.name}</h1>
          <p>{movement.shortDescription}</p>
        </div>
        <span className="draft-chip detail-status">Draft · review pending</span>
      </div>
      <div className="draft-notice">
        <span className="draft-notice-dot" />
        <p>
          <strong>Educational draft.</strong> This entry has not been source-checked or reviewed by a qualified
          anatomy professional. The preview is schematic and must not be used to guide diagnosis or treatment.
        </p>
      </div>

      <div className="detail-grid">
        <div className="detail-main-column">
          {hasConceptPreview ? (
            <MovementViewer key={movement.slug} movement={movement} trackActivity={Boolean(user)} />
          ) : (
            <section className="no-animation-card">
              <div className="no-animation-icon"><CircleAlert size={20} /></div>
              <div>
                <h2>No movement-specific 3D demo yet</h2>
                <p>
                  This term will stay without an animation until a movement-specific asset is sourced or authored and
                  reviewed. A generic model would be misleading.
                </p>
              </div>
            </section>
          )}
          {hasConceptPreview && (
            <div className="concept-caption">
              <MoveUpRight size={15} />
              <span>
                Procedural concept sketch only — not an anatomical model or a measured range of motion. Animation
                review is pending.
              </span>
            </div>
          )}

          <div className="detail-action-row">
            <Link className="control-soft" href={`/flashcards?term=${movement.slug}`}>
              <Layers size={14} /> Make a flashcard
            </Link>
            <Link className="control-soft" href={`/tutor?movement=${movement.slug}`}>
              <Sparkles size={14} /> Ask the study partner
            </Link>
            {!user && <span className="field-hint">Both tools require a free account.</span>}
          </div>

          <section className="detail-info-card">
            <div className="detail-section-title">
              <span className="detail-section-icon"><BookOpen size={17} /></span>
              <div><p className="eyebrow">THE BASICS</p><h2>Movement overview</h2></div>
            </div>
            <p className="detail-description">
              {movement.shortDescription} It is listed here as an introductory search term; a sourced academic
              explanation is pending.
            </p>
            <div className="info-fields">
              <div><span>BODY REGION</span><strong>{movement.region}</strong></div>
              <div><span>JOINT</span><strong>{movement.joint}</strong></div>
              <div><span>PLANE</span><strong>{movement.plane ?? "Not assigned"}</strong></div>
              <div><span>CONTENT STATUS</span><strong>Draft · not reviewed</strong></div>
            </div>
          </section>
          <section className="detail-info-card source-card">
            <div className="detail-section-title">
              <span className="detail-section-icon"><ExternalLink size={17} /></span>
              <div><p className="eyebrow">EVIDENCE & ATTRIBUTION</p><h2>Sources</h2></div>
            </div>
            <p>
              No source references have been attached to this draft entry yet. Do not treat it as verified educational
              guidance.
            </p>
            <span className="source-pending"><span /> Source review pending</span>
          </section>
        </div>

        <aside className="detail-side-column">
          <div className="quick-facts-card">
            <p className="eyebrow">QUICK LOOK</p>
            <div className="quick-fact">
              <span className="fact-dot fact-dot-coral" />
              <span>
                <small>Also called</small>
                <strong>{movement.synonyms.length ? movement.synonyms.join(", ") : "No synonyms reviewed"}</strong>
              </span>
            </div>
            <div className="quick-fact">
              <span className="fact-dot fact-dot-blue" />
              <span><small>Muscles involved</small><strong>Not researched yet</strong></span>
            </div>
            <div className="quick-fact">
              <span className="fact-dot fact-dot-green" />
              <span><small>Typical range</small><strong>Not specified</strong></span>
            </div>
            <div className="quick-fact">
              <span className="fact-dot fact-dot-violet" />
              <span>
                <small>Animation</small>
                <strong>{hasConceptPreview ? "Concept sketch only · unreviewed" : "Not available"}</strong>
              </span>
            </div>
          </div>
          <div className="related-card">
            <p className="eyebrow">KEEP EXPLORING</p>
            <h3>Related terms</h3>
            {related.map((item) => (
              <Link className="related-link" key={item.id} href={`/movements/${item.slug}`}>
                <span>{item.name}<small>{item.region}</small></span>
                <ArrowRight size={15} />
              </Link>
            ))}
            {movements.filter((item) => item.slug !== movement.slug && item.region === movement.region).length === 0 && (
              <p className="related-empty">More reviewed related terms will appear here as the library grows.</p>
            )}
          </div>
          <div className="detail-disclaimer">
            PhysioMotion AI is an educational project in development. It does not provide medical advice.
          </div>
        </aside>
      </div>
    </div>
  );
}
