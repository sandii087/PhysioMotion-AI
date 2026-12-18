"use client";

import { CalendarDays, Check, Circle, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { useActionState } from "react";
import {
  addStudyTaskAction,
  createStudyPlanAction,
  deleteStudyPlanAction,
  deleteStudyTaskAction,
  setStudyPlanStatusAction,
  toggleStudyTaskAction,
  type StudyActionState,
} from "@/app/study/actions";

export type StudyTaskRecord = {
  id: string;
  title: string;
  due_at: string | null;
  completed_at: string | null;
  position: number;
};

export type StudyPlanRecord = {
  id: string;
  title: string;
  goal_date: string | null;
  status: "active" | "completed" | "archived";
  created_at: string;
  tasks: StudyTaskRecord[];
};

const initialState: StudyActionState = { status: "idle" };

function formatDate(value: string | null, options?: Intl.DateTimeFormatOptions) {
  if (!value) return null;
  const date = value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", options ?? { month: "short", day: "numeric", year: "numeric" }).format(date);
}

function AddTaskForm({ planId }: { planId: string }) {
  const [state, formAction, pending] = useActionState(addStudyTaskAction, initialState);

  return (
    <form className="task-add-form" action={formAction}>
      <input type="hidden" name="planId" value={planId} />
      <label className="field field-grow">
        <span>Add a task</span>
        <input type="text" name="title" required maxLength={180} placeholder="e.g. Review shoulder terms for 10 minutes" />
      </label>
      <label className="field task-due-field">
        <span>Due <small>optional</small></span>
        <input type="datetime-local" name="dueAt" />
      </label>
      <button className="control-soft" type="submit" disabled={pending}>
        {pending ? <LoaderCircle size={14} className="spin" /> : <Plus size={14} />} Add
      </button>
      {state.message && (
        <p className={`form-message form-message-${state.status === "success" ? "success" : "error"} task-form-message`} role={state.status === "error" ? "alert" : "status"}>
          {state.message}
        </p>
      )}
    </form>
  );
}

function PlanCard({ plan }: { plan: StudyPlanRecord }) {
  const tasks = [...plan.tasks].sort((a, b) => a.position - b.position);
  const done = tasks.filter((task) => task.completed_at).length;
  const progress = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  return (
    <article className={`plan-card plan-status-${plan.status}`}>
      <header className="plan-card-header">
        <div>
          <div className="plan-title-row">
            <h2>{plan.title}</h2>
            <span className={`status-pill status-${plan.status}`}>{plan.status}</span>
          </div>
          <p className="plan-meta">
            {plan.goal_date ? <><CalendarDays size={13} /> Goal {formatDate(plan.goal_date)}</> : "No goal date"}
            {" · "}
            {done}/{tasks.length} tasks done
          </p>
        </div>
        <div className="plan-actions">
          {plan.status !== "active" && (
            <form action={setStudyPlanStatusAction}>
              <input type="hidden" name="planId" value={plan.id} />
              <input type="hidden" name="status" value="active" />
              <button className="text-button" type="submit">Reactivate</button>
            </form>
          )}
          {plan.status === "active" && (
            <form action={setStudyPlanStatusAction}>
              <input type="hidden" name="planId" value={plan.id} />
              <input type="hidden" name="status" value="completed" />
              <button className="text-button" type="submit">Mark complete</button>
            </form>
          )}
          <form action={deleteStudyPlanAction}>
            <input type="hidden" name="planId" value={plan.id} />
            <button className="icon-danger" type="submit" aria-label={`Delete plan ${plan.title}`} title="Delete plan"><Trash2 size={15} /></button>
          </form>
        </div>
      </header>

      <div className="progress-track" aria-label={`${progress}% of tasks complete`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
        <span style={{ width: `${progress}%` }} />
      </div>

      {tasks.length > 0 ? (
        <ul className="task-list">
          {tasks.map((task) => {
            const complete = Boolean(task.completed_at);
            return (
              <li key={task.id} className={`task-row${complete ? " task-complete" : ""}`}>
                <form action={toggleStudyTaskAction}>
                  <input type="hidden" name="taskId" value={task.id} />
                  <input type="hidden" name="completed" value={complete ? "false" : "true"} />
                  <button className="task-toggle" type="submit" aria-label={complete ? `Mark ${task.title} as not done` : `Mark ${task.title} as done`} aria-pressed={complete}>
                    {complete ? <Check size={14} /> : <Circle size={14} />}
                  </button>
                </form>
                <div className="task-copy">
                  <span>{task.title}</span>
                  {task.due_at && <small>Due {formatDate(task.due_at, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</small>}
                </div>
                <form action={deleteStudyTaskAction}>
                  <input type="hidden" name="taskId" value={task.id} />
                  <button className="icon-subtle" type="submit" aria-label={`Delete task ${task.title}`} title="Delete task"><Trash2 size={14} /></button>
                </form>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="plan-empty">No tasks yet. Add a small, specific task to get started.</p>
      )}

      <AddTaskForm planId={plan.id} />
    </article>
  );
}

export function StudyPlanner({ plans, loadFailed = false }: { plans: StudyPlanRecord[]; loadFailed?: boolean }) {
  const [state, formAction, pending] = useActionState(createStudyPlanAction, initialState);
  const activePlans = plans.filter((plan) => plan.status === "active");
  const totalTasks = plans.reduce((sum, plan) => sum + plan.tasks.length, 0);
  const doneTasks = plans.reduce((sum, plan) => sum + plan.tasks.filter((task) => task.completed_at).length, 0);

  return (
    <div className="study-page">
      <section className="page-heading-row">
        <div>
          <p className="eyebrow"><span className="eyebrow-line" /> YOUR PRACTICE</p>
          <h1>Study <em>planner</em></h1>
          <p>Turn a broad topic into a few small, specific review tasks. Saved to your account.</p>
        </div>
        <div className="stat-pills" aria-label="Planner summary">
          <span><strong>{activePlans.length}</strong> active plans</span>
          <span><strong>{doneTasks}/{totalTasks}</strong> tasks done</span>
        </div>
      </section>

      {loadFailed && (
        <p className="form-message form-message-error" role="alert">Your study plans could not be loaded right now. Refresh to try again.</p>
      )}

      <section className="create-panel">
        <div>
          <h2>Create a plan</h2>
          <p>Name the goal and, if you like, set a target date. You can add tasks after creating it.</p>
        </div>
        <form className="create-plan-form" action={formAction}>
          <label className="field field-grow">
            <span>Plan title</span>
            <input type="text" name="title" required maxLength={180} placeholder="e.g. Shoulder & elbow vocabulary" />
          </label>
          <label className="field">
            <span>Goal date <small>optional</small></span>
            <input type="date" name="goalDate" />
          </label>
          <button className="button-primary" type="submit" disabled={pending}>
            {pending ? <LoaderCircle size={15} className="spin" /> : <Plus size={15} />} Create plan
          </button>
        </form>
        {state.message && (
          <p className={`form-message form-message-${state.status === "success" ? "success" : "error"}`} role={state.status === "error" ? "alert" : "status"}>
            {state.message}
          </p>
        )}
      </section>

      {plans.length > 0 ? (
        <div className="plan-list">
          {plans.map((plan) => <PlanCard key={plan.id} plan={plan} />)}
        </div>
      ) : (
        <section className="empty-state-card">
          <div className="empty-state-icon"><CalendarDays size={21} /></div>
          <h2>No study plans yet</h2>
          <p>Create a plan above, then break it into a few small tasks. A plan might cover one region, one movement concept, or a weekly review.</p>
        </section>
      )}
    </div>
  );
}
