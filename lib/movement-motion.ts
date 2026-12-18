export type MotionKind =
  | "shoulder-abduction"
  | "shoulder-flexion"
  | "elbow-flexion"
  | "forearm-pronation"
  | "forearm-supination"
  | "hip-flexion"
  | "knee-extension"
  | "ankle-dorsiflexion";

export type JointId =
  | "shoulder-right"
  | "elbow-right"
  | "wrist-right"
  | "hip-right"
  | "knee-right"
  | "ankle-right";

export type ViewerSide = "front" | "side";

export type ConceptMotion = {
  kind: MotionKind;
  label: string;
  description: string;
  preferredView: ViewerSide;
  activeJoint: JointId;
};

// Procedural schematics for the eight local draft terms. These are conceptual
// joint sketches only — not measured ranges of motion, anatomical models, or
// clinically reviewed animations. Do not present them as instruction.
const conceptMotions: Record<MotionKind, ConceptMotion> = {
  "shoulder-abduction": {
    kind: "shoulder-abduction",
    label: "Arm away from the body",
    description: "Schematic: the right arm sweeps outward from the side of the body at the shoulder.",
    preferredView: "front",
    activeJoint: "shoulder-right",
  },
  "shoulder-flexion": {
    kind: "shoulder-flexion",
    label: "Arm forward and up",
    description: "Schematic: the right arm lifts forward toward the front of the body at the shoulder.",
    preferredView: "side",
    activeJoint: "shoulder-right",
  },
  "elbow-flexion": {
    kind: "elbow-flexion",
    label: "Forearm toward upper arm",
    description: "Schematic: the right forearm folds toward the upper arm at the elbow.",
    preferredView: "side",
    activeJoint: "elbow-right",
  },
  "forearm-pronation": {
    kind: "forearm-pronation",
    label: "Palm marker turning down",
    description: "Schematic: with the elbow bent, a flat hand marker turns around the forearm's long axis to suggest palm-down rotation.",
    preferredView: "side",
    activeJoint: "wrist-right",
  },
  "forearm-supination": {
    kind: "forearm-supination",
    label: "Palm marker turning up",
    description: "Schematic: with the elbow bent, a flat hand marker turns around the forearm's long axis to suggest palm-up rotation.",
    preferredView: "side",
    activeJoint: "wrist-right",
  },
  "hip-flexion": {
    kind: "hip-flexion",
    label: "Thigh forward at the hip",
    description: "Schematic: the right thigh lifts forward toward the trunk at the hip.",
    preferredView: "side",
    activeJoint: "hip-right",
  },
  "knee-extension": {
    kind: "knee-extension",
    label: "Lower leg straightening",
    description: "Schematic: the right lower leg moves from a bent position back into line with the thigh at the knee.",
    preferredView: "side",
    activeJoint: "knee-right",
  },
  "ankle-dorsiflexion": {
    kind: "ankle-dorsiflexion",
    label: "Toes toward the shin",
    description: "Schematic: the right foot tilts so the toes move toward the front of the lower leg at the ankle.",
    preferredView: "side",
    activeJoint: "ankle-right",
  },
};

export function getConceptMotion(slug: string): ConceptMotion | undefined {
  return conceptMotions[slug as MotionKind];
}

export function allConceptMotions(): ConceptMotion[] {
  return Object.values(conceptMotions);
}
