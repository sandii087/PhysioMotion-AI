import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { ResetPasswordForm } from "@/components/auth-form";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Reset password | PhysioMotion AI" };

export default async function ResetPasswordPage() {
  const user = await getSessionUser();
  if (!user) redirect("/forgot-password");

  return (
    <AuthShell
      eyebrow="ACCOUNT SECURITY"
      title={<>Choose a <em>new</em> password.</>}
      description="Your reset link opened a short-lived session. Set a new password to finish."
      sideTitle="Keep your account secure."
      sideCopy="Use a unique password with at least 8 characters. You will stay signed in on this device after updating it."
    >
      <ResetPasswordForm />
    </AuthShell>
  );
}
