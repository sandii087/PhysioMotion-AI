import type { Metadata } from "next";
import { ArrowLeft, ArrowRight, CircleHelp, Construction, Layers, Sparkles } from "lucide-react";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Quizzes & viva practice | PhysioMotion AI",
  description: "Quizzes and viva practice are planned but not yet implemented.",
};

export default function QuizVivaPage() {
  return (
    <div className="coming-soon-page">
      <Link href="/" className="back-link">
        <ArrowLeft size={15} /> Overview
      </Link>
      <section className="coming-soon-card glass-panel">
        <span className="coming-soon-icon">
          <CircleHelp size={24} />
        </span>
        <p className="eyebrow">
          <span className="eyebrow-line" /> PLANNED FEATURE · NOT YET AVAILABLE
        </p>
        <h1>
          Quizzes &amp; viva <em>practice.</em>
        </h1>
        <p className="coming-soon-lede">
          This workspace is reserved for future retrieval practice and mock viva questions. It is not implemented yet,
          so there are no quizzes to take here today — nothing on this page is a placeholder that pretends to work.
        </p>

        <div className="coming-soon-grid">
          <article className="coming-soon-item">
            <Construction size={18} />
            <div>
              <h2>What is planned</h2>
              <p>
                Short recall checks and oral-style viva prompts tied to the draft movement library, with answers clearly
                marked as unreviewed until a qualified educator checks them.
              </p>
            </div>
          </article>
          <article className="coming-soon-item">
            <Sparkles size={18} />
            <div>
              <h2>Available now instead</h2>
              <p>
                The AI study partner can already quiz you conversationally using the draft terms, and flashcards let
                you write and review your own prompts.
              </p>
            </div>
          </article>
          <article className="coming-soon-item">
            <Layers size={18} />
            <div>
              <h2>Not a clinical assessment</h2>
              <p>
                When built, these tools will be for study only and will not measure clinical competence or replace
                supervised practice.
              </p>
            </div>
          </article>
        </div>

        <div className="coming-soon-actions">
          <Link className="button-primary" href="/tutor">
            <Sparkles size={16} /> Try the AI study partner
          </Link>
          <Link className="button-secondary" href="/flashcards">
            <Layers size={16} /> Open flashcards <ArrowRight size={15} />
          </Link>
        </div>
      </section>
    </div>
  );
}
