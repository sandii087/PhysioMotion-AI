import type { Metadata } from "next";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ExternalLink,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { InteractiveCard } from "@/components/interactive-card";
import { MovementViewer } from "@/components/movement-viewer";
import { ANATOMY_SOURCE } from "@/lib/anatomy";
import { getAnatomyMotion, isMotionKind } from "@/lib/anatomy-motions";
import { getSessionUser } from "@/lib/auth";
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

const FACT_DOT_CLASSES = ["fact-dot-coral", "fact-dot-blue", "fact-dot-green", "fact-dot-violet"];

export default async function MovementDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const movement = getMovementBySlug(slug);
  if (!movement) notFound();

  const user = await getSessionUser();
  const motion = isMotionKind(movement.slug) ? getAnatomyMotion(movement.slug) : undefined;
  const hasAnatomicalIllustration = movement.animationStatus === "anatomical-draft" && Boolean(motion);
  const sameRegion = movements.filter((item) => item.slug !== movement.slug && item.region === movement.region);
  const related = [
    ...sameRegion,
    ...movements.filter((item) => item.slug !== movement.slug && item.region !== movement.region),
  ].slice(0, 3);
  const highlightedNames = (motion?.highlightStructureIds ?? [])
    .map((id) => id.replace(/^muscle_/, "").replace(/_(right|left)$/, "").replace(/-/g, " "))
    .slice(0, 6);

  return (
    <div className="detail-page">
      <Link href="/library" className="back-link">
        <ArrowLeft size={15} /> Movement library
      </Link>
      <div className="detail-heading">
        <div>
          <div className="detail-breadcrumb">
            {movement.category}
            <span>/</span>
            {movement.region}
          </div>
          <h1>{movement.name}</h1>
          <p>{movement.shortDescription}</p>
        </div>
        <span className="draft-chip detail-status">Draft · review pending</span>
      </div>
      <div className="draft-notice">
        <span className="draft-notice-dot" />
        <p>
          <strong>Educational draft.</strong> This entry has not been source-checked or reviewed by a qualified anatomy
          professional. The 3D illustration uses licensed Z-Anatomy / BodyParts3D geometry (CC BY-SA 4.0) with a
          simplified draft motion rig — it is not a measured range of motion and must not guide diagnosis or treatment.
        </p>
      </div>

      <div className="detail-grid">
        <div className="detail-main-column">
          {hasAnatomicalIllustration ? (
            <MovementViewer key={movement.slug} movement={movement} trackActivity={Boolean(user)} />
          ) : (
            <section className="no-animation-card glass-panel">
              <ShieldCheck size={22} />
              <div>
                <h2>Illustration not available</h2>
                <p>
                  This term stays without an animation until a movement-specific illustration is authored and reviewed.
                  A generic motion would be misleading.
                </p>
              </div>
            </section>
          )}
          {hasAnatomicalIllustration && motion && (
            <div className="anatomy-draft-caption">
              <ShieldCheck size={16} aria-hidden="true" />
              <span>
                <strong>Anatomical draft:</strong> {motion.movementNote} Geometry: Z-Anatomy / BodyParts3D, CC BY-SA
                4.0. Clinical and kinesiology review is pending.
              </span>
            </div>
          )}

          <div className="detail-action-row">
            <Link className="control-soft" href={`/flashcards?term=${movement.slug}`}>
              <Layers size={15} /> Make a flashcard
            </Link>
            <Link className="control-soft" href={`/tutor?movement=${movement.slug}`}>
              <Sparkles size={15} /> Ask the study partner
            </Link>
            {!user && <span className="field-hint">Both practice tools require a free account.</span>}
          </div>

          <InteractiveCard as="section" className="detail-info-card glass-panel" maxTilt={2.5}>
            <div className="detail-section-title">
              <span className="detail-section-icon">
                <BookOpen size={18} />
              </span>
              <div>
                <p className="eyebrow">THE BASICS</p>
                <h2>Movement overview</h2>
              </div>
            </div>
            <p className="detail-description">
              {movement.shortDescription} {motion?.description} This entry is an introductory draft term; a sourced
              academic explanation and qualified review are still pending.
            </p>
            <div className="info-fields">
              <div>
                <span>BODY REGION</span>
                <strong>{movement.region}</strong>
              </div>
              <div>
                <span>JOINT</span>
                <strong>{motion?.jointLabel ?? movement.joint}</strong>
              </div>
              <div>
                <span>PLANE</span>
                <strong>{motion?.plane ?? movement.plane ?? "Not assigned"}</strong>
              </div>
              <div>
                <span>AXIS</span>
                <strong>{motion?.axis ?? "Not assigned"}</strong>
              </div>
              <div>
                <span>CONTENT STATUS</span>
                <strong>Draft · not reviewed</strong>
              </div>
              <div>
                <span>ILLUSTRATION</span>
                <strong>Anatomical draft · unreviewed rig</strong>
              </div>
            </div>
          </InteractiveCard>

          <section className="detail-info-card glass-panel source-card">
            <div className="detail-section-title">
              <span className="detail-section-icon">
                <ExternalLink size={18} />
              </span>
              <div>
                <p className="eyebrow">EVIDENCE & ATTRIBUTION</p>
                <h2>Sources & licenses</h2>
              </div>
            </div>
            <ul className="source-list">
              {movement.sources.map((source) => (
                <li key={source}>{source}</li>
              ))}
              <li>
                Anatomy geometry: {ANATOMY_SOURCE.name}. {ANATOMY_SOURCE.attribution} Derivative asset licensed{" "}
                {ANATOMY_SOURCE.license}. Source archive:{" "}
                <a href={ANATOMY_SOURCE.zenodo} target="_blank" rel="noreferrer noopener">
                  Zenodo record 4953712 <ExternalLink size={12} />
                </a>
                .
              </li>
              <li>
                Kinesiology and muscle-role notes are unreviewed draft text, not cited clinical guidance. Verify in a
                trusted anatomy or physiotherapy text before relying on them.
              </li>
            </ul>
            <div className="source-links">
              <Link className="text-button" href="/licenses/anatomy-license.txt">
                Read asset license & attribution <ArrowUpRight size={14} />
              </Link>
              <Link className="text-button" href="/anatomy">
                Open 3D anatomy lab <ArrowRight size={14} />
              </Link>
            </div>
            <span className="source-pending">
              <span /> Clinical review pending
            </span>
          </section>
        </div>

        <aside className="detail-side-column">
          <InteractiveCard className="quick-facts-card glass-panel" maxTilt={3}>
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
              <span>
                <small>Draft muscle mapping</small>
                <strong>{movement.muscles.length ? movement.muscles.join(", ") : "Not mapped yet"}</strong>
              </span>
            </div>
            <div className="quick-fact">
              <span className="fact-dot fact-dot-green" />
              <span>
                <small>Typical range</small>
                <strong>Not claimed · {motion?.draftRangeLabel.replace("Draft visual ", "draft visual ") ?? "Not specified"}</strong>
              </span>
            </div>
            <div className="quick-fact">
              <span className={`fact-dot ${FACT_DOT_CLASSES[3]}`} />
              <span>
                <small>Animation</small>
                <strong>{hasAnatomicalIllustration ? "Anatomical draft · unreviewed" : "Not available"}</strong>
              </span>
            </div>
            {highlightedNames.length > 0 && (
              <p className="quick-facts-note">
                Highlighted in viewer: {highlightedNames.join(", ")}. Draft mapping — verify muscle roles in a trusted
                source.
              </p>
            )}
          </InteractiveCard>

          {motion?.compare && (
            <InteractiveCard className="compare-card glass-panel" maxTilt={3}>
              <p className="eyebrow">IN THE VIEWER</p>
              <h3>Compare with {motion.compare.opposingName}</h3>
              <p>{motion.compare.description}</p>
              <span className="draft-chip">Draft comparison · not clinically reviewed</span>
            </InteractiveCard>
          )}

          <div className="related-card glass-panel">
            <p className="eyebrow">KEEP EXPLORING</p>
            <h3>Related draft terms</h3>
            {related.map((item) => (
              <Link className="related-link" key={item.id} href={`/movements/${item.slug}`}>
                <span>
                  {item.name}
                  <small>{item.region} · draft</small>
                </span>
                <ArrowRight size={15} />
              </Link>
            ))}
          </div>
          <div className="detail-disclaimer">
            PhysioMotion AI is an educational project in development. It does not provide medical advice.
          </div>
        </aside>
      </div>
    </div>
  );
}
