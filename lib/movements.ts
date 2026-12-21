export type MovementRecord = {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  region: string;
  joint: string;
  category: string;
  plane: string | null;
  synonyms: string[];
  contentStatus: "draft" | "reviewed" | "published";
  animationStatus: "none" | "anatomical-draft" | "reviewed";
  muscles: string[];
  sources: string[];
};

// Starter vocabulary only. These records are drafts pending source review.
// Movement-specific animations use the licensed Z-Anatomy / BodyParts3D model
// through a draft rigid-segment rig (lib/anatomy-motions.ts). They are
// educational illustrations, not measured ranges of motion or clinically
// reviewed guidance.
import pipelineRecords from "@/data/movement-records/records.json";

type PipelineRecord = {
  slug: string;
  name: string;
  region: string;
  shortDescription: string;
  contentStatus: "draft";
  animationStatus: "unreviewed";
  plane: string;
  axis: string;
  primaryMuscles: string[];
  source: { title: string; url: string; license: string; note: string };
};

const ANIMATED_PIPELINE_SLUGS = new Set([
  "shoulder-adduction",
  "hip-abduction",
  "hip-extension",
  "knee-flexion",
  "ankle-plantarflexion",
  "shoulder-external-rotation",
  "shoulder-internal-rotation",
  "hip-internal-rotation",
  "hip-external-rotation",
  "neck-flexion",
  "neck-extension",
  "trunk-flexion",
  "trunk-lateral-flexion",
  "foot-inversion",
  "hip-adduction",
  "foot-eversion",
  "trunk-extension",
  "neck-rotation",
  "wrist-flexion",
  "wrist-extension",
  "radial-deviation",
  "ulnar-deviation",
  "finger-flexion",
  "finger-extension",
  "thumb-abduction",
  "thumb-opposition",
  "scapular-elevation",
  "scapular-depression",
  "scapular-protraction",
  "scapular-retraction",
  "mandibular-depression",
  "shoulder-extension",
  "elbow-extension",
  "trunk-rotation",
  "finger-abduction",
  "finger-adduction",
  "thumb-flexion",
  "thumb-extension",
  "thumb-adduction",
  "toe-flexion",
  "toe-extension",
  "scapular-upward-rotation",
  "scapular-downward-rotation",
]);

const pipelineMovementRecords: MovementRecord[] = (pipelineRecords as PipelineRecord[]).map((r, i) => ({
  id: `movement-pipeline-${String(i + 1).padStart(3, "0")}`,
  slug: r.slug,
  name: r.name,
  shortDescription: r.shortDescription,
  region: r.region,
  joint: r.region,
  category: r.region,
  plane: r.plane,
  synonyms: [],
  contentStatus: "draft",
  animationStatus: ANIMATED_PIPELINE_SLUGS.has(r.slug) ? "anatomical-draft" : "none",
  muscles: r.primaryMuscles,
  sources: [`${r.source.title} (${r.source.url}) — ${r.source.license}. ${r.source.note}`],
}));

