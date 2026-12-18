import type { Metadata } from "next";
import { AiTutor } from "@/components/ai-tutor";
import { getAiAvailability } from "@/lib/ai/availability";
import { requireUser } from "@/lib/auth";
import { getMovementBySlug } from "@/lib/movements";

export const metadata: Metadata = { title: "AI study partner | PhysioMotion AI" };

type PageProps = {
  searchParams: Promise<{ movement?: string }>;
};

export default async function TutorPage({ searchParams }: PageProps) {
  await requireUser("/tutor");
  const params = await searchParams;
  const selected = params.movement ? getMovementBySlug(params.movement) : undefined;
  const availability = getAiAvailability();

  return (
    <div className="tutor-page">
      <AiTutor initialMovementSlug={selected?.slug ?? ""} availability={availability} />
    </div>
  );
}
