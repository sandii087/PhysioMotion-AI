import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BookOpen, Mic2 } from "lucide-react";
import { QuizPractice } from "@/components/quiz-practice";
import { movements } from "@/lib/movements";
import { anatomyMotions, isMotionKind } from "@/lib/anatomy-motions";

export const metadata: Metadata = {
  title: "Quizzes & viva practice | PhysioMotion AI",
  description: "Draft quiz and viva practice generated from current movement records. Educational only.",
};

export default function QuizVivaPage() {
  const motions = Object.fromEntries(
    movements.map((m) => [m.slug, isMotionKind(m.slug) ? anatomyMotions[m.slug] : undefined]),
  );

  const vivaPrompts = movements.slice(0, 6).map((m) => ({
    slug: m.slug,
    name: m.name,
    prompt: `Explain ${m.name.toLowerCase()} to a peer: define it, name the plane/axis (if known), list primary muscles from the draft mapping, and state one common precaution.`,
  }));

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link href="/" className="back-link inline-flex items-center gap-2 text-sm text-slate-600">
        <ArrowLeft size={15} /> Overview
      </Link>

      <section className="glass-panel mt-4 rounded-3xl p-6">
        <p className="eyebrow">
          <span className="eyebrow-line" /> DRAFT PRACTICE · NOT CLINICALLY VALIDATED
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">
          Quizzes &amp; viva <em>practice.</em>
        </h1>
        <p className="mt-3 max-w-3xl text-sm text-slate-700">
          Practice questions are generated from the current draft movement records in this project. They are for study
          only, not exam-certified and not a clinical assessment. Confirm answers with trusted anatomy sources.
        </p>
      </section>

      <section className="mt-8">
        <div className="mb-4 flex items-center gap-2">
          <BookOpen size={18} className="text-slate-700" />
          <h2 className="text-xl font-semibold text-slate-900">Quick quiz (draft)</h2>
        </div>
        <QuizPractice movements={movements} motions={motions} />
      </section>

      <section className="mt-10">
        <div className="mb-4 flex items-center gap-2">
          <Mic2 size={18} className="text-slate-700" />
          <h2 className="text-xl font-semibold text-slate-900">Viva prompts (draft)</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {vivaPrompts.map((item) => (
            <article key={item.slug} className="glass-panel rounded-2xl p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Draft viva prompt</p>
              <h3 className="mt-2 font-semibold text-slate-900">{item.name}</h3>
              <p className="mt-2 text-sm text-slate-700">{item.prompt}</p>
              <Link href={`/movements/${item.slug}`} className="mt-3 inline-block text-sm font-medium text-slate-900 underline">
                Review movement record
              </Link>
            </article>
          ))}
        </div>
        <p className="mt-4 text-xs text-slate-500">
          Viva prompts are generated from draft records. No automated grading or clinical competency claim is made.
        </p>
      </section>
    </div>
  );
}
