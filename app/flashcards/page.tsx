import type { Metadata } from "next";
import { FlashcardStudio } from "@/components/flashcard-studio";
import { requireUser } from "@/lib/auth";
import type { FlashcardRecord } from "@/lib/flashcards";
import { getMovementBySlug } from "@/lib/movements";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Flashcards | PhysioMotion AI" };

type PageProps = {
  searchParams: Promise<{ term?: string }>;
};

type RawReview = {
  reviewed_at: string;
  quality: number;
  next_review_at: string | null;
};

type RawFlashcard = {
  id: string;
  question: string;
  answer: string;
  source_kind: string;
  created_at: string;
  flashcard_reviews: RawReview[] | null;
};

function toRecord(card: RawFlashcard): FlashcardRecord {
  const reviews = [...(card.flashcard_reviews ?? [])].sort(
    (left, right) => new Date(right.reviewed_at).getTime() - new Date(left.reviewed_at).getTime(),
  );
  const latest = reviews[0];

  return {
    id: card.id,
    question: card.question,
    answer: card.answer,
    source_kind: card.source_kind === "generated" || card.source_kind === "movement" ? card.source_kind : "user",
    created_at: card.created_at,
    last_reviewed_at: latest?.reviewed_at ?? null,
    last_quality: typeof latest?.quality === "number" ? latest.quality : null,
    next_review_at: latest?.next_review_at ?? null,
  };
}

export default async function FlashcardsPage({ searchParams }: PageProps) {
  const user = await requireUser("/flashcards");
  const params = await searchParams;
  const movement = params.term ? getMovementBySlug(params.term) : undefined;
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("flashcards")
    .select("id,question,answer,source_kind,created_at,flashcard_reviews(reviewed_at,quality,next_review_at)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(200);

  const cards = ((data as RawFlashcard[] | null) ?? []).map(toRecord);

  const prefill = movement
    ? {
        question: `What does ${movement.name} describe?`,
        answer: `Draft library note (unreviewed): ${movement.shortDescription}`,
      }
    : null;

  return <FlashcardStudio cards={cards} prefill={prefill} loadFailed={Boolean(error)} />;
}
