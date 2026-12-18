import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { SignInForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Sign in | PhysioMotion AI" };

type PageProps = {
  searchParams: Promise<{ next?: string; error?: string }>;
};

export default async function LoginPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const next = params.next && params.next.startsWith("/") && !params.next.startsWith("//") ? params.next : "/";

  return (
    <AuthShell
      eyebrow="WELCOME BACK"
      title={<>Continue your <em>learning.</em></>}
      description="Sign in to keep your study plans, flashcards, and learning activity together."
      sideTitle="Your account, your progress."
      sideCopy="Signing in unlocks study planning, flashcard practice, learning activity, and the AI study partner."
    >
      {params.error === "auth_callback_failed" && (
        <p className="form-message form-message-error" role="alert">
          That confirmation or reset link could not be verified. Request a new link and try again.
        </p>
      )}
      <SignInForm next={next} />
    </AuthShell>
  );
}
