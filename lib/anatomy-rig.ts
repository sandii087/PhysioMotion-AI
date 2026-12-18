import type { AnatomyStructure, Vec3 } from "@/lib/anatomy";

export type JointKey = "neck" | "spine" | "shoulder" | "elbow" | "wrist" | "hip" | "knee" | "ankle" | "jaw" | "scapula";

export type SegmentKey =
  | "root"
  | "spine"
  | "neck"
  | "jaw"
  | "scapulaR"
  | "scapulaL"
  | "upperArmR"
  | "forearmR"
  | "handR"
  | "fingersR"
  | "thighR"
  | "shinR"
  | "footR"
  | "upperArmL"
  | "forearmL"
  | "handL"
  | "fingersL"
  | "thighL"
  | "shinL"
  | "footL";

/** Pivot points in source-glTF coordinates (meters, Y up, +Z anterior, +X = subject's left). */
export const RIG_PIVOTS: Record<"right" | "left", Record<JointKey, Vec3>> = {
  right: {
    neck: [0, 1.48, -0.01],
    spine: [0, 1.05, -0.02],
    shoulder: [-0.185, 1.396, -0.024],
    elbow: [-0.206, 1.099, -0.024],
    wrist: [-0.25, 0.851, 0.006],
    hip: [-0.086, 0.881, -0.02],
    knee: [-0.086, 0.433, -0.03],
    ankle: [-0.086, 0.082, -0.006],
    jaw: [0, 1.56, 0.02],
    scapula: [-0.1, 1.35, -0.06],
  },
  left: {
    neck: [0, 1.48, -0.01],
    spine: [0, 1.05, -0.02],
    shoulder: [0.185, 1.396, -0.024],
    elbow: [0.206, 1.099, -0.024],
    wrist: [0.25, 0.851, 0.006],
    hip: [0.086, 0.881, -0.02],
    knee: [0.086, 0.433, -0.03],
    ankle: [0.086, 0.082, -0.006],
    jaw: [0, 1.56, 0.02],
    scapula: [0.1, 1.35, -0.06],
  },
};

/**
 * The exported GLB is centered at mid-height (y ≈ -0.855..0.855), while the
 * manifest bounds and RIG_PIVOTS use source-glTF coordinates (feet at y = 0,
 * height ≈ 1.709). Lift extracted geometry into source coordinates so pivots,
 * bounds, and the root offset all agree.
 */
export const MODEL_MID_HEIGHT_Y = 0.855;
export const MODEL_GLB_TO_SOURCE_Y = MODEL_MID_HEIGHT_Y;

/** Vertical offset applied to the rig so the centered model sits around y = 0. */
export const MODEL_ROOT_OFFSET_Y = -MODEL_MID_HEIGHT_Y;

const TORSO_MUSCLES = new Set([
  "supraspinatus",
  "infraspinatus",
  "teres-minor",
  "subscapularis",
  "pectoralis-major",
  "pectoralis-minor",
  "trapezius",
  "latissimus-dorsi",
  "rhomboid-major",
  "rhomboid-minor",
  "levator-scapulae",
  "serratus-anterior",
  "sternocleidomastoid",
  "rectus-abdominis",
  "external-oblique",
  "psoas-major",
  "iliacus",
  "gluteus-maximus",
  "gluteus-medius",
]);

const UPPER_ARM_MUSCLES = new Set([
  "deltoid",
  "coracobrachialis",
  "biceps-brachii",
  "triceps-brachii",
  "brachialis",
  "teres-major",
]);

const FOREARM_MUSCLES = new Set(["brachioradialis", "pronator-teres", "pronator-quadratus", "supinator"]);
const THIGH_MUSCLES = new Set([
  "rectus-femoris",
  "vastus-lateralis",
  "vastus-medialis",
  "vastus-intermedius",
  "biceps-femoris",
  "semitendinosus",
  "semimembranosus",
  "sartorius",
  "tensor-fasciae-latae",
]);
const SHIN_MUSCLES = new Set(["gastrocnemius", "soleus", "tibialis-anterior"]);

