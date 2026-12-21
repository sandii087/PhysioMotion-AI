// Structured, deterministic educational tools (Phase 3).
//
// These tools wrap the app's existing local catalogs. They are pure functions
// of repository data: no network calls, no invented anatomy, no clinical
// claims. Every result is labelled with its draft/review status and source
// attribution so the orchestrating agent can cite it honestly.
//
// Student-progress data is deliberately NOT fetched here: the pure aggregator
// `summarizeLearningProgress` accepts already-authorized rows, and the API
// layer is responsible for scoping rows to the authenticated user.

import { structures, resolveStructureQuery, type StructureType } from "@/lib/anatomy";
import { anatomyMotions, isMotionKind, type AnatomyMotion } from "@/lib/anatomy-motions";
import type { ViewerTool } from "@/lib/anatomy-tools";
import { getMovementBySlug, movements, searchMovements, type MovementRecord } from "@/lib/movements";
import { buildMovementQuiz, type QuizQuestion } from "@/lib/quiz";

export type ToolResult<T> = {
  ok: true;
  tool: string;
  data: T;
  draft: true;
  sources: string[];
};
export type ToolError = { ok: false; tool: string; error: string };
export type AnyToolResult<T> = ToolResult<T> | ToolError;

function movementSummary(movement: MovementRecord) {
  const motion = isMotionKind(movement.slug) ? anatomyMotions[movement.slug] : undefined;
  return {
    slug: movement.slug,
    name: movement.name,
    region: movement.region,
    joint: movement.joint,
    plane: movement.plane,
    shortDescription: movement.shortDescription,
    muscles: movement.muscles,
    contentStatus: movement.contentStatus,
    animationStatus: movement.animationStatus,
    hasDraftAnimation: Boolean(motion),
    motion: motion
      ? {
          shortLabel: motion.shortLabel,
          plane: motion.plane,
          axis: motion.axis,
          primaryMuscles: motion.primaryMuscles,
          highlightStructureIds: motion.highlightStructureIds,
          preferredView: motion.preferredView,
          limitation: motion.limitation,
          compare: motion.compare ?? null,
        }
      : null,
    sources: movement.sources,
  };
}

function clampLimit(limit: number | undefined, fallback: number, max: number): number {
  if (typeof limit !== "number" || !Number.isFinite(limit)) return fallback;
  return Math.max(1, Math.min(Math.trunc(limit), max));
}

export function searchMovementsTool(input: { query: string; limit?: number }): AnyToolResult<{ results: ReturnType<typeof movementSummary>[] }> {
  if (typeof input?.query !== "string") return { ok: false, tool: "search_movements", error: "query must be text." };
  const results = searchMovements(input.query).slice(0, clampLimit(input.limit, 8, 25));
  return {
    ok: true,
    tool: "search_movements",
    data: { results: results.map(movementSummary) },
    draft: true,
    sources: results.flatMap((m) => m.sources).slice(0, 5),
  };
}

export function getMovementTool(input: { slug: string }): AnyToolResult<{ movement: ReturnType<typeof movementSummary> }> {
  const movement = typeof input?.slug === "string" ? getMovementBySlug(input.slug) : undefined;
  if (!movement) return { ok: false, tool: "get_movement", error: "Unknown movement slug." };
  return { ok: true, tool: "get_movement", data: { movement: movementSummary(movement) }, draft: true, sources: movement.sources };
}

