"use client";

import { Check, Eye, Layers, LoaderCircle, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  createFlashcardAction,
  deleteFlashcardAction,
  reviewFlashcardAction,
  type FlashcardActionState,
} from "@/app/flashcards/actions";
import { isCardDue, sortFlashcardsByReview, type FlashcardRecord } from "@/lib/flashcards";

const initialState: FlashcardActionState = { status: "idle" };

function formatReviewTime(value: string | null) {
  if (!value) return "New card";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "New card";
  return `Next review ${new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date)}`;
}

function ReviewSubmitButton({ label, hint, tone }: { label: string; hint: string; tone: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={`quality-button quality-${tone}`} type="submit" disabled={pending}>
      <strong>{label}</strong>
      <small>{hint}</small>
      {pending && <LoaderCircle size={12} className="spin" />}
    </button>
  );
}

function StudyCard({ card }: { card: FlashcardRecord }) {
  const [revealed, setRevealed] = useState(false);

  return (
    <div className="study-card">
      <div className="study-card-topline">
        <span><Layers size={14} /> Due review</span>
        <span>{formatReviewTime(card.next_review_at)}</span>
      </div>
      <div className="study-card-body">
        <p className="study-card-label">QUESTION</p>
        <h3>{card.question}</h3>
        {!revealed ? (
          <button className="button-primary" type="button" onClick={() => setRevealed(true)}>
            <Eye size={15} /> Show answer
          </button>
        ) : (
          <div className="study-card-answer">
            <p className="study-card-label">ANSWER</p>
            <p className="study-answer-text">{card.answer}</p>
            <p className="study-quality-prompt">How well did you recall it?</p>
            <div className="quality-grid">
              <form action={reviewFlashcardAction}>
                <input type="hidden" name="flashcardId" value={card.id} />
                <input type="hidden" name="quality" value="1" />
                <ReviewSubmitButton label="Again" hint="~10 min" tone="again" />
              </form>
              <form action={reviewFlashcardAction}>
                <input type="hidden" name="flashcardId" value={card.id} />
                <input type="hidden" name="quality" value="3" />
                <ReviewSubmitButton label="Hard" hint="1 day" tone="hard" />
              </form>
              <form action={reviewFlashcardAction}>
                <input type="hidden" name="flashcardId" value={card.id} />
                <input type="hidden" name="quality" value="4" />
                <ReviewSubmitButton label="Good" hint="3 days" tone="good" />
              </form>
              <form action={reviewFlashcardAction}>
                <input type="hidden" name="flashcardId" value={card.id} />
                <input type="hidden" name="quality" value="5" />
                <ReviewSubmitButton label="Easy" hint="7 days" tone="easy" />
              </form>
            </div>
            <button className="text-button study-hide-answer" type="button" onClick={() => setRevealed(false)}>
              <RotateCcw size={13} /> Hide answer
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function FlashcardStudio({
  cards,
  prefill,
  loadFailed = false,
}: {
  cards: FlashcardRecord[];
  prefill?: { question: string; answer: string } | null;
  loadFailed?: boolean;
}) {
  const [state, formAction, pending] = useActionState(createFlashcardAction, initialState);
  const dueCards = sortFlashcardsByReview(cards.filter((card) => isCardDue(card.next_review_at)));
  const currentCard = dueCards[0];
  const reviewedCount = cards.filter((card) => card.last_quality !== null).length;

  return (
    <div className="flashcards-page">
      <section className="page-heading-row">
        <div>
          <p className="eyebrow"><span className="eyebrow-line" /> ACTIVE RECALL</p>
          <h1>Flash<em>cards</em></h1>
          <p>Write your own prompts, reveal the answer, and rate recall. Cards are private to your account.</p>
        </div>
        <div className="stat-pills" aria-label="Flashcard summary">
          <span><strong>{cards.length}</strong> cards</span>
          <span><strong>{dueCards.length}</strong> due</span>
          <span><strong>{reviewedCount}</strong> reviewed</span>
        </div>
      </section>

      {loadFailed && (
        <p className="form-message form-message-error" role="alert">Your flashcards could not be loaded right now. Refresh to try again.</p>
      )}

      <div className="flashcard-grid">
        <div className="flashcard-study-column">
          {currentCard ? (
            <StudyCard key={currentCard.id} card={currentCard} />
          ) : (
            <section className="empty-state-card flashcard-empty">
              <div className="empty-state-icon"><Check size={21} /></div>
              <h2>{cards.length > 0 ? "Nothing due right now" : "Your deck is empty"}</h2>
              <p>
                {cards.length > 0
                  ? "You have reviewed every card in this session. Come back when the next review is due, or add another card."
                  : "Create a flashcard on the right, or open a movement term and choose “Make a flashcard”."}
              </p>
            </section>
          )}

          <section className="flashcard-deck-panel">
            <div className="panel-title-row">
              <div>
                <h2>Your deck</h2>
                <p>New cards are due immediately. Reviews use simple practice intervals, not a validated clinical algorithm.</p>
              </div>
            </div>
            {cards.length === 0 ? (
              <p className="plan-empty">No cards yet.</p>
            ) : (
              <div className="flashcard-list">
                {cards.map((card) => {
                  const due = isCardDue(card.next_review_at);
                  return (
                    <details className="flashcard-item" key={card.id}>
                      <summary>
                        <span className="flashcard-item-question">{card.question}</span>
                        <span className={`status-pill ${due ? "status-active" : "status-completed"}`}>{due ? "Due" : "Scheduled"}</span>
                      </summary>
                      <div className="flashcard-item-body">
                        <p>{card.answer}</p>
                        <div className="flashcard-item-meta">
                          <span>{formatReviewTime(card.next_review_at)}{card.last_quality !== null ? ` · last rating ${card.last_quality}/5` : ""}</span>
                          <form action={deleteFlashcardAction}>
                            <input type="hidden" name="flashcardId" value={card.id} />
                            <button className="icon-danger" type="submit" aria-label={`Delete flashcard: ${card.question}`} title="Delete card"><Trash2 size={14} /></button>
                          </form>
                        </div>
                      </div>
                    </details>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <aside className="flashcard-create-column">
          <section className="create-panel flashcard-create-panel">
            <h2>New flashcard</h2>
            <p>Keep questions focused on one idea. {prefill ? "A draft-library suggestion is filled in — edit it before saving." : "Both fields are required."}</p>
            <form key={prefill?.question ?? "blank"} className="stack-form" action={formAction}>
              <label className="field">
                <span>Question</span>
                <textarea name="question" required maxLength={2000} rows={3} defaultValue={prefill?.question ?? ""} placeholder="e.g. What does shoulder abduction describe?" />
              </label>
              <label className="field">
                <span>Answer</span>
                <textarea name="answer" required maxLength={5000} rows={5} defaultValue={prefill?.answer ?? ""} placeholder="Write the answer in your own words, with a source note if you have one." />
              </label>
              {state.message && (
                <p className={`form-message form-message-${state.status === "success" ? "success" : "error"}`} role={state.status === "error" ? "alert" : "status"}>
                  {state.message}
                </p>
              )}
              <button className="button-primary" type="submit" disabled={pending}>
                {pending ? <LoaderCircle size={15} className="spin" /> : <Plus size={15} />} Save flashcard
              </button>
            </form>
            <p className="field-hint">Content is stored as your own study note. Draft movement terms have not been source-reviewed.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
