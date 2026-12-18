export type MotionKind =
  | "shoulder-abduction"
  | "shoulder-flexion"
  | "elbow-flexion"
  | "forearm-pronation"
  | "forearm-supination"
  | "hip-flexion"
  | "knee-extension"
  | "ankle-dorsiflexion";

export type MotionCameraView = "front" | "posterior" | "side" | "threeQuarter";

export type RigTriple = [number, number, number];

export type RigPose = {
  shoulder: RigTriple;
  elbow: RigTriple;
  forearmTwist: RigTriple;
  hand: RigTriple;
  hip: RigTriple;
  knee: RigTriple;
  ankle: RigTriple;
};

export type CompareSpec = {
  opposingSlug: string;
  opposingName: string;
  label: string;
  /** opposing = true opposite rotation; reverse = same pose played in reverse phase; opposite-arc = explicit opposing sagittal/plantar arc */
  mode: "opposing" | "reverse" | "opposite-arc";
  description: string;
};

export type AnatomyMotion = {
  kind: MotionKind;
  slug: MotionKind;
  label: string;
  shortLabel: string;
  description: string;
  movementNote: string;
  preferredView: MotionCameraView;
  activeJoint: string;
  jointLabel: string;
  plane: string;
  axis: string;
  primaryMuscles: string[];
  highlightStructureIds: string[];
  startLabel: string;
  endLabel: string;
  draftRangeLabel: string;
  limitation: string;
  compare?: CompareSpec;
};

export const REST_POSE: RigPose = {
  shoulder: [0, 0, 0],
  elbow: [0, 0, 0],
  forearmTwist: [0, 0, 0],
  hand: [0, 0, 0],
  hip: [0, 0, 0],
  knee: [0, 0, 0],
  ankle: [0, 0, 0],
};

function rightMuscle(base: string): string {
  return `muscle_${base}_right`;
}

