"use client";

import { ArrowRight, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import {
  requestPasswordResetAction,
  signInAction,
  signUpAction,
  updatePasswordAction,
  type AuthActionState,
} from "@/app/auth/actions";

const initialState: AuthActionState = { status: "idle" };

function Feedback({ state }: { state: AuthActionState }) {
  if (!state.message) return null;

  return (
    <p className={`form-message ${state.status === "success" ? "form-message-success" : "form-message-error"}`} role={state.status === "success" ? "status" : "alert"}>
      {state.message}
    </p>
  );
}

function SubmitButton({ pending, label }: { pending: boolean; label: string }) {
  return (
    <button className="button-primary auth-submit" type="submit" disabled={pending}>
      {pending ? <><LoaderCircle size={15} className="spin" /> Please wait…</> : <>{label} <ArrowRight size={15} /></>}
    </button>
  );
}

export function SignInForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(signInAction, initialState);

  return (
    <form className="auth-form" action={formAction}>
      <input type="hidden" name="next" value={next} />
      <label className="field">
        <span>Email</span>
        <input type="email" name="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" />
      </label>
      <label className="field">
        <span>Password</span>
        <input type="password" name="password" autoComplete="current-password" required minLength={8} maxLength={72} />
      </label>
      <Feedback state={state} />
      <SubmitButton pending={pending} label="Sign in" />
      <div className="auth-form-links">
        <Link href="/forgot-password">Forgot password?</Link>
        <span>New here? <Link href={`/register${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`}>Create an account</Link></span>
      </div>
    </form>
  );
}

export function SignUpForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(signUpAction, initialState);

  return (
    <form className="auth-form" action={formAction}>
      <input type="hidden" name="next" value={next} />
      <label className="field">
        <span>Display name <small>optional</small></span>
        <input type="text" name="displayName" autoComplete="name" maxLength={80} placeholder="How should we address you?" />
      </label>
      <label className="field">
        <span>Email</span>
        <input type="email" name="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" />
      </label>
      <div className="field-row">
        <label className="field">
          <span>Password</span>
          <input type="password" name="password" autoComplete="new-password" required minLength={8} maxLength={72} />
        </label>
        <label className="field">
          <span>Confirm password</span>
          <input type="password" name="confirmPassword" autoComplete="new-password" required minLength={8} maxLength={72} />
        </label>
      </div>
      <p className="field-hint">At least 8 characters. Use a unique password you do not use elsewhere.</p>
      <Feedback state={state} />
      <SubmitButton pending={pending} label="Create account" />
      <div className="auth-form-links">
        <span>Already have an account? <Link href={`/login${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`}>Sign in</Link></span>
      </div>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(requestPasswordResetAction, initialState);

  return (
    <form className="auth-form" action={formAction}>
      <label className="field">
        <span>Email</span>
        <input type="email" name="email" autoComplete="email" required maxLength={254} placeholder="you@example.com" />
      </label>
      <Feedback state={state} />
      <SubmitButton pending={pending} label="Send reset link" />
      <div className="auth-form-links">
        <span>Remembered it? <Link href="/login">Return to sign in</Link></span>
      </div>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, formAction, pending] = useActionState(updatePasswordAction, initialState);

  return (
    <form className="auth-form" action={formAction}>
      <label className="field">
        <span>New password</span>
        <input type="password" name="password" autoComplete="new-password" required minLength={8} maxLength={72} />
      </label>
      <label className="field">
        <span>Confirm new password</span>
        <input type="password" name="confirmPassword" autoComplete="new-password" required minLength={8} maxLength={72} />
      </label>
      <Feedback state={state} />
      <SubmitButton pending={pending} label="Update password" />
      {state.status === "success" && (
        <div className="auth-form-links"><Link href="/">Continue to the learning studio</Link></div>
      )}
    </form>
  );
}
