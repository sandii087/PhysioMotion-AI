export type MotionKind =
  | "shoulder-abduction"
  | "shoulder-flexion"
  | "elbow-flexion"
  | "forearm-pronation"
  | "forearm-supination"
  | "hip-flexion"
  | "knee-extension"
  | "ankle-dorsiflexion"
  | "shoulder-adduction"
  | "hip-abduction"
  | "hip-extension"
  | "knee-flexion"
  | "ankle-plantarflexion"
  | "shoulder-external-rotation"
  | "shoulder-internal-rotation"
  | "hip-internal-rotation"
  | "hip-external-rotation"
  | "neck-flexion"
  | "neck-extension"
  | "trunk-flexion"
  | "trunk-lateral-flexion"
  | "foot-inversion"
  | "hip-adduction"
  | "foot-eversion"
  | "trunk-extension"
  | "neck-rotation"
  | "wrist-flexion"
  | "wrist-extension"
  | "radial-deviation"
  | "ulnar-deviation"
  | "finger-flexion"
  | "finger-extension"
  | "thumb-abduction"
  | "thumb-opposition"
  | "scapular-elevation"
  | "scapular-depression"
  | "scapular-protraction"
  | "scapular-retraction"
  | "mandibular-depression"
  | "shoulder-extension"
  | "elbow-extension"
  | "trunk-rotation"
  | "finger-abduction"
  | "finger-adduction"
  | "thumb-flexion"
  | "thumb-extension"
  | "thumb-adduction"
  | "toe-flexion"
  | "toe-extension"
  | "scapular-upward-rotation"
  | "scapular-downward-rotation";

export type MotionCameraView = "front" | "posterior" | "side" | "threeQuarter";

export type RigTriple = [number, number, number];