export function searchAnatomyStructuresTool(input: {
  query: string;
  type?: StructureType;
  limit?: number;
}): AnyToolResult<{ results: Array<{ id: string; name: string; type: StructureType; region: string; side: string; description: string }> }> {
  if (typeof input?.query !== "string" || !input.query.trim()) {
    return { ok: false, tool: "search_anatomy_structures", error: "query is required." };
  }
  const allowed: StructureType[] = ["bone", "muscle", "ligament", "tendon", "skin"];
  if (input.type !== undefined && !allowed.includes(input.type)) {
    return { ok: false, tool: "search_anatomy_structures", error: "type must be bone, muscle, ligament, tendon or skin." };
  }
  const query = input.query.trim().toLocaleLowerCase();
  const direct = resolveStructureQuery(input.query, "right");
  const haystack = structures.filter((s) => !input.type || s.type === input.type);
  const ranked = haystack
    .map((structure) => {
      const name = structure.name.toLocaleLowerCase();
      const text = `${name} ${structure.region.toLocaleLowerCase()} ${structure.description.toLocaleLowerCase()}`;
      let score = 0;
      if (direct && direct.id === structure.id) score += 10;
      if (name.includes(query)) score += 5;
      if (text.includes(query)) score += 2;
      for (const token of query.match(/[a-z0-9]+/g) ?? []) if (text.includes(token)) score += 1;
      return { structure, score };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, clampLimit(input.limit, 8, 25));
  return {
    ok: true,
    tool: "search_anatomy_structures",
    data: {
      results: ranked.map(({ structure }) => ({
        id: structure.id,
        name: structure.name,
        type: structure.type,
        region: structure.region,
        side: structure.side,
        description: structure.description,
      })),
    },
    draft: true,
    sources: ["Z-Anatomy / BodyParts3D curated atlas (CC BY-SA 4.0); descriptions are unreviewed draft notes."],
  };
}

export function compareMovementsTool(input: { slugs: string[] }): AnyToolResult<{
  comparison: Array<
    ReturnType<typeof movementSummary> & {
      draftRangeLabel: string | null;
    }
  >;
}> {
  if (!Array.isArray(input?.slugs) || input.slugs.length !== 2) {
    return { ok: false, tool: "compare_movements", error: "Provide exactly two movement slugs." };
  }
  const [a, b] = input.slugs.map((slug) => (typeof slug === "string" ? getMovementBySlug(slug) : undefined));
  if (!a || !b) return { ok: false, tool: "compare_movements", error: "Both slugs must be known draft movements." };
  const withRange = (movement: MovementRecord) => {
    const motion: AnatomyMotion | undefined = isMotionKind(movement.slug) ? anatomyMotions[movement.slug] : undefined;
    return { ...movementSummary(movement), draftRangeLabel: motion?.draftRangeLabel ?? null };
  };
  return {
    ok: true,
    tool: "compare_movements",
    data: { comparison: [withRange(a), withRange(b)] },
    draft: true,
    sources: [...a.sources, ...b.sources].slice(0, 4),
  };
}

export function listAnimationsTool(input?: { region?: string }): AnyToolResult<{
  animations: Array<{ slug: string; name: string; status: string; shortLabel: string; limitation: string }>;
  totalMovements: number;
}> {
  const pool = movements.filter((m) => m.animationStatus === "anatomical-draft");
  const filtered = input?.region ? pool.filter((m) => m.region.toLocaleLowerCase().includes(input.region!.toLocaleLowerCase())) : pool;
  return {
    ok: true,
    tool: "list_animations",
    data: {
      animations: filtered.map((m) => {
        const motion = isMotionKind(m.slug) ? anatomyMotions[m.slug] : undefined;
        return {
          slug: m.slug,
          name: m.name,
          status: m.animationStatus,
          shortLabel: motion?.shortLabel ?? m.name,
          limitation: motion?.limitation ?? "Draft rigid-segment illustration; not a measured range of motion.",
        };
      }),
      totalMovements: movements.length,
    },
    draft: true,
    sources: ["Draft rigid-segment illustrations on licensed Z-Anatomy / BodyParts3D geometry (CC BY-SA 4.0). 0 clinically reviewed animations."],
  };
}

function motionsBySlug(): Record<string, AnatomyMotion | undefined> {
  return Object.fromEntries(Object.entries(anatomyMotions).map(([slug, motion]) => [slug, motion]));
}

export function generateQuizTool(input: {
  slug?: string;
  region?: string;
  count?: number;
  seed?: number;
}): AnyToolResult<{ questions: QuizQuestion[] }> {
  let pool = movements;
  if (input?.slug) {
    const one = getMovementBySlug(input.slug);
    if (!one) return { ok: false, tool: "generate_quiz", error: "Unknown movement slug." };
    pool = [one];
  } else if (input?.region) {
    pool = movements.filter((m) => m.region.toLocaleLowerCase().includes(input.region!.toLocaleLowerCase()));
    if (!pool.length) return { ok: false, tool: "generate_quiz", error: "No draft movements in that region." };
  }
  const questions = buildMovementQuiz(pool, motionsBySlug(), clampLimit(input?.count, 5, 15), input?.seed ?? 42);
  if (!questions.length) return { ok: false, tool: "generate_quiz", error: "No draft quiz questions can be built for that selection." };
  return {
    ok: true,
    tool: "generate_quiz",
    data: { questions },
    draft: true,
    sources: ["Generated deterministically from local draft movement/motion records; answers are draft self-checks, not clinical assessment."],
  };
}

export type VivaQuestion = { id: string; prompt: string; expectedPoints: string[]; sourceLabel: string };

export function generateVivaTool(input: { slug: string; count?: number }): AnyToolResult<{ questions: VivaQuestion[] }> {
  const movement = typeof input?.slug === "string" ? getMovementBySlug(input.slug) : undefined;
  if (!movement) return { ok: false, tool: "generate_viva_questions", error: "Unknown movement slug." };
  const motion = isMotionKind(movement.slug) ? anatomyMotions[movement.slug] : undefined;
  const questions: VivaQuestion[] = [
    {
      id: `${movement.slug}-v1`,
      prompt: `In your own words, what happens during ${movement.name.toLowerCase()}?`,
      expectedPoints: [movement.shortDescription],
      sourceLabel: `Draft movement record: ${movement.name}`,
    },
    {
      id: `${movement.slug}-v2`,
      prompt: `Which joint and region are involved in ${movement.name.toLowerCase()}?`,
      expectedPoints: [`${movement.joint} (${movement.region})`],
      sourceLabel: `Draft movement record: ${movement.name}`,
    },
  ];
  if (motion) {
    questions.push(
      {
        id: `${movement.slug}-v3`,
        prompt: `Which plane and axis does the draft model associate with ${movement.name.toLowerCase()}?`,
        expectedPoints: [`${motion.plane}; ${motion.axis}`],
        sourceLabel: `Draft motion: ${movement.name}`,
      },
      {
        id: `${movement.slug}-v4`,
        prompt: `Which muscles does the draft illustration highlight for ${movement.name.toLowerCase()}, and what is the limitation of that mapping?`,
        expectedPoints: [motion.primaryMuscles.join(", "), motion.limitation],
        sourceLabel: `Draft motion mapping: ${movement.name}`,
      },
    );
  }
  return {
    ok: true,
    tool: "generate_viva_questions",
    data: { questions: questions.slice(0, clampLimit(input?.count, 4, 6)) },
    draft: true,
    sources: ["Generated deterministically from draft records; viva feedback is an unreviewed self-check rubric, not competency scoring."],
  };
}

export type FlashcardDraft = { id: string; front: string; back: string; sourceLabel: string };

export function createFlashcardsTool(input: {
  slugs?: string[];
  query?: string;
  count?: number;
}): AnyToolResult<{ cards: FlashcardDraft[] }> {
  let pool: MovementRecord[] = [];
  if (Array.isArray(input?.slugs) && input.slugs.length) {
    const resolved = input.slugs.map((slug) => (typeof slug === "string" ? getMovementBySlug(slug) : undefined));
    if (resolved.some((m) => !m)) return { ok: false, tool: "create_flashcards", error: "Every slug must be a known draft movement." };
    pool = resolved as MovementRecord[];
  } else if (typeof input?.query === "string" && input.query.trim()) {
    pool = searchMovements(input.query);
  }
  if (!pool.length) return { ok: false, tool: "create_flashcards", error: "Provide known slugs or a query that matches draft movements." };

  const cards: FlashcardDraft[] = [];
  for (const movement of pool) {
    cards.push({
      id: `${movement.slug}-def`,
      front: `What is ${movement.name}?`,
      back: `${movement.shortDescription} (Region: ${movement.region}; joint: ${movement.joint}.) Draft — verify in a trusted source.`,
      sourceLabel: `Draft movement record: ${movement.name}`,
    });
    if (movement.muscles.length) {
      cards.push({
        id: `${movement.slug}-muscles`,
        front: `Which muscles are draft-mapped to ${movement.name}?`,
        back: `${movement.muscles.join(", ")}. Unreviewed draft mapping.`,
        sourceLabel: `Draft movement record: ${movement.name}`,
      });
    }
  }
  return {
    ok: true,
    tool: "create_flashcards",
    data: { cards: cards.slice(0, clampLimit(input?.count, 10, 30)) },
    draft: true,
    sources: ["Generated deterministically from local draft records."],
  };
}

export type StudyScheduleDay = {
  day: number;
  date: string;
  topic: string;
  activity: string;
  minutes: number;
  reviewCheckpoint: string;
};

export function createStudyScheduleTool(input: {
  days?: number;
  minutesPerDay?: number;
  weakRegions?: string[];
  startDate?: string;
}): AnyToolResult<{ schedule: StudyScheduleDay[]; note: string }> {
  const days = clampLimit(input?.days, 7, 28);
  const minutes = Math.max(5, Math.min(Number.isFinite(input?.minutesPerDay) ? Math.trunc(input!.minutesPerDay!) : 25, 180));
  const start = input?.startDate && !Number.isNaN(Date.parse(input.startDate)) ? new Date(input.startDate) : new Date();
  const weak = (input?.weakRegions ?? []).filter((r) => typeof r === "string" && r.trim()).slice(0, 5);

  const regionPool = weak.length
    ? weak.flatMap((region) => movements.filter((m) => m.region.toLocaleLowerCase().includes(region.toLocaleLowerCase())))
    : movements;
  const topics = (regionPool.length ? regionPool : movements).map((m) => m.name);

  const schedule: StudyScheduleDay[] = Array.from({ length: days }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const topic = topics[index % topics.length];
    const isReviewDay = (index + 1) % 7 === 0 || index === days - 1;
    return {
      day: index + 1,
      date: date.toISOString().slice(0, 10),
      topic,
      activity: isReviewDay
        ? "Recall practice: generate a draft quiz and flashcards for this week's topics, then re-check weak items."
        : index % 3 === 2
          ? "Viva drill: answer one draft viva prompt aloud, then compare with the expected points."
          : "Learn: read the draft movement record, then use the 3D viewer illustration.",
      minutes,
      reviewCheckpoint: isReviewDay ? "Self-check score recorded by learner; no clinical competency claim." : "End-of-session recall from memory before re-reading.",
    };
  });

  return {
    ok: true,
    tool: "create_study_schedule",
    data: {
      schedule,
      note: weak.length
        ? `Prioritizes learner-stated weak regions (${weak.join(", ")}). Deterministic draft plan from local records; spaced-repetition intervals are a simple prototype heuristic, not a validated protocol.`
        : "Deterministic draft plan from local records in catalog order. Simple prototype intervals; not a validated spaced-repetition protocol.",
    },
    draft: true,
    sources: ["Built only from local draft movement records."],
  };
}

