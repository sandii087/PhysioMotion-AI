"use client";

import { LoaderCircle, Save } from "lucide-react";
import { useActionState } from "react";
import { updateProfileAction, type AuthActionState } from "@/app/auth/actions";

const initialState: AuthActionState = { status: "idle" };

export function AccountSettingsForm({
  displayName,
  educationStage,
  preferredLanguage,
}: {
  displayName: string;
  educationStage: string;
  preferredLanguage: "en" | "hi";
}) {
  const [state, formAction, pending] = useActionState(updateProfileAction, initialState);

  return (
    <form className="stack-form" action={formAction}>
      <label className="field">
        <span>Display name</span>
        <input type="text" name="displayName" maxLength={80} defaultValue={displayName} placeholder="How should we address you?" />
      </label>
      <label className="field">
        <span>Education stage <small>optional</small></span>
        <input type="text" name="educationStage" maxLength={80} defaultValue={educationStage} placeholder="e.g. Physiotherapy student, Year 2" />
      </label>
      <label className="field">
        <span>Preferred language</span>
        <select name="preferredLanguage" defaultValue={preferredLanguage}>
          <option value="en">English</option>
          <option value="hi">हिन्दी (Hindi)</option>
        </select>
      </label>
      {state.message && (
        <p className={`form-message form-message-${state.status === "success" ? "success" : "error"}`} role={state.status === "error" ? "alert" : "status"}>
          {state.message}
        </p>
      )}
      <button className="button-primary" type="submit" disabled={pending}>
        {pending ? <LoaderCircle size={15} className="spin" /> : <Save size={15} />} Save profile
      </button>
    </form>
  );
}
