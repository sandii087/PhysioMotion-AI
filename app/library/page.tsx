import { ArrowLeft, ArrowRight, BookOpenCheck, Rotate3D } from "lucide-react";
import Link from "next/link";
import { InteractiveCard } from "@/components/interactive-card";
import { MovementSearch } from "@/components/movement-search";
import { STRUCTURE_COUNTS } from "@/lib/anatomy";
import { movements } from "@/lib/movements";

export const metadata = { title: "Movement library | PhysioMotion AI" };

export default function LibraryPage() {
  return (
    <div className="library-page">
      <Link href="/" className="back-link">
        <ArrowLeft size={15} /> Learning studio
      </Link>
      <section className="page-hero library-hero">
        <div className="page-hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-line" /> MOVEMENT LIBRARY
          </p>
          <h1>
            Start with the <em>language</em>
            <br />
            of movement.
          </h1>
          <p className="library-lede">
            Browse {movements.length} draft movement records. Every record includes a licensed 3D anatomical preview. {movements.filter((m) => m.animationStatus === "anatomical-draft").length} include a draft rigid-segment motion on the Z-Anatomy rig; the rest show a static anatomical preview (no motion yet).
            Search by technical name, region, joint or everyday phrase.
          </p>
          <div className="hero-actions">
            <Link className="button-secondary button-compact" href="/anatomy">
              <Rotate3D size={16} /> Explore the 3D anatomy lab
            </Link>
            <Link className="button-text" href="/tutor">
              Ask the AI study partner <ArrowRight size={15} />
            </Link>
          </div>
        </div>
        <InteractiveCard className="library-count-card glass-panel" maxTilt={5}>
          <div className="library-count-icon">
            <BookOpenCheck size={20} />
          </div>
          <strong>{String(movements.length).padStart(2, "0")}</strong>
          <span>draft movement terms</span>
          <dl className="library-count-facts">
            <div>
              <dt>Anatomy model</dt>
              <dd>{STRUCTURE_COUNTS.total} licensed structures</dd>
            </div>
            <div>
              <dt>Clinical review</dt>
              <dd>Pending for every term</dd>
            </div>
            <div>
              <dt>3D animations</dt>
              <dd>{movements.filter((m) => m.animationStatus === "anatomical-draft").length} draft / {movements.length} records</dd>
            </div>
          </dl>
        </InteractiveCard>
      </section>
      <div className="draft-notice">
        <span className="draft-notice-dot" />
        <p>
          <strong>Educational draft.</strong> Entries are unreviewed vocabulary for study. Anatomy geometry is sourced
          from Z-Anatomy / BodyParts3D (CC BY-SA 4.0). Every card shows a licensed 3D anatomical preview. Records marked “Draft 3D motion” have a draft rigid-segment animation; “Static 3D preview” means no motion is available yet. Motion arcs and muscle-role mappings are not measured ranges or clinical guidance.
        </p>
      </div>
      <MovementSearch />
    </div>
  );
}