// Motion mappings below are editable draft illustrations for learning the
// vocabulary of movement. Angles are presentational choices for a rigid-segment
// rig; they are NOT measured ranges of motion or clinically reviewed guidance.
export const anatomyMotions: Record<MotionKind, AnatomyMotion> = {
  "shoulder-abduction": {
    kind: "shoulder-abduction",
    slug: "shoulder-abduction",
    label: "Arm away from the body",
    shortLabel: "Shoulder abduction",
    description:
      "The right arm sweeps outward away from the midline in the frontal plane around the shoulder joint.",
    movementNote:
      "The humerus and attached arm structures rotate at the shoulder as one rigid segment. Scapular upward rotation is not simulated.",
    preferredView: "front",
    activeJoint: "shoulder",
    jointLabel: "Right glenohumeral (shoulder) joint",
    plane: "Frontal (coronal) plane",
    axis: "Anteroposterior axis",
    primaryMuscles: ["deltoid", "supraspinatus", "trapezius"],
    highlightStructureIds: [rightMuscle("deltoid"), rightMuscle("supraspinatus"), rightMuscle("trapezius")],
    startLabel: "Arm at side",
    endLabel: "Arm abducted",
    draftRangeLabel: "Draft visual arc ≈ 95° (not a measured norm)",
    limitation:
      "The scapula and clavicle remain fixed; shoulder rhythm and soft-tissue deformation are not modelled. Deltoid and supraspinatus are highlighted, with trapezius shown as a scapular contributor.",
    compare: {
      opposingSlug: "shoulder-adduction",
      opposingName: "Shoulder adduction",
      label: "Return arc",
      mode: "reverse",
      description:
        "Reverse-phase arc from the abducted position back toward the side. It illustrates a return movement, not end-range adduction past neutral.",
    },
  },
  "shoulder-flexion": {
    kind: "shoulder-flexion",
    slug: "shoulder-flexion",
    label: "Arm forward and up",
    shortLabel: "Shoulder flexion",
    description:
      "The right arm lifts forward and upward in the sagittal plane around the shoulder joint.",
    movementNote:
      "The arm is modelled as one rigid segment rotating at the shoulder. The scapula stays fixed in this draft illustration.",
    preferredView: "side",
    activeJoint: "shoulder",
    jointLabel: "Right glenohumeral (shoulder) joint",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["deltoid", "pectoralis-major", "coracobrachialis", "biceps-brachii"],
    highlightStructureIds: [
      rightMuscle("deltoid"),
      rightMuscle("pectoralis-major"),
      rightMuscle("coracobrachialis"),
      rightMuscle("biceps-brachii"),
    ],
    startLabel: "Arm at side",
    endLabel: "Arm flexed forward",
    draftRangeLabel: "Draft visual arc ≈ 125° (not a measured norm)",
    limitation:
      "Scapulothoracic upward rotation and posterior shoulder tissues are not modelled. Highlighted structures reflect an introductory draft mapping.",
    compare: {
      opposingSlug: "shoulder-extension",
      opposingName: "Shoulder extension",
      label: "Shoulder extension",
      mode: "opposite-arc",
      description:
        "Opposing sagittal arc: the second figure moves the right arm backward from neutral. Shown as a small draft arc for comparison only.",
    },
  },
  "elbow-flexion": {
    kind: "elbow-flexion",
    slug: "elbow-flexion",
    label: "Forearm toward upper arm",
    shortLabel: "Elbow flexion",
    description:
      "The right forearm folds toward the upper arm as the elbow hinge angle decreases.",
    movementNote:
      "The forearm, wrist and hand move as one rigid segment around the elbow. The radius does not glide independently in this draft rig.",
    preferredView: "side",
    activeJoint: "elbow",
    jointLabel: "Right humeroulnar / humeroradial (elbow) joint",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["biceps-brachii", "brachialis", "brachioradialis"],
    highlightStructureIds: [
      rightMuscle("biceps-brachii"),
      rightMuscle("brachialis"),
      rightMuscle("brachioradialis"),
    ],
    startLabel: "Elbow extended",
    endLabel: "Elbow flexed",
    draftRangeLabel: "Draft visual arc ≈ 115° (not a measured norm)",
    limitation:
      "One rigid forearm segment is used; radioulnar glide, soft-tissue contact and forearm rotation are not simulated.",
    compare: {
      opposingSlug: "elbow-extension",
      opposingName: "Elbow extension",
      label: "Elbow extension (return)",
      mode: "reverse",
      description:
        "Reverse-phase arc showing the elbow extending from flexed back toward straight. This is the return of flexion, not hyperextension.",
    },
  },
  "forearm-pronation": {
    kind: "forearm-pronation",
    slug: "forearm-pronation",
    label: "Palm turning down / inward",
    shortLabel: "Forearm pronation",
    description:
      "Starting near a neutral forearm posture with the elbow bent, the forearm rotates so the palm turns downward/inward in the anatomical context.",
    movementNote:
      "The radius and ulna are grouped into one forearm segment and rotated around the forearm's long axis. The real radius crossing over the ulna is not modelled.",
    preferredView: "side",
    activeJoint: "wrist",
    jointLabel: "Proximal and distal radioulnar joints",
    plane: "Transverse-plane rotation about the forearm's long axis",
    axis: "Longitudinal (forearm) axis",
    primaryMuscles: ["pronator-teres", "pronator-quadratus"],
    highlightStructureIds: [rightMuscle("pronator-teres"), rightMuscle("pronator-quadratus")],
    startLabel: "Mid-position",
    endLabel: "Pronated",
    draftRangeLabel: "Draft visual rotation ≈ 45° from mid-position (not a measured norm)",
    limitation:
      "Pronation is a radioulnar movement, not a wrist movement; here it is shown by twisting the rigid forearm group. Radius–ulna crossing and hand bone articulation changes are not modelled.",
    compare: {
      opposingSlug: "forearm-supination",
      opposingName: "Forearm supination",
      label: "Supination",
      mode: "opposing",
      description:
        "Both figures begin in the same mid-position. The left-hand figure pronates while the right-hand figure supinates in the opposite direction.",
    },
  },
  "forearm-supination": {
    kind: "forearm-supination",
    slug: "forearm-supination",
    label: "Palm turning up / outward",
    shortLabel: "Forearm supination",
    description:
      "Starting near a neutral forearm posture with the elbow bent, the forearm rotates so the palm turns upward/outward toward the anatomical position.",
    movementNote:
      "The radius and ulna are grouped into one forearm segment and rotated around the forearm's long axis. The real radius uncrossing is not modelled.",
    preferredView: "side",
    activeJoint: "wrist",
    jointLabel: "Proximal and distal radioulnar joints",
    plane: "Transverse-plane rotation about the forearm's long axis",
    axis: "Longitudinal (forearm) axis",
    primaryMuscles: ["supinator", "biceps-brachii"],
    highlightStructureIds: [rightMuscle("supinator"), rightMuscle("biceps-brachii")],
    startLabel: "Mid-position",
    endLabel: "Supinated",
    draftRangeLabel: "Draft visual rotation ≈ 45° from mid-position (not a measured norm)",
    limitation:
      "Supination is a radioulnar movement, not a wrist movement; here it is shown by twisting the rigid forearm group. Radius–ulna uncrossing and hand bone articulation changes are not modelled.",
    compare: {
      opposingSlug: "forearm-pronation",
      opposingName: "Forearm pronation",
      label: "Pronation",
      mode: "opposing",
      description:
        "Both figures begin in the same mid-position. The left-hand figure supinates while the right-hand figure pronates in the opposite direction.",
    },
  },
  "hip-flexion": {
    kind: "hip-flexion",
    slug: "hip-flexion",
    label: "Thigh forward at the hip",
    shortLabel: "Hip flexion",
    description:
      "The right thigh moves forward and upward toward the trunk around the hip joint.",
    movementNote:
      "The femur, knee, lower leg and foot rotate together around a simplified hip pivot. Pelvic motion is not modelled.",
    preferredView: "side",
    activeJoint: "hip",
    jointLabel: "Right coxofemoral (hip) joint",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["psoas-major", "iliacus", "rectus-femoris", "sartorius", "tensor-fasciae-latae"],
    highlightStructureIds: [
      rightMuscle("psoas-major"),
      rightMuscle("iliacus"),
      rightMuscle("rectus-femoris"),
      rightMuscle("sartorius"),
      rightMuscle("tensor-fasciae-latae"),
    ],
    startLabel: "Thigh neutral",
    endLabel: "Hip flexed",
    draftRangeLabel: "Draft visual arc ≈ 70° (not a measured norm)",
    limitation:
      "The pelvis stays fixed and the knee stays straight; hip capsule tightening, pelvic tilt and soft-tissue deformation are not modelled.",
    compare: {
      opposingSlug: "hip-extension",
      opposingName: "Hip extension",
      label: "Hip extension",
      mode: "opposite-arc",
      description:
        "Opposing sagittal arc: the second figure moves the right thigh backward from neutral. Shown as a small draft arc for comparison only.",
    },
  },
  "knee-extension": {
    kind: "knee-extension",
    slug: "knee-extension",
    label: "Lower leg straightening",
    shortLabel: "Knee extension",
    description:
      "Starting with the right knee flexed, the lower leg moves back into line with the thigh as the knee extends.",
    movementNote:
      "The tibia, fibula and foot move as one rigid lower-leg segment around a simplified knee hinge. The patella is carried with the thigh.",
    preferredView: "side",
    activeJoint: "knee",
    jointLabel: "Right tibiofemoral / patellofemoral (knee) complex",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["rectus-femoris", "vastus-lateralis", "vastus-medialis", "vastus-intermedius"],
    highlightStructureIds: [
      rightMuscle("rectus-femoris"),
      rightMuscle("vastus-lateralis"),
      rightMuscle("vastus-medialis"),
      rightMuscle("vastus-intermedius"),
    ],
    startLabel: "Knee flexed",
    endLabel: "Knee extended",
    draftRangeLabel: "Draft visual arc from ≈ 75° flexion to straight (not a measured norm)",
    limitation:
      "Knee motion is simplified to one hinge axis. Patellar tracking, tibial rotation (screw-home) and ligament deformation are not modelled; ligaments remain attached as illustrative capsule structures.",
    compare: {
      opposingSlug: "knee-flexion",
      opposingName: "Knee flexion",
      label: "Knee flexion (reverse)",
      mode: "reverse",
      description:
        "Reverse-phase arc: the second figure begins straight and flexes the knee while the first extends. Both are draft rigid-segment illustrations.",
    },
  },
  "ankle-dorsiflexion": {
    kind: "ankle-dorsiflexion",
    slug: "ankle-dorsiflexion",
    label: "Toes toward the shin",
    shortLabel: "Ankle dorsiflexion",
    description:
      "The right foot tilts at the ankle so the toes move toward the front of the lower leg.",
    movementNote:
      "The foot bones rotate together at a simplified talocrural pivot. The tibia and fibula stay fixed relative to the lower leg.",
    preferredView: "side",
    activeJoint: "ankle",
    jointLabel: "Right talocrural (ankle) joint",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["tibialis-anterior"],
    highlightStructureIds: [rightMuscle("tibialis-anterior")],
    startLabel: "Foot neutral",
    endLabel: "Dorsiflexed",
    draftRangeLabel: "Draft visual arc ≈ 22° (not a measured norm)",
    limitation:
      "Only the tibialis anterior is in the curated muscle set; other dorsiflexors such as extensor digitorum longus are not included. Foot pronation/supination and toe motion are not modelled.",
    compare: {
      opposingSlug: "ankle-plantarflexion",
      opposingName: "Ankle plantarflexion",
      label: "Plantarflexion",
      mode: "opposite-arc",
      description:
        "Opposing sagittal arc: the second figure points the foot down (plantarflexion) from neutral while the first dorsiflexes. Draft illustration only.",
    },
  },
};

