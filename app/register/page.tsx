import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { SignUpForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Create an account | PhysioMotion AI" };

type PageProps = {
  searchParams: Promise<{ next?: string }>;
};

export default async function RegisterPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const next = params.next && params.next.startsWith("/") && !params.next.startsWith("//") ? params.next : "/";

  return (
    <AuthShell
      eyebrow="JOIN THE STUDIO"
      title={<>Start with a <em>clearer</em> picture.</>}
      description="Create an account to plan study sessions, make flashcards, and ask the AI study partner about draft movement terms."
      sideTitle="A study space, not a clinic."
      sideCopy="PhysioMotion AI is an educational prototype. It does not diagnose, treat, or replace advice from a qualified clinician."
    >
      <SignUpForm next={next} />
    </AuthShell>
  );
}