function sideOf(structure: AnatomyStructure): "right" | "left" | null {
  if (structure.id.endsWith("_right")) return "right";
  if (structure.id.endsWith("_left")) return "left";
  if (structure.side === "right") return "right";
  if (structure.side === "left") return "left";
  return null;
}

export function baseMuscleName(id: string): string {
  return id.replace(/^muscle_/, "").replace(/_(right|left)$/, "");
}

export function segmentForStructure(structure: AnatomyStructure): SegmentKey {
  const side = sideOf(structure);
  const idBase = structure.id.replace(/_(right|left)$/, "");

  // Centerline structures (no side) can still belong to neck/spine/jaw segments.
  if (!side) {
    switch (idBase) {
      case "bone_skull":
      case "bone_cervical_spine":
        return "neck";
      case "bone_mandible":
        return "jaw";
      case "bone_thoracic_spine":
      case "bone_lumbar_spine":
        return "spine";
      default:
        return "root";
    }
  }
  const suffix = side === "right" ? "R" : "L";

  if (structure.type === "skin") {
    // skin_upper_arm_right, skin_forearm_left, skin_hand_right, skin_torso_head, ...
    if (idBase === "skin_torso_head") return "root";
    if (idBase.startsWith("skin_upper_arm")) return `upperArm${suffix}` as SegmentKey;
    if (idBase.startsWith("skin_forearm")) return `forearm${suffix}` as SegmentKey;
    if (idBase.startsWith("skin_hand")) return `hand${suffix}` as SegmentKey;
    if (idBase.startsWith("skin_thigh")) return `thigh${suffix}` as SegmentKey;
    if (idBase.startsWith("skin_lower_leg")) return `shin${suffix}` as SegmentKey;
    if (idBase.startsWith("skin_foot")) return `foot${suffix}` as SegmentKey;
    return "root";
  }

  switch (idBase) {
    case "bone_humerus":
      return `upperArm${suffix}`;
    case "bone_radius":
    case "bone_ulna":
    case "ligament_annular-radius":
      return `forearm${suffix}`;
    case "bone_carpals":
    case "bone_metacarpals":
      return `hand${suffix}`;
    case "bone_hand_phalanges":
      return `fingers${suffix}` as SegmentKey;
    case "bone_femur":
    case "bone_patella":
      return `thigh${suffix}`;
    case "bone_tibia":
    case "bone_fibula":
    case "ligament_acl":
    case "ligament_pcl":
    case "ligament_tibial-collateral":
    case "ligament_fibular-collateral":
    case "tendon_calcaneal":
      return `shin${suffix}`;
    case "bone_tarsals":
    case "bone_metatarsals":
    case "bone_foot_phalanges":
      return `foot${suffix}`;
    case "bone_scapula":
    case "bone_clavicle":
      return `scapula${suffix}` as SegmentKey;
    case "bone_skull":
    case "bone_cervical_spine":
      return "neck";
    case "bone_mandible":
      return "jaw";
    case "bone_thoracic_spine":
    case "bone_lumbar_spine":
      return "spine";
    default:
      break;
  }

  if (structure.type === "muscle") {
    const muscle = baseMuscleName(structure.id);
    if (TORSO_MUSCLES.has(muscle)) return "root";
    if (UPPER_ARM_MUSCLES.has(muscle)) return `upperArm${suffix}`;
    if (FOREARM_MUSCLES.has(muscle)) return `forearm${suffix}`;
    if (THIGH_MUSCLES.has(muscle)) return `thigh${suffix}`;
    if (SHIN_MUSCLES.has(muscle)) return `shin${suffix}`;
    return "root";
  }

  return "root";
}

/** Side of the body for muscle mirroring helpers. */
export function oppositeSide(side: "right" | "left"): "right" | "left" {
  return side === "right" ? "left" : "right";
}