export const anatomyMotionList: AnatomyMotion[] = Object.values(anatomyMotions);

export function isMotionKind(slug: string): slug is MotionKind {
  return Boolean(anatomyMotions[slug as MotionKind]);
}

export function getAnatomyMotion(slug: string): AnatomyMotion | undefined {
  return anatomyMotions[slug as MotionKind];
}

const clamp = (value: number) => Math.max(0, Math.min(1, value));

function basePose(): RigPose {
  return {
    shoulder: [...REST_POSE.shoulder],
    elbow: [...REST_POSE.elbow],
    forearmTwist: [...REST_POSE.forearmTwist],
    hand: [...REST_POSE.hand],
    hip: [...REST_POSE.hip],
    knee: [...REST_POSE.knee],
    ankle: [...REST_POSE.ankle],
  };
}

/** Primary rig pose for the right side at progress 0..1. */
export function poseForMotion(kind: MotionKind, rawProgress: number): RigPose {
  const p = clamp(rawProgress);
  const pose = basePose();

  switch (kind) {
    case "shoulder-abduction":
      pose.shoulder = [0, 0, -p * 1.66];
      break;
    case "shoulder-flexion":
      pose.shoulder = [-p * 2.18, 0, 0];
      break;
    case "elbow-flexion":
      pose.shoulder = [-0.12, 0, 0];
      pose.elbow = [-p * 2.0, 0, 0];
      break;
    case "forearm-pronation":
      pose.shoulder = [-0.16, 0, -0.08];
      pose.elbow = [-1.42, 0, 0];
      pose.forearmTwist = [0, 0.72 + p * 0.78, 0];
      break;
    case "forearm-supination":
      pose.shoulder = [-0.16, 0, -0.08];
      pose.elbow = [-1.42, 0, 0];
      pose.forearmTwist = [0, 0.72 - p * 0.72, 0];
      break;
    case "hip-flexion":
      pose.hip = [-p * 1.22, 0, 0];
      break;
    case "knee-extension":
      pose.knee = [(1 - p) * 1.32, 0, 0];
      break;
    case "ankle-dorsiflexion":
      pose.ankle = [-p * 0.38, 0, 0];
      break;
  }

  return pose;
}

/** Secondary instance pose when comparing opposing movements. */
export function poseForComparison(kind: MotionKind, rawProgress: number): RigPose {
  const p = clamp(rawProgress);
  const compare = anatomyMotions[kind].compare;
  if (!compare) return poseForMotion(kind, p);
  if (compare.mode === "reverse") return poseForMotion(kind, 1 - p);
  if (compare.mode === "opposing") {
    if (kind === "forearm-pronation") return poseForMotion("forearm-supination", p);
    if (kind === "forearm-supination") return poseForMotion("forearm-pronation", p);
    return poseForMotion(kind, p);
  }
  // Explicit opposing sagittal / plantar arcs.
  const pose = basePose();
  switch (kind) {
    case "shoulder-flexion":
      pose.shoulder = [p * 0.7, 0, 0];
      break;
    case "hip-flexion":
      pose.hip = [p * 0.45, 0, 0];
      break;
    case "ankle-dorsiflexion":
      pose.ankle = [p * 0.5, 0, 0];
      break;
    default:
      return poseForMotion(kind, p);
  }
  return pose;
}
