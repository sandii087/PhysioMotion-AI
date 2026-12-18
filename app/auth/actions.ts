"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getSiteUrl, safeNextPath } from "@/lib/site-url";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AuthActionState = {
  status: "idle" | "error" | "success";
  message?: string;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readString(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function validateCredentials(email: string, password: string): string | null {
  if (!email || email.length > 254 || !emailPattern.test(email)) {
    return "Enter a valid email address.";
  }
  if (password.length < 8) {
    return "Use a password with at least 8 characters.";
  }
  if (password.length > 72) {
    return "Use a password no longer than 72 characters.";
  }
  return null;
}

function friendlyAuthError(message: string | undefined): string {
  const normalized = (message ?? "").toLowerCase();

  if (normalized.includes("invalid login credentials")) {
    return "Email or password is incorrect.";
  }
  if (normalized.includes("email not confirmed")) {
    return "Confirm your email first. Check your inbox for the confirmation link, then sign in.";
  }
  if (normalized.includes("user already registered")) {
    return "An account with this email may already exist. Try signing in or resetting your password.";
  }
  if (normalized.includes("password should be")) {
    return "Use a password with at least 8 characters.";
  }
  if (normalized.includes("unable to validate email")) {
    return "Enter a valid email address.";
  }
  if (normalized.includes("for security purposes")) {
    return "Please wait a moment before trying again.";
  }
  if (normalized.includes("signups not allowed")) {
    return "New account creation is currently disabled.";
  }

  return "Something went wrong. Please try again.";
}

export async function signInAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = readString(formData, "email").toLowerCase();
  const password = readString(formData, "password");
  const validationError = validateCredentials(email, password);

  if (validationError) return { status: "error", message: validationError };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) return { status: "error", message: friendlyAuthError(error.message) };

  redirect(safeNextPath(formData.get("next")));
}

export async function signUpAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = readString(formData, "email").toLowerCase();
  const password = readString(formData, "password");
  const confirmPassword = readString(formData, "confirmPassword");
  const displayName = readString(formData, "displayName");
  const validationError = validateCredentials(email, password);

  if (validationError) return { status: "error", message: validationError };
  if (password !== confirmPassword) {
    return { status: "error", message: "The two passwords do not match." };
  }
  if (displayName.length > 80) {
    return { status: "error", message: "Keep the display name to 80 characters or fewer." };
  }

  const next = safeNextPath(formData.get("next"));
  const siteUrl = await getSiteUrl();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: displayName ? { display_name: displayName } : undefined,
      emailRedirectTo: `${siteUrl}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });

  if (error) return { status: "error", message: friendlyAuthError(error.message) };

  if (data.session) {
    redirect(next);
  }

  return {
    status: "success",
    message:
      "Check your inbox for a confirmation link. After confirming, return here and sign in. If the message does not arrive, check your spam folder.",
  };
}

export async function requestPasswordResetAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = readString(formData, "email").toLowerCase();

  if (!email || email.length > 254 || !emailPattern.test(email)) {
    return { status: "error", message: "Enter a valid email address." };
  }

  const siteUrl = await getSiteUrl();
  const supabase = await createSupabaseServerClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
  });

  return {
    status: "success",
    message: "If an account exists for that email, a password reset link has been sent.",
  };
}

export async function updatePasswordAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const password = readString(formData, "password");
  const confirmPassword = readString(formData, "confirmPassword");

  if (password.length < 8) {
    return { status: "error", message: "Use a password with at least 8 characters." };
  }
  if (password.length > 72) {
    return { status: "error", message: "Use a password no longer than 72 characters." };
  }
  if (password !== confirmPassword) {
    return { status: "error", message: "The two passwords do not match." };
  }

  const user = await getSessionUser();
  if (!user) {
    return { status: "error", message: "Your session has expired. Request a new reset link." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password });

  if (error) return { status: "error", message: friendlyAuthError(error.message) };

  return { status: "success", message: "Your password has been updated. You can continue learning." };
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}

export async function updateProfileAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const user = await getSessionUser();
  if (!user) return { status: "error", message: "Sign in to update your profile." };

  const displayName = readString(formData, "displayName");
  const educationStage = readString(formData, "educationStage");
  const preferredLanguage = readString(formData, "preferredLanguage");

  if (displayName.length > 80) {
    return { status: "error", message: "Keep the display name to 80 characters or fewer." };
  }
  if (educationStage.length > 80) {
    return { status: "error", message: "Keep the education stage to 80 characters or fewer." };
  }
  if (!["en", "hi"].includes(preferredLanguage)) {
    return { status: "error", message: "Choose a supported language." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: displayName || null,
      education_stage: educationStage || null,
      preferred_language: preferredLanguage,
      updated_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  if (error) return { status: "error", message: "The profile could not be saved. Please try again." };

  revalidatePath("/account");
  revalidatePath("/", "layout");
  return { status: "success", message: "Profile saved." };
}