export type RigPose = {
  neck: RigTriple;
  spine: RigTriple;
  jaw: RigTriple;
  scapula: RigTriple;
  shoulder: RigTriple;
  elbow: RigTriple;
  forearmTwist: RigTriple;
  hand: RigTriple;
  fingers: RigTriple;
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
  neck: [0, 0, 0],
  spine: [0, 0, 0],
  jaw: [0, 0, 0],
  scapula: [0, 0, 0],
  shoulder: [0, 0, 0],
  elbow: [0, 0, 0],
  forearmTwist: [0, 0, 0],
  hand: [0, 0, 0],
  fingers: [0, 0, 0],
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
  "shoulder-adduction": {
    kind: "shoulder-adduction",
    slug: "shoulder-adduction",
    label: "Arm toward the body",
    shortLabel: "Shoulder adduction",
    description: "The right arm moves toward the body's midline from an abducted position in the frontal plane.",
    movementNote: "Draft rigid-segment return arc from abduction toward neutral. Scapular motion is not simulated.",
    preferredView: "front",
    activeJoint: "shoulder",
    jointLabel: "Right glenohumeral (shoulder) joint",
    plane: "Frontal (coronal) plane",
    axis: "Anteroposterior axis",
    primaryMuscles: ["pectoralis-major", "latissimus-dorsi", "teres-major"],
    highlightStructureIds: [rightMuscle("pectoralis-major"), rightMuscle("latissimus-dorsi"), rightMuscle("teres-major")],
    startLabel: "Arm abducted",
    endLabel: "Arm adducted toward side",
    draftRangeLabel: "Draft visual arc ≈ 95° return (not a measured norm)",
    limitation: "Simplified return arc; no scapular motion, soft tissue, or trunk compensation modeled.",
    compare: { opposingSlug: "shoulder-abduction", opposingName: "Shoulder abduction", label: "Abduction", mode: "reverse", description: "Reverse-phase comparison with shoulder abduction." },
  },
  "hip-abduction": {
    kind: "hip-abduction",
    slug: "hip-abduction",
    label: "Leg away from midline",
    shortLabel: "Hip abduction",
    description: "The right leg moves laterally away from the midline in the frontal plane.",
    movementNote: "Draft rigid-segment hip movement; pelvis remains fixed.",
    preferredView: "front",
    activeJoint: "hip",
    jointLabel: "Right hip joint",
    plane: "Frontal (coronal) plane",
    axis: "Anteroposterior axis",
    primaryMuscles: ["gluteus-medius", "tensor-fasciae-latae"],
    highlightStructureIds: [rightMuscle("gluteus-medius"), rightMuscle("tensor-fasciae-latae")],
    startLabel: "Leg neutral",
    endLabel: "Leg abducted",
    draftRangeLabel: "Draft visual arc ≈ 35° (not a measured norm)",
    limitation: "Pelvic tilt and trunk compensation are not modeled; angle is illustrative only.",
    compare: { opposingSlug: "hip-adduction", opposingName: "Hip adduction", label: "Adduction (return)", mode: "reverse", description: "Reverse-phase return toward midline." },
  },
  "hip-extension": {
    kind: "hip-extension",
    slug: "hip-extension",
    label: "Thigh moves backward",
    shortLabel: "Hip extension",
    description: "The right thigh moves posteriorly from neutral in the sagittal plane.",
    movementNote: "Draft rigid-segment hip extension; pelvis and lumbar spine remain fixed.",
    preferredView: "side",
    activeJoint: "hip",
    jointLabel: "Right hip joint",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["gluteus-maximus", "biceps-femoris", "semitendinosus"],
    highlightStructureIds: [rightMuscle("gluteus-maximus"), rightMuscle("biceps-femoris"), rightMuscle("semitendinosus")],
    startLabel: "Hip neutral",
    endLabel: "Hip extended",
    draftRangeLabel: "Draft visual arc ≈ 20° (not a measured norm)",
    limitation: "Small illustrative arc; lumbar extension/pelvic tilt not modeled.",
    compare: { opposingSlug: "hip-flexion", opposingName: "Hip flexion", label: "Hip flexion", mode: "opposite-arc", description: "Opposing sagittal arc compared with hip flexion." },
  },
  "knee-flexion": {
    kind: "knee-flexion",
    slug: "knee-flexion",
    label: "Heel toward buttock",
    shortLabel: "Knee flexion",
    description: "The right knee bends, bringing the heel toward the posterior thigh.",
    movementNote: "Draft rigid-segment hinge movement at the knee; hip remains fixed.",
    preferredView: "side",
    activeJoint: "knee",
    jointLabel: "Right knee joint",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["biceps-femoris", "semitendinosus", "semimembranosus", "gastrocnemius"],
    highlightStructureIds: [rightMuscle("biceps-femoris"), rightMuscle("semitendinosus"), rightMuscle("semimembranosus"), rightMuscle("gastrocnemius")],
    startLabel: "Knee extended",
    endLabel: "Knee flexed",
    draftRangeLabel: "Draft visual arc ≈ 115° (not a measured norm)",
    limitation: "Simplified hinge; no tibial rotation/patellar tracking/soft tissue modeled.",
    compare: { opposingSlug: "knee-extension", opposingName: "Knee extension", label: "Extension (return)", mode: "reverse", description: "Reverse-phase comparison with knee extension." },
  },
  "ankle-plantarflexion": {
    kind: "ankle-plantarflexion",
    slug: "ankle-plantarflexion",
    label: "Foot points downward",
    shortLabel: "Ankle plantarflexion",
    description: "The right foot points downward away from the shin at the ankle.",
    movementNote: "Draft rigid-segment ankle movement; foot moves as one unit.",
    preferredView: "side",
    activeJoint: "ankle",
    jointLabel: "Right ankle joint",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["gastrocnemius", "soleus"],
    highlightStructureIds: [rightMuscle("gastrocnemius"), rightMuscle("soleus")],
    startLabel: "Ankle neutral",
    endLabel: "Foot plantarflexed",
    draftRangeLabel: "Draft visual arc ≈ 35° (not a measured norm)",
    limitation: "Simplified hinge; no subtalar motion or toe contribution modeled.",
    compare: { opposingSlug: "ankle-dorsiflexion", opposingName: "Ankle dorsiflexion", label: "Dorsiflexion", mode: "opposite-arc", description: "Opposing sagittal arc compared with dorsiflexion." },
  },
  "shoulder-external-rotation": {
    kind: "shoulder-external-rotation",
    slug: "shoulder-external-rotation",
    label: "Arm rotates outward",
    shortLabel: "Shoulder external rotation",
    description: "The right upper arm rotates outward (laterally) around the humerus long axis at the shoulder.",
    movementNote: "Draft simplified axial rotation of the upper-arm segment; scapula and elbow position are fixed.",
    preferredView: "front",
    activeJoint: "shoulder",
    jointLabel: "Right glenohumeral (shoulder) joint",
    plane: "Transverse plane",
    axis: "Longitudinal axis of humerus (approx.)",
    primaryMuscles: ["infraspinatus", "teres-minor"],
    highlightStructureIds: [rightMuscle("infraspinatus"), rightMuscle("teres-minor")],
    startLabel: "Neutral rotation",
    endLabel: "Externally rotated",
    draftRangeLabel: "Draft visual arc ≈ 60° (not a measured norm)",
    limitation: "Simplified single-segment rotation; glenohumeral arthrokinematics and scapular motion not modeled.",
    compare: { opposingSlug: "shoulder-internal-rotation", opposingName: "Shoulder internal rotation", label: "Internal rotation", mode: "opposing", description: "Opposing axial rotation direction (draft)." },
  },
  "shoulder-internal-rotation": {
    kind: "shoulder-internal-rotation",
    slug: "shoulder-internal-rotation",
    label: "Arm rotates inward",
    shortLabel: "Shoulder internal rotation",
    description: "The right upper arm rotates inward (medially) around the humerus long axis at the shoulder.",
    movementNote: "Draft simplified axial rotation of the upper-arm segment; scapula and elbow position are fixed.",
    preferredView: "front",
    activeJoint: "shoulder",
    jointLabel: "Right glenohumeral (shoulder) joint",
    plane: "Transverse plane",
    axis: "Longitudinal axis of humerus (approx.)",
    primaryMuscles: ["subscapularis", "pectoralis-major", "latissimus-dorsi"],
    highlightStructureIds: [rightMuscle("subscapularis"), rightMuscle("pectoralis-major"), rightMuscle("latissimus-dorsi")],
    startLabel: "Neutral rotation",
    endLabel: "Internally rotated",
    draftRangeLabel: "Draft visual arc ≈ 60° (not a measured norm)",
    limitation: "Simplified single-segment rotation; glenohumeral arthrokinematics and scapular motion not modeled.",
    compare: { opposingSlug: "shoulder-external-rotation", opposingName: "Shoulder external rotation", label: "External rotation", mode: "opposing", description: "Opposing axial rotation direction (draft)." },
  },
  "hip-internal-rotation": {
    kind: "hip-internal-rotation",
    slug: "hip-internal-rotation",
    label: "Thigh rotates inward",
    shortLabel: "Hip internal rotation",
    description: "The right thigh rotates inward around the femur long axis at the hip (draft approximation).",
    movementNote: "Draft simplified axial rotation of the thigh segment; pelvis fixed.",
    preferredView: "front",
    activeJoint: "hip",
    jointLabel: "Right hip joint",
    plane: "Transverse plane",
    axis: "Longitudinal axis of femur (approx.)",
    primaryMuscles: ["gluteus-medius", "tensor-fasciae-latae"],
    highlightStructureIds: [rightMuscle("gluteus-medius"), rightMuscle("tensor-fasciae-latae")],
    startLabel: "Neutral rotation",
    endLabel: "Internally rotated",
    draftRangeLabel: "Draft visual arc ≈ 30° (not a measured norm)",
    limitation: "Simplified single-segment rotation; pelvic motion and deep rotators not modeled.",
    compare: { opposingSlug: "hip-external-rotation", opposingName: "Hip external rotation", label: "External rotation", mode: "opposing", description: "Opposing axial rotation direction (draft)." },
  },
  "hip-external-rotation": {
    kind: "hip-external-rotation",
    slug: "hip-external-rotation",
    label: "Thigh rotates outward",
    shortLabel: "Hip external rotation",
    description: "The right thigh rotates outward around the femur long axis at the hip (draft approximation).",
    movementNote: "Draft simplified axial rotation of the thigh segment; pelvis fixed.",
    preferredView: "front",
    activeJoint: "hip",
    jointLabel: "Right hip joint",
    plane: "Transverse plane",
    axis: "Longitudinal axis of femur (approx.)",
    primaryMuscles: ["gluteus-maximus"],
    highlightStructureIds: [rightMuscle("gluteus-maximus")],
    startLabel: "Neutral rotation",
    endLabel: "Externally rotated",
    draftRangeLabel: "Draft visual arc ≈ 35° (not a measured norm)",
    limitation: "Simplified single-segment rotation; deep external rotators not in curated highlight set.",
    compare: { opposingSlug: "hip-internal-rotation", opposingName: "Hip internal rotation", label: "Internal rotation", mode: "opposing", description: "Opposing axial rotation direction (draft)." },
  },
  "neck-flexion": {
    kind: "neck-flexion",
    slug: "neck-flexion",
    label: "Neck bends forward",
    shortLabel: "Neck flexion",
    description: "The head and cervical region tilt forward in the sagittal plane (draft rigid-segment).",
    movementNote: "Draft simplified neck pivot; skull and cervical spine move as one segment. Deep neck flexors not in curated highlight set.",
    preferredView: "side",
    activeJoint: "neck",
    jointLabel: "Cervical spine (draft pivot)",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["sternocleidomastoid"] as unknown as string[],
    highlightStructureIds: [rightMuscle("trapezius")],
    startLabel: "Neutral neck",
    endLabel: "Neck flexed",
    draftRangeLabel: "Draft visual arc ≈ 35° (not a measured norm)",
    limitation: "Simplified single-pivot neck; no segmental cervical motion, no deep flexor model. Highlight uses nearby trapezius region only (draft).",
    compare: { opposingSlug: "neck-extension", opposingName: "Neck extension", label: "Extension", mode: "opposite-arc", description: "Opposing sagittal arc (draft)." },
  },
  "neck-extension": {
    kind: "neck-extension",
    slug: "neck-extension",
    label: "Neck bends backward",
    shortLabel: "Neck extension",
    description: "The head and cervical region tilt backward in the sagittal plane (draft rigid-segment).",
    movementNote: "Draft simplified neck pivot; skull and cervical spine move as one segment.",
    preferredView: "side",
    activeJoint: "neck",
    jointLabel: "Cervical spine (draft pivot)",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["trapezius"],
    highlightStructureIds: [rightMuscle("trapezius")],
    startLabel: "Neutral neck",
    endLabel: "Neck extended",
    draftRangeLabel: "Draft visual arc ≈ 35° (not a measured norm)",
    limitation: "Simplified single-pivot neck; no segmental cervical motion or deep extensor modeling.",
    compare: { opposingSlug: "neck-flexion", opposingName: "Neck flexion", label: "Flexion", mode: "opposite-arc", description: "Opposing sagittal arc (draft)." },
  },
  "trunk-flexion": {
    kind: "trunk-flexion",
    slug: "trunk-flexion",
    label: "Trunk bends forward",
    shortLabel: "Trunk flexion",
    description: "The trunk bends forward in the sagittal plane (draft rigid-segment).",
    movementNote: "Draft simplified spine pivot; thoracic/lumbar regions move as one segment.",
    preferredView: "side",
    activeJoint: "spine",
    jointLabel: "Thoracolumbar spine (draft pivot)",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["rectus-abdominis", "external-oblique"],
    highlightStructureIds: [rightMuscle("rectus-abdominis"), rightMuscle("external-oblique")],
    startLabel: "Upright trunk",
    endLabel: "Trunk flexed",
    draftRangeLabel: "Draft visual arc ≈ 30° (not a measured norm)",
    limitation: "Simplified single-pivot trunk; no segmental spinal motion or pelvic contribution modeled.",
    compare: { opposingSlug: "trunk-extension", opposingName: "Trunk extension", label: "Extension", mode: "opposite-arc", description: "Opposing sagittal arc (draft)." },
  },
  "trunk-lateral-flexion": {
    kind: "trunk-lateral-flexion",
    slug: "trunk-lateral-flexion",
    label: "Trunk bends sideways",
    shortLabel: "Trunk lateral flexion",
    description: "The trunk bends to the side in the frontal plane (draft rigid-segment).",
    movementNote: "Draft simplified spine pivot; lateral bend shown as one segment.",
    preferredView: "front",
    activeJoint: "spine",
    jointLabel: "Thoracolumbar spine (draft pivot)",
    plane: "Frontal (coronal) plane",
    axis: "Anteroposterior axis",
    primaryMuscles: ["external-oblique"],
    highlightStructureIds: [rightMuscle("external-oblique")],
    startLabel: "Upright trunk",
    endLabel: "Laterally flexed",
    draftRangeLabel: "Draft visual arc ≈ 20° (not a measured norm)",
    limitation: "Simplified single-pivot trunk; no segmental or pelvic contribution modeled.",
    compare: { opposingSlug: "trunk-lateral-flexion", opposingName: "Return to neutral", label: "Return", mode: "reverse", description: "Reverse-phase return to neutral (draft)." },
  },
  "foot-inversion": {
    kind: "foot-inversion",
    slug: "foot-inversion",
    label: "Sole turns inward",
    shortLabel: "Foot inversion",
    description: "The foot turns so the sole faces medially (draft approximation at ankle/foot segment).",
    movementNote: "Draft simplified foot rotation; subtalar joint not modeled separately.",
    preferredView: "front",
    activeJoint: "ankle",
    jointLabel: "Right ankle/foot (draft)",
    plane: "Frontal plane (approx.)",
    axis: "Anteroposterior axis (approx.)",
    primaryMuscles: ["tibialis-anterior"],
    highlightStructureIds: [rightMuscle("tibialis-anterior")],
    startLabel: "Neutral foot",
    endLabel: "Inverted foot",
    draftRangeLabel: "Draft visual arc ≈ 20° (not a measured norm)",
    limitation: "Simplified single-segment rotation; subtalar/midtarsal contributions not modeled.",
    compare: { opposingSlug: "foot-eversion", opposingName: "Foot eversion", label: "Eversion", mode: "reverse", description: "Opposing direction shown as reverse arc (draft)." },
  },
  "hip-adduction": {
    kind: "hip-adduction",
    slug: "hip-adduction",
    label: "Thigh moves inward",
    shortLabel: "Hip adduction",
    description: "The thigh moves toward the body's midline at the hip (draft).",
    movementNote: "Draft simplified hip rotation from an abducted start; pelvis not modeled separately.",
    preferredView: "front",
    activeJoint: "hip",
    jointLabel: "Right hip (draft)",
    plane: "Frontal (coronal) plane",
    axis: "Anteroposterior axis",
    primaryMuscles: ["gluteus-maximus"],
    highlightStructureIds: [rightMuscle("gluteus-maximus")],
    startLabel: "Leg abducted",
    endLabel: "Leg adducted",
    draftRangeLabel: "Draft visual arc ≈ 20° (not a measured norm)",
    limitation: "Simplified single-axis hip motion; no pelvic tilt or contralateral compensation modeled.",
    compare: { opposingSlug: "hip-abduction", opposingName: "Hip abduction", label: "Abduction", mode: "reverse", description: "Opposing hip motion shown as reverse arc (draft)." },
  },
  "foot-eversion": {
    kind: "foot-eversion",
    slug: "foot-eversion",
    label: "Sole turns outward",
    shortLabel: "Foot eversion",
    description: "The foot turns so the sole faces laterally (draft approximation at ankle/foot segment).",
    movementNote: "Draft simplified foot rotation; subtalar joint not modeled separately.",
    preferredView: "front",
    activeJoint: "ankle",
    jointLabel: "Right ankle/foot (draft)",
    plane: "Frontal plane (approx.)",
    axis: "Anteroposterior axis (approx.)",
    primaryMuscles: ["soleus"],
    highlightStructureIds: [rightMuscle("soleus")],
    startLabel: "Neutral foot",
    endLabel: "Everted foot",
    draftRangeLabel: "Draft visual arc ≈ 15° (not a measured norm)",
    limitation: "Simplified single-segment rotation; subtalar/midtarsal contributions not modeled.",
    compare: { opposingSlug: "foot-inversion", opposingName: "Foot inversion", label: "Inversion", mode: "reverse", description: "Opposing direction shown as reverse arc (draft)." },
  },
  "trunk-extension": {
    kind: "trunk-extension",
    slug: "trunk-extension",
    label: "Trunk straightens/extends",
    shortLabel: "Trunk extension",
    description: "The trunk moves posteriorly from a flexed position toward neutral/extension (draft).",
    movementNote: "Draft simplified spine pivot; shown as return from flexion. Segmental spinal motion not modeled.",
    preferredView: "side",
    activeJoint: "spine",
    jointLabel: "Thoracolumbar spine (draft pivot)",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["latissimus-dorsi"],
    highlightStructureIds: [rightMuscle("latissimus-dorsi")],
    startLabel: "Flexed trunk",
    endLabel: "Extended/upright trunk",
    draftRangeLabel: "Draft visual arc ≈ 30° (not a measured norm)",
    limitation: "Simplified single-pivot spine; no segmental lumbar/thoracic or pelvic motion modeled.",
    compare: { opposingSlug: "trunk-flexion", opposingName: "Trunk flexion", label: "Flexion", mode: "reverse", description: "Opposing trunk motion shown as reverse arc (draft)." },
  },
  "neck-rotation": {
    kind: "neck-rotation",
    slug: "neck-rotation",
    label: "Head turns",
    shortLabel: "Neck rotation",
    description: "The head turns toward one side around the neck (draft).",
    movementNote: "Draft simplified neck pivot; cervical segmental rotation not modeled.",
    preferredView: "front",
    activeJoint: "neck",
    jointLabel: "Cervical spine (draft pivot)",
    plane: "Transverse (horizontal) plane",
    axis: "Vertical axis",
    primaryMuscles: ["sternocleidomastoid"],
    highlightStructureIds: [rightMuscle("sternocleidomastoid")],
    startLabel: "Head neutral",
    endLabel: "Head rotated",
    draftRangeLabel: "Draft visual arc ≈ 35° (not a measured norm)",
    limitation: "Simplified single-pivot rotation; no coupled cervical side-bending modeled.",
    compare: { opposingSlug: "neck-rotation", opposingName: "Return to neutral", label: "Return", mode: "reverse", description: "Reverse-phase return to neutral (draft)." },
  },
  "wrist-flexion": {
    kind: "wrist-flexion",
    slug: "wrist-flexion",
    label: "Palm bends toward forearm",
    shortLabel: "Wrist flexion",
    description: "The hand bends palmward at the wrist (draft).",
    movementNote: "Draft simplified hand segment rotation; carpal motion not modeled.",
    preferredView: "side",
    activeJoint: "wrist",
    jointLabel: "Right wrist (draft)",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["pronator-teres"],
    highlightStructureIds: [rightMuscle("pronator-teres")],
    startLabel: "Neutral wrist",
    endLabel: "Flexed wrist",
    draftRangeLabel: "Draft visual arc ≈ 40° (not a measured norm)",
    limitation: "Simplified single-segment hand motion; carpal bones not individually animated.",
    compare: { opposingSlug: "wrist-extension", opposingName: "Wrist extension", label: "Extension", mode: "reverse", description: "Opposing wrist motion shown as reverse arc (draft)." },
  },
  "wrist-extension": {
    kind: "wrist-extension",
    slug: "wrist-extension",
    label: "Back of hand bends toward forearm",
    shortLabel: "Wrist extension",
    description: "The hand bends dorsally at the wrist (draft).",
    movementNote: "Draft simplified hand segment rotation; carpal motion not modeled.",
    preferredView: "side",
    activeJoint: "wrist",
    jointLabel: "Right wrist (draft)",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["supinator"],
    highlightStructureIds: [rightMuscle("supinator")],
    startLabel: "Neutral wrist",
    endLabel: "Extended wrist",
    draftRangeLabel: "Draft visual arc ≈ 35° (not a measured norm)",
    limitation: "Simplified single-segment hand motion; carpal bones not individually animated.",
    compare: { opposingSlug: "wrist-flexion", opposingName: "Wrist flexion", label: "Flexion", mode: "reverse", description: "Opposing wrist motion shown as reverse arc (draft)." },
  },
  "radial-deviation": {
    kind: "radial-deviation",
    slug: "radial-deviation",
    label: "Hand deviates toward thumb side",
    shortLabel: "Radial deviation",
    description: "The hand moves toward the radial (thumb) side at the wrist (draft).",
    movementNote: "Draft simplified hand segment tilt; carpal motion not modeled.",
    preferredView: "front",
    activeJoint: "wrist",
    jointLabel: "Right wrist (draft)",
    plane: "Frontal (coronal) plane",
    axis: "Anteroposterior axis",
    primaryMuscles: ["pronator-teres"],
    highlightStructureIds: [rightMuscle("pronator-teres")],
    startLabel: "Neutral wrist",
    endLabel: "Radially deviated",
    draftRangeLabel: "Draft visual arc ≈ 15° (not a measured norm)",
    limitation: "Simplified single-segment tilt; carpal contributions not modeled.",
    compare: { opposingSlug: "ulnar-deviation", opposingName: "Ulnar deviation", label: "Ulnar deviation", mode: "reverse", description: "Opposing wrist deviation shown as reverse arc (draft)." },
  },
  "ulnar-deviation": {
    kind: "ulnar-deviation",
    slug: "ulnar-deviation",
    label: "Hand deviates toward little-finger side",
    shortLabel: "Ulnar deviation",
    description: "The hand moves toward the ulnar (little-finger) side at the wrist (draft).",
    movementNote: "Draft simplified hand segment tilt; carpal motion not modeled.",
    preferredView: "front",
    activeJoint: "wrist",
    jointLabel: "Right wrist (draft)",
    plane: "Frontal (coronal) plane",
    axis: "Anteroposterior axis",
    primaryMuscles: ["supinator"],
    highlightStructureIds: [rightMuscle("supinator")],
    startLabel: "Neutral wrist",
    endLabel: "Ulnarly deviated",
    draftRangeLabel: "Draft visual arc ≈ 20° (not a measured norm)",
    limitation: "Simplified single-segment tilt; carpal contributions not modeled.",
    compare: { opposingSlug: "radial-deviation", opposingName: "Radial deviation", label: "Radial deviation", mode: "reverse", description: "Opposing wrist deviation shown as reverse arc (draft)." },
  },
  "finger-flexion": {
    kind: "finger-flexion",
    slug: "finger-flexion",
    label: "Fingers bend",
    shortLabel: "Finger flexion",
    description: "The fingers bend toward the palm (draft grouped motion).",
    movementNote: "Draft simplified grouped finger segment; individual finger joints not modeled.",
    preferredView: "side",
    activeJoint: "wrist",
    jointLabel: "Right hand/fingers (draft)",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["pronator-teres"],
    highlightStructureIds: [rightMuscle("pronator-teres")],
    startLabel: "Fingers extended",
    endLabel: "Fingers flexed",
    draftRangeLabel: "Draft visual arc ≈ 45° (not a measured norm)",
    limitation: "Grouped finger segment only; no individual MCP/PIP/DIP joint motion.",
    compare: { opposingSlug: "finger-extension", opposingName: "Finger extension", label: "Extension", mode: "reverse", description: "Opposing finger motion shown as reverse arc (draft)." },
  },
  "finger-extension": {
    kind: "finger-extension",
    slug: "finger-extension",
    label: "Fingers straighten",
    shortLabel: "Finger extension",
    description: "The fingers straighten from a flexed position (draft grouped motion).",
    movementNote: "Draft simplified grouped finger segment; individual finger joints not modeled.",
    preferredView: "side",
    activeJoint: "wrist",
    jointLabel: "Right hand/fingers (draft)",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["supinator"],
    highlightStructureIds: [rightMuscle("supinator")],
    startLabel: "Fingers flexed",
    endLabel: "Fingers extended",
    draftRangeLabel: "Draft visual arc ≈ 45° (not a measured norm)",
    limitation: "Grouped finger segment only; no individual MCP/PIP/DIP joint motion.",
    compare: { opposingSlug: "finger-flexion", opposingName: "Finger flexion", label: "Flexion", mode: "reverse", description: "Opposing finger motion shown as reverse arc (draft)." },
  },
  "thumb-abduction": {
    kind: "thumb-abduction",
    slug: "thumb-abduction",
    label: "Thumb moves away from palm",
    shortLabel: "Thumb abduction",
    description: "The thumb moves away from the palm plane (draft approximation).",
    movementNote: "Draft approximation using hand/finger segment; thumb CMC joint not modeled separately.",
    preferredView: "front",
    activeJoint: "wrist",
    jointLabel: "Right thumb/hand (draft approximation)",
    plane: "Sagittal plane relative to thumb (approx.)",
    axis: "Mediolateral axis (approx.)",
    primaryMuscles: ["supinator"],
    highlightStructureIds: [rightMuscle("supinator")],
    startLabel: "Thumb near palm",
    endLabel: "Thumb abducted",
    draftRangeLabel: "Draft visual arc ≈ 20° (not a measured norm)",
    limitation: "Thumb-specific CMC/MCP joints not modeled; shown as coarse hand-segment approximation.",
    compare: { opposingSlug: "thumb-opposition", opposingName: "Thumb opposition", label: "Opposition", mode: "reverse", description: "Related thumb motion shown as reverse arc (draft approximation)." },
  },
  "thumb-opposition": {
    kind: "thumb-opposition",
    slug: "thumb-opposition",
    label: "Thumb moves across palm",
    shortLabel: "Thumb opposition",
    description: "The thumb moves across the palm toward other fingers (draft approximation).",
    movementNote: "Draft approximation using hand/finger segment; thumb CMC opposition not modeled separately.",
    preferredView: "front",
    activeJoint: "wrist",
    jointLabel: "Right thumb/hand (draft approximation)",
    plane: "Multi-planar (approx.)",
    axis: "Combined (approx.)",
    primaryMuscles: ["pronator-teres"],
    highlightStructureIds: [rightMuscle("pronator-teres")],
    startLabel: "Thumb neutral",
    endLabel: "Thumb opposed",
    draftRangeLabel: "Draft visual arc ≈ 20° (not a measured norm)",
    limitation: "Thumb-specific CMC opposition not modeled; shown as coarse hand-segment approximation.",
    compare: { opposingSlug: "thumb-abduction", opposingName: "Thumb abduction", label: "Abduction", mode: "reverse", description: "Related thumb motion shown as reverse arc (draft approximation)." },
  },
  "scapular-elevation": {
    kind: "scapular-elevation",
    slug: "scapular-elevation",
    label: "Shoulder blade lifts",
    shortLabel: "Scapular elevation",
    description: "The scapula lifts upward (draft).",
    movementNote: "Draft simplified scapula segment translation/rotation cue; scapulothoracic motion is complex.",
    preferredView: "posterior",
    activeJoint: "shoulder",
    jointLabel: "Right scapula (draft)",
    plane: "Frontal plane (approx.)",
    axis: "N/A (translation-dominant, approximated)",
    primaryMuscles: ["trapezius"],
    highlightStructureIds: [rightMuscle("trapezius")],
    startLabel: "Neutral scapula",
    endLabel: "Elevated scapula",
    draftRangeLabel: "Draft visual arc (not a measured norm)",
    limitation: "Scapulothoracic glide approximated with simple segment motion; not anatomically complete.",
    compare: { opposingSlug: "scapular-depression", opposingName: "Scapular depression", label: "Depression", mode: "reverse", description: "Opposing scapular motion shown as reverse arc (draft)." },
  },
  "scapular-depression": {
    kind: "scapular-depression",
    slug: "scapular-depression",
    label: "Shoulder blade lowers",
    shortLabel: "Scapular depression",
    description: "The scapula moves downward (draft).",
    movementNote: "Draft simplified scapula segment motion; scapulothoracic motion is complex.",
    preferredView: "posterior",
    activeJoint: "shoulder",
    jointLabel: "Right scapula (draft)",
    plane: "Frontal plane (approx.)",
    axis: "N/A (translation-dominant, approximated)",
    primaryMuscles: ["latissimus-dorsi"],
    highlightStructureIds: [rightMuscle("latissimus-dorsi")],
    startLabel: "Neutral scapula",
    endLabel: "Depressed scapula",
    draftRangeLabel: "Draft visual arc (not a measured norm)",
    limitation: "Scapulothoracic glide approximated with simple segment motion; not anatomically complete.",
    compare: { opposingSlug: "scapular-elevation", opposingName: "Scapular elevation", label: "Elevation", mode: "reverse", description: "Opposing scapular motion shown as reverse arc (draft)." },
  },
  "scapular-protraction": {
    kind: "scapular-protraction",
    slug: "scapular-protraction",
    label: "Shoulder blade moves forward",
    shortLabel: "Scapular protraction",
    description: "The scapula moves forward around the rib cage (draft).",
    movementNote: "Draft simplified scapula segment motion; scapulothoracic motion is complex.",
    preferredView: "side",
    activeJoint: "shoulder",
    jointLabel: "Right scapula (draft)",
    plane: "Transverse plane (approx.)",
    axis: "Vertical axis (approx.)",
    primaryMuscles: ["serratus-anterior"],
    highlightStructureIds: [rightMuscle("serratus-anterior")],
    startLabel: "Neutral scapula",
    endLabel: "Protracted scapula",
    draftRangeLabel: "Draft visual arc (not a measured norm)",
    limitation: "Scapulothoracic glide approximated with simple segment motion; not anatomically complete.",
    compare: { opposingSlug: "scapular-retraction", opposingName: "Scapular retraction", label: "Retraction", mode: "reverse", description: "Opposing scapular motion shown as reverse arc (draft)." },
  },
  "scapular-retraction": {
    kind: "scapular-retraction",
    slug: "scapular-retraction",
    label: "Shoulder blade moves backward",
    shortLabel: "Scapular retraction",
    description: "The scapula moves backward toward the spine (draft).",
    movementNote: "Draft simplified scapula segment motion; scapulothoracic motion is complex.",
    preferredView: "posterior",
    activeJoint: "shoulder",
    jointLabel: "Right scapula (draft)",
    plane: "Transverse plane (approx.)",
    axis: "Vertical axis (approx.)",
    primaryMuscles: ["trapezius"],
    highlightStructureIds: [rightMuscle("trapezius")],
    startLabel: "Neutral scapula",
    endLabel: "Retracted scapula",
    draftRangeLabel: "Draft visual arc (not a measured norm)",
    limitation: "Scapulothoracic glide approximated with simple segment motion; not anatomically complete.",
    compare: { opposingSlug: "scapular-protraction", opposingName: "Scapular protraction", label: "Protraction", mode: "reverse", description: "Opposing scapular motion shown as reverse arc (draft)." },
  },
  "mandibular-depression": {
    kind: "mandibular-depression",
    slug: "mandibular-depression",
    label: "Mouth opens",
    shortLabel: "Mandibular depression",
    description: "The mandible lowers to open the mouth (draft).",
    movementNote: "Draft simplified jaw hinge rotation; TMJ translation not modeled.",
    preferredView: "side",
    activeJoint: "shoulder",
    jointLabel: "Temporomandibular joint (draft approximation)",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: [],
    highlightStructureIds: ["bone_mandible"],
    startLabel: "Mouth closed",
    endLabel: "Mouth open",
    draftRangeLabel: "Draft visual arc ≈ 15° (not a measured norm)",
    limitation: "Simplified hinge rotation only; TMJ translation/condylar motion not modeled.",
    compare: { opposingSlug: "mandibular-depression", opposingName: "Mouth closing", label: "Close", mode: "reverse", description: "Reverse-phase return (draft)." },
  },  "shoulder-extension": {
    kind: "shoulder-extension",
    slug: "shoulder-extension",
    label: "Arm moves backward",
    shortLabel: "Shoulder extension",
    description: "The arm moves backward at the shoulder from the anatomical position (draft).",
    movementNote: "Draft simplified shoulder segment rotation; scapulothoracic contribution not modeled.",
    preferredView: "side",
    activeJoint: "shoulder",
    jointLabel: "Right shoulder (draft)",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["latissimus-dorsi"],
    highlightStructureIds: [rightMuscle("latissimus-dorsi")],
    startLabel: "Arm at side",
    endLabel: "Arm extended backward",
    draftRangeLabel: "Draft visual arc ≈ 40 (not a measured norm)",
    limitation: "Simplified single-segment arc; scapular rhythm and soft-tissue motion not modeled.",
    compare: { opposingSlug: "shoulder-flexion", opposingName: "Shoulder flexion", label: "Flexion", mode: "reverse", description: "Opposing motion shown as reverse arc (draft)." },
  },
  "elbow-extension": {
    kind: "elbow-extension",
    slug: "elbow-extension",
    label: "Elbow straightens",
    shortLabel: "Elbow extension",
    description: "The elbow straightens from a flexed position (draft).",
    movementNote: "Draft simplified elbow hinge rotation; forearm rotation fixed in this illustration.",
    preferredView: "side",
    activeJoint: "elbow",
    jointLabel: "Right elbow (draft)",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["triceps-brachii"],
    highlightStructureIds: [rightMuscle("triceps-brachii")],
    startLabel: "Elbow flexed",
    endLabel: "Elbow extended",
    draftRangeLabel: "Draft visual arc ≈ 120 (not a measured norm)",
    limitation: "Simplified hinge segment only; carrying angle and forearm rotation not modeled.",
    compare: { opposingSlug: "elbow-flexion", opposingName: "Elbow flexion", label: "Flexion", mode: "reverse", description: "Opposing motion shown as reverse arc (draft)." },
  },
  "trunk-rotation": {
    kind: "trunk-rotation",
    slug: "trunk-rotation",
    label: "Trunk turns",
    shortLabel: "Trunk rotation",
    description: "The trunk turns around a vertical axis (draft).",
    movementNote: "Draft simplified spine segment rotation; individual vertebral motion not modeled.",
    preferredView: "threeQuarter",
    activeJoint: "spine",
    jointLabel: "Spine (draft)",
    plane: "Transverse plane",
    axis: "Vertical axis",
    primaryMuscles: ["external-oblique"],
    highlightStructureIds: [rightMuscle("external-oblique")],
    startLabel: "Trunk facing forward",
    endLabel: "Trunk rotated",
    draftRangeLabel: "Draft visual arc ≈ 30 (not a measured norm)",
    limitation: "Pelvis held fixed in this draft; coupled spinal motion not modeled.",
    compare: { opposingSlug: "trunk-rotation", opposingName: "Trunk rotation (return)", label: "Return", mode: "reverse", description: "Opposing motion shown as reverse arc (draft)." },
  },
  "finger-abduction": {
    kind: "finger-abduction",
    slug: "finger-abduction",
    label: "Fingers spread",
    shortLabel: "Finger abduction",
    description: "The fingers spread apart at the knuckle joints (draft grouped motion).",
    movementNote: "Draft simplified grouped finger segment spread cue; individual MCP joints not modeled.",
    preferredView: "front",
    activeJoint: "wrist",
    jointLabel: "Right hand/fingers (draft)",
    plane: "Frontal plane",
    axis: "Anteroposterior axis",
    primaryMuscles: ["pronator-teres"],
    highlightStructureIds: [rightMuscle("pronator-teres")],
    startLabel: "Fingers together",
    endLabel: "Fingers spread",
    draftRangeLabel: "Draft visual arc ≈ 15 (not a measured norm)",
    limitation: "Grouped segment cue only; intrinsic hand muscles are not in the curated atlas.",
    compare: { opposingSlug: "finger-adduction", opposingName: "Finger adduction", label: "Adduction", mode: "reverse", description: "Opposing motion shown as reverse arc (draft)." },
  },
  "finger-adduction": {
    kind: "finger-adduction",
    slug: "finger-adduction",
    label: "Fingers come together",
    shortLabel: "Finger adduction",
    description: "The fingers come back together at the knuckle joints (draft grouped motion).",
    movementNote: "Draft simplified grouped finger segment cue; individual MCP joints not modeled.",
    preferredView: "front",
    activeJoint: "wrist",
    jointLabel: "Right hand/fingers (draft)",
    plane: "Frontal plane",
    axis: "Anteroposterior axis",
    primaryMuscles: ["supinator"],
    highlightStructureIds: [rightMuscle("supinator")],
    startLabel: "Fingers spread",
    endLabel: "Fingers together",
    draftRangeLabel: "Draft visual arc ≈ 15 (not a measured norm)",
    limitation: "Grouped segment cue only; intrinsic hand muscles are not in the curated atlas.",
    compare: { opposingSlug: "finger-abduction", opposingName: "Finger abduction", label: "Abduction", mode: "reverse", description: "Opposing motion shown as reverse arc (draft)." },
  },
  "thumb-flexion": {
    kind: "thumb-flexion",
    slug: "thumb-flexion",
    label: "Thumb bends",
    shortLabel: "Thumb flexion",
    description: "The thumb bends toward the palm (draft approximation).",
    movementNote: "Draft approximation using hand/finger segment; thumb joints not modeled separately.",
    preferredView: "side",
    activeJoint: "wrist",
    jointLabel: "Right thumb/hand (draft approximation)",
    plane: "Sagittal plane relative to thumb (approx.)",
    axis: "Mediolateral axis (approx.)",
    primaryMuscles: ["pronator-teres"],
    highlightStructureIds: [rightMuscle("pronator-teres")],
    startLabel: "Thumb neutral",
    endLabel: "Thumb flexed",
    draftRangeLabel: "Draft visual arc ≈ 25 (not a measured norm)",
    limitation: "Thumb-specific CMC/MCP joints not modeled; coarse hand-segment approximation.",
    compare: { opposingSlug: "thumb-extension", opposingName: "Thumb extension", label: "Extension", mode: "reverse", description: "Opposing motion shown as reverse arc (draft)." },
  },
  "thumb-extension": {
    kind: "thumb-extension",
    slug: "thumb-extension",
    label: "Thumb straightens",
    shortLabel: "Thumb extension",
    description: "The thumb straightens from a flexed position (draft approximation).",
    movementNote: "Draft approximation using hand/finger segment; thumb joints not modeled separately.",
    preferredView: "side",
    activeJoint: "wrist",
    jointLabel: "Right thumb/hand (draft approximation)",
    plane: "Sagittal plane relative to thumb (approx.)",
    axis: "Mediolateral axis (approx.)",
    primaryMuscles: ["supinator"],
    highlightStructureIds: [rightMuscle("supinator")],
    startLabel: "Thumb flexed",
    endLabel: "Thumb extended",
    draftRangeLabel: "Draft visual arc ≈ 25 (not a measured norm)",
    limitation: "Thumb-specific CMC/MCP joints not modeled; coarse hand-segment approximation.",
    compare: { opposingSlug: "thumb-flexion", opposingName: "Thumb flexion", label: "Flexion", mode: "reverse", description: "Opposing motion shown as reverse arc (draft)." },
  },
  "thumb-adduction": {
    kind: "thumb-adduction",
    slug: "thumb-adduction",
    label: "Thumb moves toward palm",
    shortLabel: "Thumb adduction",
    description: "The thumb moves toward the index-finger side of the palm (draft approximation).",
    movementNote: "Draft approximation using hand/finger segment; thumb joints not modeled separately.",
    preferredView: "front",
    activeJoint: "wrist",
    jointLabel: "Right thumb/hand (draft approximation)",
    plane: "Frontal plane relative to thumb (approx.)",
    axis: "Anteroposterior axis (approx.)",
    primaryMuscles: ["pronator-teres"],
    highlightStructureIds: [rightMuscle("pronator-teres")],
    startLabel: "Thumb abducted",
    endLabel: "Thumb adducted",
    draftRangeLabel: "Draft visual arc ≈ 15 (not a measured norm)",
    limitation: "Thumb-specific joints not modeled; coarse hand-segment approximation.",
    compare: { opposingSlug: "thumb-abduction", opposingName: "Thumb abduction", label: "Abduction", mode: "reverse", description: "Opposing motion shown as reverse arc (draft)." },
  },
  "toe-flexion": {
    kind: "toe-flexion",
    slug: "toe-flexion",
    label: "Toes bend down",
    shortLabel: "Toe flexion",
    description: "The toes bend downward at the toe joints (draft approximation).",
    movementNote: "Draft approximation using the ankle/foot segment; individual toe joints not modeled.",
    preferredView: "side",
    activeJoint: "ankle",
    jointLabel: "Right foot/toes (draft approximation)",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["gastrocnemius"],
    highlightStructureIds: [rightMuscle("gastrocnemius")],
    startLabel: "Toes neutral",
    endLabel: "Toes flexed",
    draftRangeLabel: "Draft visual arc ≈ 20 (not a measured norm)",
    limitation: "Toe segments are not individually rigged; shown as a small foot-segment cue.",
    compare: { opposingSlug: "toe-extension", opposingName: "Toe extension", label: "Extension", mode: "reverse", description: "Opposing motion shown as reverse arc (draft)." },
  },
  "toe-extension": {
    kind: "toe-extension",
    slug: "toe-extension",
    label: "Toes bend up",
    shortLabel: "Toe extension",
    description: "The toes straighten upward at the toe joints (draft approximation).",
    movementNote: "Draft approximation using the ankle/foot segment; individual toe joints not modeled.",
    preferredView: "side",
    activeJoint: "ankle",
    jointLabel: "Right foot/toes (draft approximation)",
    plane: "Sagittal plane",
    axis: "Mediolateral axis",
    primaryMuscles: ["tibialis-anterior"],
    highlightStructureIds: [rightMuscle("tibialis-anterior")],
    startLabel: "Toes neutral",
    endLabel: "Toes extended",
    draftRangeLabel: "Draft visual arc ≈ 20 (not a measured norm)",
    limitation: "Toe segments are not individually rigged; shown as a small foot-segment cue.",
    compare: { opposingSlug: "toe-flexion", opposingName: "Toe flexion", label: "Flexion", mode: "reverse", description: "Opposing motion shown as reverse arc (draft)." },
  },
  "scapular-upward-rotation": {
    kind: "scapular-upward-rotation",
    slug: "scapular-upward-rotation",
    label: "Shoulder blade rotates up",
    shortLabel: "Scapular upward rotation",
    description: "The scapula rotates so its lower angle moves laterally and upward (draft).",
    movementNote: "Draft simplified scapula segment rotation cue; scapulothoracic motion is complex.",
    preferredView: "posterior",
    activeJoint: "shoulder",
    jointLabel: "Right scapula (draft)",
    plane: "Frontal plane (approx.)",
    axis: "Anteroposterior axis (approx.)",
    primaryMuscles: ["serratus-anterior"],
    highlightStructureIds: [rightMuscle("serratus-anterior")],
    startLabel: "Neutral scapula",
    endLabel: "Upward rotation",
    draftRangeLabel: "Draft visual arc ≈ 20 (not a measured norm)",
    limitation: "Scapulothoracic glide approximated with simple segment motion; not anatomically complete.",
    compare: { opposingSlug: "scapular-downward-rotation", opposingName: "Scapular downward rotation", label: "Downward rotation", mode: "reverse", description: "Opposing motion shown as reverse arc (draft)." },
  },
  "scapular-downward-rotation": {
    kind: "scapular-downward-rotation",
    slug: "scapular-downward-rotation",
    label: "Shoulder blade rotates down",
    shortLabel: "Scapular downward rotation",
    description: "The scapula rotates so its lower angle moves medially and downward (draft).",
    movementNote: "Draft simplified scapula segment rotation cue; scapulothoracic motion is complex.",
    preferredView: "posterior",
    activeJoint: "shoulder",
    jointLabel: "Right scapula (draft)",
    plane: "Frontal plane (approx.)",
    axis: "Anteroposterior axis (approx.)",
    primaryMuscles: ["rhomboid-major"],
    highlightStructureIds: [rightMuscle("rhomboid-major")],
    startLabel: "Neutral scapula",
    endLabel: "Downward rotation",
    draftRangeLabel: "Draft visual arc ≈ 15 (not a measured norm)",
    limitation: "Scapulothoracic glide approximated with simple segment motion; not anatomically complete.",
    compare: { opposingSlug: "scapular-upward-rotation", opposingName: "Scapular upward rotation", label: "Upward rotation", mode: "reverse", description: "Opposing motion shown as reverse arc (draft)." },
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
    neck: [...REST_POSE.neck],
    spine: [...REST_POSE.spine],
    jaw: [...REST_POSE.jaw],
    scapula: [...REST_POSE.scapula],
    shoulder: [...REST_POSE.shoulder],
    elbow: [...REST_POSE.elbow],
    forearmTwist: [...REST_POSE.forearmTwist],
    hand: [...REST_POSE.hand],
    fingers: [...REST_POSE.fingers],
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
    case "shoulder-adduction":
      pose.shoulder = [0, 0, -(1 - p) * 1.66];
      break;
    case "hip-abduction":
      pose.hip = [0, 0, -p * 0.62];
      break;
    case "hip-extension":
      pose.hip = [p * 0.35, 0, 0];
      break;
    case "knee-flexion":
      pose.knee = [p * 1.32, 0, 0];
      break;
    case "ankle-plantarflexion":
      pose.ankle = [p * 0.5, 0, 0];
      break;
    case "shoulder-external-rotation":
      pose.shoulder = [0, -p * 1.05, 0];
      break;
    case "shoulder-internal-rotation":
      pose.shoulder = [0, p * 1.05, 0];
      break;
    case "hip-internal-rotation":
      pose.hip = [0, p * 0.52, 0];
      break;
    case "hip-external-rotation":
      pose.hip = [0, -p * 0.62, 0];
      break;
    case "neck-flexion":
      pose.neck = [p * 0.6, 0, 0];
      break;
    case "neck-extension":
      pose.neck = [-p * 0.6, 0, 0];
      break;
    case "trunk-flexion":
      pose.spine = [p * 0.45, 0, 0];
      break;
    case "trunk-lateral-flexion":
      pose.spine = [0, 0, p * 0.3];
      break;
    case "foot-inversion":
      pose.ankle = [0, 0, p * 0.35];
      break;
    case "hip-adduction":
      // start abducted, move toward/adducted past neutral (draft)
      pose.hip = [0, 0, -(1 - p) * 0.52];
      break;
    case "foot-eversion":
      pose.ankle = [0, 0, -p * 0.28];
      break;
    case "trunk-extension":
      // from flexed to upright/neutral (draft)
      pose.spine = [(1 - p) * 0.45, 0, 0];
      break;
    case "neck-rotation":
      pose.neck = [0, p * 0.55, 0];
      break;
    case "wrist-flexion":
      pose.hand = [-p * 0.7, 0, 0];
      break;
    case "wrist-extension":
      pose.hand = [p * 0.6, 0, 0];
      break;
    case "radial-deviation":
      pose.hand = [0, 0, -p * 0.26];
      break;
    case "ulnar-deviation":
      pose.hand = [0, 0, p * 0.35];
      break;
    case "finger-flexion":
      pose.fingers = [-p * 0.8, 0, 0];
      break;
    case "finger-extension":
      pose.fingers = [(1 - p) * 0.8, 0, 0];
      break;
    case "thumb-abduction":
      // draft approximation: slight hand/fingers opening cue
      pose.hand = [0, 0, -p * 0.15];
      pose.fingers = [p * 0.15, 0, -p * 0.1];
      break;
    case "thumb-opposition":
      // draft approximation: hand/fingers curl across palm cue
      pose.hand = [-p * 0.2, 0, 0];
      pose.fingers = [-p * 0.55, 0, p * 0.15];
      break;
    case "scapular-elevation":
      pose.scapula = [p * 0.12, 0, 0];
      break;
    case "scapular-depression":
      pose.scapula = [-p * 0.1, 0, 0];
      break;
    case "scapular-protraction":
      pose.scapula = [0, p * 0.18, 0];
      break;
    case "scapular-retraction":
      pose.scapula = [0, -p * 0.18, 0];
      break;
    case "shoulder-extension":
      pose.shoulder = [p * 0.65, 0, 0];
      break;
    case "elbow-extension":
      pose.shoulder = [-0.12, 0, 0];
      pose.elbow = [-(1 - p) * 2.0, 0, 0];
      break;
    case "trunk-rotation":
      pose.spine = [0, p * 0.5, 0];
      break;
    case "finger-abduction":
      pose.fingers = [0, 0, -p * 0.2];
      break;
    case "finger-adduction":
      pose.fingers = [0, 0, (1 - p) * 0.2];
      break;
    case "thumb-flexion":
      pose.hand = [-p * 0.25, 0, 0];
      pose.fingers = [-p * 0.3, 0, 0];
      break;
    case "thumb-extension":
      pose.hand = [(1 - p) * 0.2, 0, 0];
      pose.fingers = [(1 - p) * 0.3, 0, 0];
      break;
    case "thumb-adduction":
      pose.hand = [0, 0, p * 0.15];
      pose.fingers = [0, 0, p * 0.1];
      break;
    case "toe-flexion":
      pose.ankle = [p * 0.15, 0, 0];
      break;
    case "toe-extension":
      pose.ankle = [-p * 0.12, 0, 0];
      break;
    case "scapular-upward-rotation":
      pose.scapula = [p * 0.1, 0, p * 0.18];
      break;
    case "scapular-downward-rotation":
      pose.scapula = [-p * 0.08, 0, -p * 0.15];
      break;
    case "mandibular-depression":
      pose.jaw = [p * 0.28, 0, 0];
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
    if (kind === "shoulder-external-rotation") return poseForMotion("shoulder-internal-rotation", p);
    if (kind === "shoulder-internal-rotation") return poseForMotion("shoulder-external-rotation", p);
    if (kind === "hip-internal-rotation") return poseForMotion("hip-external-rotation", p);
    if (kind === "hip-external-rotation") return poseForMotion("hip-internal-rotation", p);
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
    case "hip-extension":
      pose.hip = [-p * 1.0, 0, 0];
      break;
    case "ankle-plantarflexion":
      pose.ankle = [-p * 0.38, 0, 0];
      break;
    case "neck-flexion":
      pose.neck = [-p * 0.6, 0, 0];
      break;
    case "neck-extension":
      pose.neck = [p * 0.6, 0, 0];
      break;
    case "trunk-flexion":
      pose.spine = [-p * 0.25, 0, 0];
      break;
    default:
      return poseForMotion(kind, p);
  }
  return pose;
}
