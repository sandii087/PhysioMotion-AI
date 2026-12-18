import type { Metadata } from "next";
import { StudyPlanner, type StudyPlanRecord, type StudyTaskRecord } from "@/components/study-planner";
import { requireUser } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Study planner | PhysioMotion AI" };

type RawPlan = {
  id: string;
  title: string;
  goal_date: string | null;
  status: string;
  created_at: string;
  study_tasks: StudyTaskRecord[] | null;
};

export default async function StudyPage() {
  const user = await requireUser("/study");
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("study_plans")
    .select("id,title,goal_date,status,created_at,study_tasks(id,title,due_at,completed_at,position)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const plans: StudyPlanRecord[] = ((data as RawPlan[] | null) ?? []).map((plan) => ({
    id: plan.id,
    title: plan.title,
    goal_date: plan.goal_date,
    status: plan.status === "completed" || plan.status === "archived" ? plan.status : "active",
    created_at: plan.created_at,
    tasks: (plan.study_tasks ?? []).map((task) => ({
      id: task.id,
      title: task.title,
      due_at: task.due_at,
      completed_at: task.completed_at,
      position: task.position,
    })),
  }));

  return <StudyPlanner plans={plans} loadFailed={Boolean(error)} />;
}