export type LearningEventRow = { event_type: string; movement_slug: string | null; created_at: string };

export function summarizeLearningProgress(rows: LearningEventRow[]): {
  totalEvents: number;
  byType: Record<string, number>;
  viewedMovements: string[];
  weakRegions: string[];
  hasData: boolean;
} {
  const byType: Record<string, number> = {};
  const viewed = new Set<string>();
  for (const row of rows) {
    byType[row.event_type] = (byType[row.event_type] ?? 0) + 1;
    if (row.movement_slug && (row.event_type === "view" || row.event_type === "animation_play")) viewed.add(row.movement_slug);
  }
  const viewedMovements = [...viewed];
  const weakRegions = movements
    .filter((m) => viewedMovements.includes(m.slug))
    .map((m) => m.region)
    .filter((region, index, all) => all.indexOf(region) === index);
  return { totalEvents: rows.length, byType, viewedMovements, weakRegions, hasData: rows.length > 0 };
}

/** Viewer commands for the Movement Visualization Specialist (allowlisted actions only). */
export function viewerToolsForMovement(slug: string, play = true): ViewerTool[] {
  const movement = getMovementBySlug(slug);
  if (!movement || !isMotionKind(slug)) return [];
  return [{ action: "load_motion", movementSlug: slug, play }];
}

export const TOOL_NAMES = [
  "search_movements",
  "get_movement",
  "search_anatomy_structures",
  "compare_movements",
  "list_animations",
  "generate_quiz",
  "generate_viva_questions",
  "create_flashcards",
  "create_study_schedule",
  "get_student_progress",
] as const;
export type ToolName = (typeof TOOL_NAMES)[number];

export function isToolName(value: unknown): value is ToolName {
  return typeof value === "string" && (TOOL_NAMES as readonly string[]).includes(value);
}
