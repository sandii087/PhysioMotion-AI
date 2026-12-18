"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type StudyActionState = {
  status: "idle" | "error" | "success";
  message?: string;
};

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function readString(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function createStudyPlanAction(
  _previousState: StudyActionState,
  formData: FormData,
): Promise<StudyActionState> {
  const user = await getSessionUser();
  if (!user) return { status: "error", message: "Sign in to create a study plan." };

  const title = readString(formData, "title");
  const goalDate = readString(formData, "goalDate");

  if (!title) return { status: "error", message: "Give the plan a short title." };
  if (title.length > 180) return { status: "error", message: "Keep the title to 180 characters or fewer." };
  if (goalDate && !datePattern.test(goalDate)) {
    return { status: "error", message: "Enter a valid goal date." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("study_plans").insert({
    user_id: user.id,
    title,
    goal_date: goalDate || null,
    status: "active",
  });

  if (error) return { status: "error", message: "The plan could not be created. Please try again." };

  revalidatePath("/study");
  return { status: "success", message: "Study plan created." };
}

export async function addStudyTaskAction(
  _previousState: StudyActionState,
  formData: FormData,
): Promise<StudyActionState> {
  const user = await getSessionUser();
  if (!user) return { status: "error", message: "Sign in to add tasks." };

  const planId = readString(formData, "planId");
  const title = readString(formData, "title");
  const dueAtRaw = readString(formData, "dueAt");

  if (!planId) return { status: "error", message: "Choose a study plan." };
  if (!title) return { status: "error", message: "Give the task a short title." };
  if (title.length > 180) return { status: "error", message: "Keep the task to 180 characters or fewer." };

  let dueAt: string | null = null;
  if (dueAtRaw) {
    const parsed = new Date(dueAtRaw);
    if (Number.isNaN(parsed.getTime())) return { status: "error", message: "Enter a valid due date." };
    dueAt = parsed.toISOString();
  }

  const supabase = await createSupabaseServerClient();
  const { data: plan } = await supabase
    .from("study_plans")
    .select("id")
    .eq("id", planId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!plan) return { status: "error", message: "That study plan could not be found." };

  const { data: lastTask } = await supabase
    .from("study_tasks")
    .select("position")
    .eq("plan_id", planId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextPosition = typeof lastTask?.position === "number" ? lastTask.position + 1 : 0;

  const { error } = await supabase.from("study_tasks").insert({
    plan_id: planId,
    user_id: user.id,
    movement_id: null,
    title,
    due_at: dueAt,
    position: nextPosition,
  });

  if (error) return { status: "error", message: "The task could not be added. Please try again." };

  revalidatePath("/study");
  return { status: "success", message: "Task added." };
}

export async function toggleStudyTaskAction(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;

  const taskId = readString(formData, "taskId");
  const completed = readString(formData, "completed") === "true";
  if (!taskId) return;

  const supabase = await createSupabaseServerClient();
  await supabase
    .from("study_tasks")
    .update({ completed_at: completed ? new Date().toISOString() : null })
    .eq("id", taskId)
    .eq("user_id", user.id);

  revalidatePath("/study");
}

export async function deleteStudyTaskAction(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;

  const taskId = readString(formData, "taskId");
  if (!taskId) return;

  const supabase = await createSupabaseServerClient();
  await supabase.from("study_tasks").delete().eq("id", taskId).eq("user_id", user.id);
  revalidatePath("/study");
}

export async function setStudyPlanStatusAction(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;

  const planId = readString(formData, "planId");
  const status = readString(formData, "status");
  if (!planId || !["active", "completed", "archived"].includes(status)) return;

  const supabase = await createSupabaseServerClient();
  await supabase
    .from("study_plans")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", planId)
    .eq("user_id", user.id);
  revalidatePath("/study");
}

export async function deleteStudyPlanAction(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;

  const planId = readString(formData, "planId");
  if (!planId) return;

  const supabase = await createSupabaseServerClient();
  await supabase.from("study_plans").delete().eq("id", planId).eq("user_id", user.id);
  revalidatePath("/study");
}
