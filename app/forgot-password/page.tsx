import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { ForgotPasswordForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Forgot password | PhysioMotion AI" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      eyebrow="ACCOUNT RECOVERY"
      title={<>Reset your <em>password.</em></>}
      description="Enter your account email and we will send a reset link if the account exists."
      sideTitle="One step at a time."
      sideCopy="Reset links expire. If the email does not arrive, check your spam folder before requesting another."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
