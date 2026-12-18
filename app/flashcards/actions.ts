"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import { computeNextReviewAt } from "@/lib/flashcards";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type FlashcardActionState = {
  status: "idle" | "error" | "success";
  message?: string;
};

function readString(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function createFlashcardAction(
  _previousState: FlashcardActionState,
  formData: FormData,
): Promise<FlashcardActionState> {
  const user = await getSessionUser();
  if (!user) return { status: "error", message: "Sign in to create flashcards." };

  const question = readString(formData, "question");
  const answer = readString(formData, "answer");

  if (question.length < 1 || question.length > 2000) {
    return { status: "error", message: "The question must be between 1 and 2,000 characters." };
  }
  if (answer.length < 1 || answer.length > 5000) {
    return { status: "error", message: "The answer must be between 1 and 5,000 characters." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("flashcards").insert({
    user_id: user.id,
    movement_id: null,
    question,
    answer,
    source_kind: "user",
  });

  if (error) return { status: "error", message: "The flashcard could not be saved. Please try again." };

  revalidatePath("/flashcards");
  return { status: "success", message: "Flashcard saved to your deck." };
}

export async function deleteFlashcardAction(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;

  const flashcardId = readString(formData, "flashcardId");
  if (!flashcardId) return;

  const supabase = await createSupabaseServerClient();
  await supabase.from("flashcards").delete().eq("id", flashcardId).eq("user_id", user.id);
  revalidatePath("/flashcards");
}

export async function reviewFlashcardAction(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;

  const flashcardId = readString(formData, "flashcardId");
  const quality = Number(readString(formData, "quality"));
  if (!flashcardId || !Number.isInteger(quality) || quality < 0 || quality > 5) return;

  const supabase = await createSupabaseServerClient();
  const { data: card } = await supabase
    .from("flashcards")
    .select("id")
    .eq("id", flashcardId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!card) return;

  await supabase.from("flashcard_reviews").insert({
    user_id: user.id,
    flashcard_id: flashcardId,
    quality,
    next_review_at: computeNextReviewAt(quality),
  });

  revalidatePath("/flashcards");
}