export const movements: MovementRecord[] = [
  {
    id: "movement-001",
    slug: "shoulder-abduction",
    name: "Shoulder abduction",
    shortDescription: "Moving the arm away from the body's midline at the shoulder.",
    region: "Shoulder",
    joint: "Shoulder complex",
    category: "Upper limb",
    plane: "Frontal plane (introductory description; review pending)",
    synonyms: ["arm abduction", "lateral arm raise"],
    contentStatus: "draft",
    animationStatus: "anatomical-draft",
    muscles: ["Deltoid (acromial part emphasised)", "Supraspinatus", "Trapezius (scapular contributor)"],
    sources: ["Anatomy geometry: Z-Anatomy / BodyParts3D (CC BY-SA 4.0). The muscle-role mapping is an unreviewed draft, not a cited clinical source."],
  },
  {
    id: "movement-002",
    slug: "shoulder-flexion",
    name: "Shoulder flexion",
    shortDescription: "Moving the arm forward and upward at the shoulder.",
    region: "Shoulder",
    joint: "Shoulder complex",
    category: "Upper limb",
    plane: "Sagittal plane (introductory description; review pending)",
    synonyms: ["forward arm raise"],
    contentStatus: "draft",
    animationStatus: "anatomical-draft",
    muscles: ["Deltoid (clavicular part emphasised)", "Pectoralis major (clavicular head)", "Coracobrachialis", "Biceps brachii"],
    sources: ["Anatomy geometry: Z-Anatomy / BodyParts3D (CC BY-SA 4.0). The muscle-role mapping is an unreviewed draft, not a cited clinical source."],
  },
  {
    id: "movement-003",
    slug: "elbow-flexion",
    name: "Elbow flexion",
    shortDescription: "Bending the elbow so the forearm moves toward the upper arm.",
    region: "Elbow",
    joint: "Elbow",
    category: "Upper limb",
    plane: "Sagittal plane (introductory description; review pending)",
    synonyms: ["bend the elbow"],
    contentStatus: "draft",
    animationStatus: "anatomical-draft",
    muscles: ["Biceps brachii", "Brachialis", "Brachioradialis"],
    sources: ["Anatomy geometry: Z-Anatomy / BodyParts3D (CC BY-SA 4.0). The muscle-role mapping is an unreviewed draft, not a cited clinical source."],
  },
  {
    id: "movement-004",
    slug: "forearm-pronation",
    name: "Forearm pronation",
    shortDescription: "Rotating the forearm so the palm turns to face downward in the standard anatomical context.",
    region: "Forearm",
    joint: "Proximal and distal radioulnar joints",
    category: "Upper limb",
    plane: null,
    synonyms: ["palm down rotation"],
    contentStatus: "draft",
    animationStatus: "anatomical-draft",
    muscles: ["Pronator teres", "Pronator quadratus"],
    sources: ["Anatomy geometry: Z-Anatomy / BodyParts3D (CC BY-SA 4.0). The muscle-role mapping is an unreviewed draft, not a cited clinical source."],
  },
  {
    id: "movement-005",
    slug: "forearm-supination",
    name: "Forearm supination",
    shortDescription: "Rotating the forearm so the palm turns to face upward in the standard anatomical context.",
    region: "Forearm",
    joint: "Proximal and distal radioulnar joints",
    category: "Upper limb",
    plane: null,
    synonyms: ["palm up rotation"],
    contentStatus: "draft",
    animationStatus: "anatomical-draft",
    muscles: ["Supinator", "Biceps brachii"],
    sources: ["Anatomy geometry: Z-Anatomy / BodyParts3D (CC BY-SA 4.0). The muscle-role mapping is an unreviewed draft, not a cited clinical source."],
  },
  {
    id: "movement-006",
    slug: "hip-flexion",
    name: "Hip flexion",
    shortDescription: "Bringing the thigh forward toward the trunk at the hip.",
    region: "Hip",
    joint: "Hip",
    category: "Lower limb",
    plane: "Sagittal plane (introductory description; review pending)",
    synonyms: ["raise the thigh", "hip bend"],
    contentStatus: "draft",
    animationStatus: "anatomical-draft",
    muscles: ["Psoas major", "Iliacus", "Rectus femoris", "Sartorius", "Tensor fasciae latae"],
    sources: ["Anatomy geometry: Z-Anatomy / BodyParts3D (CC BY-SA 4.0). The muscle-role mapping is an unreviewed draft, not a cited clinical source."],
  },
  {
    id: "movement-007",
    slug: "knee-extension",
    name: "Knee extension",
    shortDescription: "Straightening the knee from a flexed position.",
    region: "Knee",
    joint: "Knee",
    category: "Lower limb",
    plane: "Sagittal plane (introductory description; review pending)",
    synonyms: ["straighten the knee"],
    contentStatus: "draft",
    animationStatus: "anatomical-draft",
    muscles: ["Rectus femoris", "Vastus lateralis", "Vastus medialis", "Vastus intermedius"],
    sources: ["Anatomy geometry: Z-Anatomy / BodyParts3D (CC BY-SA 4.0). The muscle-role mapping is an unreviewed draft, not a cited clinical source."],
  },
  {
    id: "movement-008",
    slug: "ankle-dorsiflexion",
    name: "Ankle dorsiflexion",
    shortDescription: "Moving the top of the foot toward the front of the lower leg.",
    region: "Ankle",
    joint: "Ankle",
    category: "Lower limb",
    plane: "Sagittal plane (introductory description; review pending)",
    synonyms: ["toes toward shin", "ankle flexion"],
    contentStatus: "draft",
    animationStatus: "anatomical-draft",
    muscles: ["Tibialis anterior"],
    sources: ["Anatomy geometry: Z-Anatomy / BodyParts3D (CC BY-SA 4.0). The muscle-role mapping is an unreviewed draft, not a cited clinical source."],
  },
  ...pipelineMovementRecords,
];
export function searchMovements(query: string, records: MovementRecord[] = movements): MovementRecord[] {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  if (!normalizedQuery) return records;

  const terms = normalizedQuery.match(/[a-z0-9]+/g) ?? [];
  if (terms.length === 0) return records;

  return records.filter((movement) => {
    const searchableText = [
      movement.name,
      movement.shortDescription,
      movement.region,
      movement.joint,
      movement.category,
      ...movement.synonyms,
    ]
      .join(" ")
      .toLocaleLowerCase();
    const searchableWords = new Set(searchableText.match(/[a-z0-9]+/g) ?? []);

    return terms.every((term) => searchableWords.has(term));
  });
}

export function getMovementBySlug(slug: string): MovementRecord | undefined {
  return movements.find((movement) => movement.slug === slug);
}
