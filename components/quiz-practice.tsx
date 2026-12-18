"use client";

import { useMemo, useState } from "react";
import { buildMovementQuiz, scoreQuiz, type QuizQuestion } from "@/lib/quiz";
import type { MovementRecord } from "@/lib/movements";
import type { AnatomyMotion } from "@/lib/anatomy-motions";

export function QuizPractice({
  movements,
  motions,
}: {
  movements: MovementRecord[];
  motions: Record<string, AnatomyMotion | undefined>;
}) {
  const [seed, setSeed] = useState(0);
  const questions = useMemo(() => buildMovementQuiz(movements, motions, 8, 42 + seed), [movements, motions, seed]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const result = useMemo(() => (submitted ? scoreQuiz(questions, answers) : null), [submitted, questions, answers]);

  function reset() {
    setAnswers({});
    setSubmitted(false);
    setSeed((s) => s + 1);
  }

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-2xl p-5">
        <p className="text-sm text-slate-700">
          Draft practice only. Questions are generated from the current draft movement records and are not clinically
          validated or exam-certified. Use them for revision, then confirm with trusted sources.
        </p>
      </div>

      {questions.map((q, index) => (
        <QuestionCard
          key={q.id}
          index={index}
          question={q}
          value={answers[q.id] ?? ""}
          submitted={submitted}
          result={result?.results.find((r) => r.id === q.id)}
          onChange={(value) => setAnswers((prev) => ({ ...prev, [q.id]: value }))}
        />
      ))}

      <div className="flex flex-wrap items-center gap-3">
        {!submitted ? (
          <button type="button" className="button-primary" onClick={() => setSubmitted(true)}>
            Check answers
          </button>
        ) : (
          <button type="button" className="button-primary" onClick={reset}>
            New draft quiz
          </button>
        )}
        {result ? (
          <p className="text-sm font-medium text-slate-800">
            Score: {result.correct} / {result.total} (draft self-check)
          </p>
        ) : null}
      </div>
    </div>
  );
}

function QuestionCard({
  index,
  question,
  value,
  submitted,
  result,
  onChange,
}: {
  index: number;
  question: QuizQuestion;
  value: string;
  submitted: boolean;
  result?: { correct: boolean; answer: string; expected: string };
  onChange: (value: string) => void;
}) {
  return (
    <section className="glass-panel rounded-2xl p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Question {index + 1} · Draft</p>
      <h2 className="mt-2 text-base font-semibold text-slate-900">{question.prompt}</h2>

      {question.kind === "multiple_choice" && question.options ? (
        <div className="mt-4 space-y-2">
          {question.options.map((option) => (
            <label key={option} className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-white/60 px-3 py-2 text-sm text-slate-800">
              <input
                type="radio"
                name={question.id}
                value={option}
                checked={value === option}
                disabled={submitted}
                onChange={(e) => onChange(e.target.value)}
                className="mt-1"
              />
              <span>{option}</span>
            </label>
          ))}
        </div>
      ) : (
        <div className="mt-4">
          <input
            type="text"
            value={value}
            disabled={submitted}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Type your answer"
            className="w-full rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-sm"
          />
        </div>
      )}

      {submitted && result ? (
        <div className={`mt-4 rounded-xl px-3 py-3 text-sm ${result.correct ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>
          <p className="font-medium">{result.correct ? "Correct (by draft key)" : "Review this one"}</p>
          {!result.correct ? <p className="mt-1">Expected: {result.expected}</p> : null}
          <p className="mt-1">{question.explanation}</p>
          <p className="mt-2 text-xs opacity-80">Source: {question.sourceLabel}</p>
        </div>
      ) : null}
    </section>
  );
}
