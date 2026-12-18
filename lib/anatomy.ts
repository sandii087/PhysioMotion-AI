import manifest from "@/public/models/anatomy-manifest.json";

export type StructureType = "bone" | "muscle" | "ligament" | "tendon" | "skin";

export type Vec3 = [number, number, number];

export type AnatomyStructure = {
  id: string;
  type: StructureType;
  name: string;
  region: string;
  side: "right" | "left" | "center";
  triangles: number;
  bbox: { min: Vec3; max: Vec3 };
  description: string;
};

export type ViewerMode =
  | "skeletal"
  | "muscular"
  | "external"
  | "combined"
  | "transparent"
  | "isolate"
  | "joint";

export type CameraView = "front" | "posterior" | "side" | "threeQuarter";

export type JointPresetId =
  | "shoulder-right"
  | "elbow-right"
  | "wrist-right"
  | "hip-right"
  | "knee-right"
  | "ankle-right"
  | "spine";

type RawStructure = {
  id: string;
  type: StructureType;
  name: string;
  region: string;
  side: "right" | "left" | "center";
  triangles: number;
  bbox: { min: number[]; max: number[] };
};

export const ANATOMY_SOURCE = {
  name: "Z-Anatomy human anatomy model (derived from BodyParts3D)",
  repository: "https://github.com/Z-Anatomy/Models-of-human-anatomy",
  zenodo: "https://zenodo.org/records/4953712",
  bodyparts3d: "https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html",
  license: "CC BY-SA 4.0",
  attribution:
    "BodyParts3D — The Database Center for Life Science — CC BY-SA 2.1 Japan; Z-Anatomy — The libre 3D atlas of anatomy — CC BY-SA 4.0.",
  generatedAt: manifest.generatedAt,
  asset: "/models/anatomy.glb",
  totalTriangles: manifest.totalTriangles,
} as const;

export const VIEWER_MODES: Array<{
  id: ViewerMode;
  label: string;
  shortLabel: string;
  description: string;
  available: boolean;
}> = [
  {
    id: "skeletal",
    label: "Skeletal",
    shortLabel: "Skeleton",
    description: "Bones and selected ligaments from the licensed atlas.",
    available: true,
  },
  {
    id: "muscular",
    label: "Muscular",
    shortLabel: "Muscles",
    description: "Curated skeletal muscles and the calcaneal tendon.",
    available: true,
  },
  {
    id: "external",
    label: "External body",
    shortLabel: "Body surface",
    description: "Body-surface regions from the source atlas; subtle patch seams can remain.",
    available: true,
  },
  {
    id: "combined",
    label: "Combined",
    shortLabel: "Bones + muscles",
    description: "Skeleton and muscles shown together for spatial context.",
    available: true,
  },
  {
    id: "transparent",
    label: "Transparent",
    shortLabel: "X-ray layers",
    description: "All curated layers rendered translucent so relationships stay visible.",
    available: true,
  },
  {
    id: "isolate",
    label: "Isolate",
    shortLabel: "Isolate one",
    description: "Show only the selected structure, centered and unobstructed.",
    available: true,
  },
  {
    id: "joint",
    label: "Joint focus",
    shortLabel: "Joint focus",
    description: "Limit the view to one joint region and its local structures.",
    available: true,
  },
];

const MODE_SET = new Set(VIEWER_MODES.filter((mode) => mode.available).map((mode) => mode.id));

/** General study descriptions. Kept deliberately concise and labeled as draft notes. */
const DESCRIPTIONS: Record<string, string> = {
  "bone_skull":
    "The skull houses and protects the brain and forms the bony framework of the face. Sutures join most cranial bones in adults.",
  "bone_mandible": "The lower jaw bone. It forms the temporomandibular joint with the temporal bone and holds the lower teeth.",
  "bone_cervical_spine": "Seven cervical vertebrae (C1–C7) support the head and give the neck most of its mobility.",
  "bone_thoracic_spine": "Twelve thoracic vertebrae (T1–T12) articulate with the ribs and form the posterior wall of the thorax.",
  "bone_lumbar_spine": "Five lumbar vertebrae (L1–L5) carry much of the upper body's load and permit trunk movement.",
  "bone_pelvis": "The bony pelvis links the axial skeleton to the lower limbs and forms a ring of two hip bones, sacrum and coccyx.",
  "bone_sternum": "The breastbone sits in the anterior chest wall and provides attachment for the ribs and clavicles.",
  "bone_ribs": "The ribs and their costal cartilages form the thoracic cage, protecting thoracic organs while allowing chest expansion.",
  "bone_clavicle": "The collarbone connects the upper limb to the trunk at the sternoclavicular joint and braces the shoulder.",
  "bone_scapula": "The shoulder blade glides over the posterior thorax and forms the socket of the glenohumeral joint.",
  "bone_humerus": "The long bone of the upper arm. Its proximal head articulates with the scapula and its distal end forms the elbow.",
  "bone_radius": "The lateral bone of the forearm. It pivots around the ulna during pronation and supination and meets the wrist.",
  "bone_ulna": "The medial bone of the forearm and the main stable hinge partner of the humerus at the elbow.",
  "bone_carpals": "Eight short bones arranged in two rows at the wrist, linking the forearm to the metacarpals.",
  "bone_metacarpals": "Five miniature long bones forming the framework of the palm between the carpals and the fingers.",
  "bone_hand_phalanges": "The finger bones: fourteen phalanges in each hand, arranged as proximal, middle and distal segments (two in the thumb).",
  "bone_femur": "The thigh bone and the longest bone in the body. It transmits load between the hip and the knee.",
  "bone_patella": "The kneecap sits within the quadriceps tendon and improves the leverage of the knee extensor mechanism.",
  "bone_tibia": "The shin bone is the main weight-bearing bone of the lower leg and forms the knee and ankle surfaces.",
  "bone_fibula": "The slender lateral bone of the lower leg. It anchors muscles and forms the lateral ankle mortise.",
  "bone_tarsals": "The tarsal bones form the ankle and hindfoot, including the talus and calcaneus, and help create the foot arches.",
  "bone_metatarsals": "Five long bones forming the framework of the midfoot and forefoot.",
  "bone_foot_phalanges": "The toe bones, arranged in proximal, middle and distal segments (two in the great toe).",
  "muscle_deltoid":
    "A three-part shoulder muscle (clavicular, acromial and spinal parts) that abducts the arm and assists flexion, extension and rotation. Draft note — verify fiber-specific actions in a trusted text.",
  "muscle_supraspinatus":
    "A rotator-cuff muscle that initiates and assists shoulder abduction while compressing and stabilizing the humeral head.",
  "muscle_infraspinatus": "A rotator-cuff muscle that acts mainly as an external rotator of the shoulder and stabilizes the humeral head.",
  "muscle_teres-minor": "A rotator-cuff muscle that externally rotates the shoulder and helps hold the humeral head in the socket.",
  "muscle_teres-major": "A shoulder muscle that adducts, internally rotates and extends the arm from a flexed position.",
  "muscle_subscapularis": "The anterior rotator-cuff muscle, primarily an internal rotator and dynamic stabilizer of the shoulder.",
  "muscle_pectoralis-major": "A broad chest muscle that adducts and internally rotates the arm; its clavicular fibers assist shoulder flexion.",
  "muscle_pectoralis-minor": "A small chest muscle deep to pectoralis major that draws the scapula anteriorly and inferiorly.",
  "muscle_coracobrachialis": "A small upper-arm muscle that assists shoulder flexion and adduction and helps stabilize the humeral head.",
  "muscle_trapezius":
    "A large superficial back muscle that moves and stabilizes the scapula; its upper fibers also support the shoulder girdle.",
  "muscle_latissimus-dorsi": "A broad back muscle that extends, adducts and internally rotates the arm.",
  "muscle_rhomboid-major": "A muscle between the spine and scapula that retracts and downwardly rotates the scapula.",
  "muscle_rhomboid-minor": "A small muscle that retracts and downwardly rotates the scapula.",
  "muscle_levator-scapulae": "A neck muscle that elevates and downwardly rotates the scapula.",
  "muscle_serratus-anterior": "A chest-wall muscle that protracts the scapula and helps rotate it upward during arm elevation.",
  "muscle_sternocleidomastoid": "A neck muscle that turns the head to the opposite side and assists neck flexion and extension.",
  "muscle_biceps-brachii": "A two-headed upper-arm muscle that flexes the elbow and powerfully supinates the flexed forearm.",
  "muscle_brachialis": "A deep elbow flexor that flexes the forearm in all forearm rotation positions.",
  "muscle_triceps-brachii": "The main elbow extensor, with three heads that also assist shoulder extension and adduction.",
  "muscle_brachioradialis": "A forearm muscle that flexes the elbow most effectively with the forearm in a neutral position.",
  "muscle_pronator-teres": "A forearm muscle that pronates the forearm and weakly assists elbow flexion.",
  "muscle_pronator-quadratus": "A deep forearm muscle that pronates the forearm and helps stabilize the distal radioulnar joint.",
  "muscle_supinator": "A deep forearm muscle that supinates the forearm, especially when the elbow is extended.",
  "muscle_rectus-abdominis": "A paired abdominal muscle that flexes the trunk and helps raise intra-abdominal pressure.",
  "muscle_external-oblique": "A lateral abdominal muscle that assists trunk rotation and lateral flexion and supports the abdominal wall.",
  "muscle_psoas-major": "A deep hip flexor that also contributes to trunk stabilization and lumbar spine movement.",
  "muscle_iliacus": "A hip flexor and postural muscle deep in the pelvis that works with psoas major as the iliopsoas.",
  "muscle_gluteus-maximus": "The largest gluteal muscle, a powerful hip extensor and external rotator.",
  "muscle_gluteus-medius": "A hip abductor and pelvic stabilizer that helps keep the pelvis level during single-leg stance.",
  "muscle_rectus-femoris": "A two-joint quadriceps muscle that extends the knee and assists hip flexion.",
  "muscle_vastus-lateralis": "A large quadriceps head that extends the knee.",
  "muscle_vastus-medialis": "A quadriceps head that extends the knee and helps stabilize patellar tracking.",
  "muscle_vastus-intermedius": "A deep quadriceps head that extends the knee.",
  "muscle_biceps-femoris": "A two-headed hamstring muscle that flexes the knee and extends the hip; the short head only crosses the knee.",
  "muscle_semitendinosus": "A medial hamstring muscle that flexes the knee, extends the hip and internally rotates the flexed knee.",
  "muscle_semimembranosus": "A deep medial hamstring muscle that extends the hip, flexes the knee and internally rotates the flexed knee.",
  "muscle_sartorius": "A long strap-like muscle that assists hip flexion, abduction and external rotation, plus knee flexion.",
  "muscle_tensor-fasciae-latae": "A hip muscle that assists flexion, abduction and internal rotation and tensions the iliotibial band.",
  "muscle_gastrocnemius": "A two-headed calf muscle that plantarflexes the ankle and assists knee flexion.",
  "muscle_soleus": "A deep calf muscle that plantarflexes the ankle and supports posture during standing.",
  "muscle_tibialis-anterior": "A muscle of the anterior leg that dorsiflexes the ankle and assists inversion of the foot.",
  "ligament_acl": "The anterior cruciate ligament checks anterior tibial translation and contributes to knee rotational stability.",
  "ligament_pcl": "The posterior cruciate ligament checks posterior tibial translation and contributes to knee rotational stability.",
  "ligament_tibial-collateral": "The medial collateral ligament resists forces that open the medial side of the knee and checks tibial rotation.",
  "ligament_fibular-collateral": "The lateral collateral ligament resists varus stress across the knee.",
  "ligament_iliofemoral": "A strong ligament of the hip joint capsule that limits hip extension and stabilizes the hip.",
  "ligament_annular-radius": "A ring-shaped ligament that holds the radius against the ulna at the proximal radioulnar joint.",
  "ligament_glenohumeral": "Capsular ligaments that reinforce the shoulder joint and support passive stability.",
  "tendon_calcaneal": "The Achilles tendon joins the gastrocnemius and soleus to the calcaneus and transmits plantarflexion force.",
  "skin_body": "The external body surface, assembled from the source atlas's surface-region patches for orientation only.",
  "skin_torso_head": "Body-surface regions of the head, neck and trunk from the source atlas, grouped for external-body orientation.",
  "skin_upper_arm": "Body-surface regions of the upper arm from the source atlas, grouped for external-body orientation.",
  "skin_forearm": "Body-surface regions of the forearm from the source atlas, grouped for external-body orientation.",
  "skin_hand": "Body-surface regions of the wrist and hand from the source atlas, grouped for external-body orientation.",
  "skin_thigh": "Body-surface regions of the thigh from the source atlas, grouped for external-body orientation.",
  "skin_lower_leg": "Body-surface regions of the knee and lower leg from the source atlas, grouped for external-body orientation.",
  "skin_foot": "Body-surface regions of the ankle and foot from the source atlas, grouped for external-body orientation.",
};

const TYPE_FALLBACK: Record<StructureType, string> = {
  bone: "A bone structure from the licensed Z-Anatomy / BodyParts3D atlas. Draft study note — confirm details in a trusted anatomy text.",
  muscle: "A skeletal muscle from the licensed Z-Anatomy / BodyParts3D atlas. Draft study note — confirm attachments and actions in a trusted anatomy text.",
  ligament: "A ligament from the licensed Z-Anatomy / BodyParts3D atlas. Draft study note — verify its attachments and role in a trusted text.",
  tendon: "A tendon from the licensed Z-Anatomy / BodyParts3D atlas. Draft study note — verify attachments and function in a trusted text.",
  skin: "A body-surface region from the licensed Z-Anatomy / BodyParts3D atlas, used for external orientation only.",
};

export function baseStructureKey(id: string): string {
  return id.replace(/_(right|left)$/, "");
}

export function structureDescription(raw: RawStructure): string {
  return DESCRIPTIONS[baseStructureKey(raw.id)] ?? TYPE_FALLBACK[raw.type];
}

export const structures: AnatomyStructure[] = (manifest.structures as RawStructure[]).map((raw) => ({
  id: raw.id,
  type: raw.type,
  name: raw.name,
  region: raw.region,
  side: raw.side,
  triangles: raw.triangles,
  bbox: {
    min: [raw.bbox.min[0], raw.bbox.min[1], raw.bbox.min[2]],
    max: [raw.bbox.max[0], raw.bbox.max[1], raw.bbox.max[2]],
  },
  description: structureDescription(raw),
}));

export const structureMap = new Map(structures.map((structure) => [structure.id, structure]));

export const SKIN_STRUCTURE_ID = "skin_torso_head";

export function getStructure(id: string): AnatomyStructure | undefined {
  return structureMap.get(id);
}

export function isValidStructureId(id: string): boolean {
  return structureMap.has(id);
}

export function isValidMuscleId(id: string): boolean {
  return structureMap.get(id)?.type === "muscle";
}

export function isValidViewerMode(value: string): value is ViewerMode {
  return MODE_SET.has(value as ViewerMode);
}

export function getBasePivot(structureId: string): Vec3 | null {
  const structure = structureMap.get(structureId);
  if (!structure) return null;
  const { min, max } = structure.bbox;
  return [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
}

/**
 * Visibility rules for every visualization mode. Pure and deterministic so the
 * scene, the selector panel and unit tests agree about what each mode shows.
 */
export function isStructureInMode(
  structure: AnatomyStructure,
  mode: ViewerMode,
  options: { selectedId?: string | null; jointId?: JointPresetId | null } = {},
): boolean {
  switch (mode) {
    case "skeletal":
      return structure.type === "bone" || structure.type === "ligament";
    case "muscular":
      return structure.type === "muscle" || structure.type === "tendon";
    case "external":
      return structure.type === "skin";
    case "combined":
      return structure.type === "bone" || structure.type === "muscle" || structure.type === "tendon";
    case "transparent":
      return true;
    case "isolate":
      return Boolean(options.selectedId && structure.id === options.selectedId);
    case "joint": {
      const joint = options.jointId ?? "knee-right";
      return jointPresetStructureIds(joint).has(structure.id);
    }
    default:
      return false;
  }
}

const JOINT_PRESET_DEFS: Array<{
  id: JointPresetId;
  label: string;
  region: string;
  view: CameraView;
  focusStructure: string;
  members: string[];
}> = [
  {
    id: "shoulder-right",
    label: "Right shoulder",
    region: "Shoulder complex",
    view: "front",
    focusStructure: "bone_humerus_right",
    members: [
      "bone_scapula_right",
      "bone_clavicle_right",
      "bone_humerus_right",
      "bone_ribs_right",
      "bone_sternum",
      "muscle_deltoid_right",
      "muscle_supraspinatus_right",
      "muscle_infraspinatus_right",
      "muscle_teres-minor_right",
      "muscle_teres-major_right",
      "muscle_subscapularis_right",
      "muscle_pectoralis-major_right",
      "muscle_biceps-brachii_right",
      "muscle_triceps-brachii_right",
      "muscle_coracobrachialis_right",
      "muscle_trapezius_right",
      "muscle_serratus-anterior_right",
      "ligament_glenohumeral_right",
    ],
  },
  {
    id: "elbow-right",
    label: "Right elbow",
    region: "Elbow complex",
    view: "threeQuarter",
    focusStructure: "bone_humerus_right",
    members: [
      "bone_humerus_right",
      "bone_radius_right",
      "bone_ulna_right",
      "muscle_biceps-brachii_right",
      "muscle_triceps-brachii_right",
      "muscle_brachialis_right",
      "muscle_brachioradialis_right",
      "muscle_pronator-teres_right",
      "ligament_annular-radius_right",
    ],
  },
  {
    id: "wrist-right",
    label: "Right wrist & hand",
    region: "Wrist and hand",
    view: "threeQuarter",
    focusStructure: "bone_carpals_right",
    members: [
      "bone_radius_right",
      "bone_ulna_right",
      "bone_carpals_right",
      "bone_metacarpals_right",
      "bone_hand_phalanges_right",
      "muscle_brachioradialis_right",
      "muscle_pronator-quadratus_right",
      "muscle_supinator_right",
    ],
  },
  {
    id: "hip-right",
    label: "Right hip",
    region: "Hip joint",
    view: "front",
    focusStructure: "bone_femur_right",
    members: [
      "bone_pelvis",
      "bone_femur_right",
      "muscle_iliacus_right",
      "muscle_psoas-major_right",
      "muscle_gluteus-maximus_right",
      "muscle_gluteus-medius_right",
      "muscle_rectus-femoris_right",
      "muscle_tensor-fasciae-latae_right",
      "muscle_sartorius_right",
      "ligament_iliofemoral_right",
    ],
  },
  {
    id: "knee-right",
    label: "Right knee",
    region: "Knee complex",
    view: "side",
    focusStructure: "bone_patella_right",
    members: [
      "bone_femur_right",
      "bone_patella_right",
      "bone_tibia_right",
      "bone_fibula_right",
      "ligament_acl_right",
      "ligament_pcl_right",
      "ligament_tibial-collateral_right",
      "ligament_fibular-collateral_right",
      "muscle_rectus-femoris_right",
      "muscle_vastus-lateralis_right",
      "muscle_vastus-medialis_right",
      "muscle_vastus-intermedius_right",
      "muscle_biceps-femoris_right",
      "muscle_semitendinosus_right",
      "muscle_semimembranosus_right",
      "muscle_gastrocnemius_right",
    ],
  },
  {
    id: "ankle-right",
    label: "Right ankle & foot",
    region: "Ankle and foot",
    view: "threeQuarter",
    focusStructure: "bone_tarsals_right",
    members: [
      "bone_tibia_right",
      "bone_fibula_right",
      "bone_tarsals_right",
      "bone_metatarsals_right",
      "bone_foot_phalanges_right",
      "tendon_calcaneal_right",
      "muscle_tibialis-anterior_right",
      "muscle_gastrocnemius_right",
      "muscle_soleus_right",
    ],
  },
  {
    id: "spine",
    label: "Spine & trunk",
    region: "Axial skeleton",
    view: "threeQuarter",
    focusStructure: "bone_lumbar_spine",
    members: [
      "bone_cervical_spine",
      "bone_thoracic_spine",
      "bone_lumbar_spine",
      "bone_pelvis",
      "bone_ribs_right",
      "bone_ribs_left",
      "bone_sternum",
      "muscle_psoas-major_right",
      "muscle_psoas-major_left",
      "muscle_rectus-abdominis_right",
      "muscle_rectus-abdominis_left",
      "muscle_external-oblique_right",
      "muscle_external-oblique_left",
      "muscle_latissimus-dorsi_right",
      "muscle_latissimus-dorsi_left",
    ],
  },
];

export const JOINT_PRESETS = JOINT_PRESET_DEFS.map(({ id, label, region, view, focusStructure }) => ({
  id,
  label,
  region,
  view,
  focusStructure,
}));

const jointMemberMap = new Map<JointPresetId, Set<string>>(
  JOINT_PRESET_DEFS.map((def) => [def.id, new Set(def.members.filter((id) => structureMap.has(id)))]),
);

export function jointPresetStructureIds(jointId: JointPresetId): Set<string> {
  return jointMemberMap.get(jointId) ?? new Set<string>();
}

export function getJointPreset(jointId: string) {
  return JOINT_PRESETS.find((preset) => preset.id === jointId);
}

export function isValidJointId(value: string): value is JointPresetId {
  return jointMemberMap.has(value as JointPresetId);
}

/** Resolve a human-friendly muscle or structure term to a curated structure id. */
export function resolveStructureQuery(query: string, side: "right" | "left" = "right"): AnatomyStructure | null {
  const normalized = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (!normalized) return null;
  const direct = structureMap.get(query.trim());
  if (direct) return direct;

  const alias: Record<string, string> = {
    "acl": "ligament_acl",
    "pcl": "ligament_pcl",
    "achilles": "tendon_calcaneal",
    "achilles tendon": "tendon_calcaneal",
    "calcaneal tendon": "tendon_calcaneal",
    "quads": "muscle_rectus-femoris",
    "quadriceps": "muscle_rectus-femoris",
    "hip flexor": "muscle_psoas-major",
    "iliopsoas": "muscle_psoas-major",
    "calf": "muscle_gastrocnemius",
    "shin": "bone_tibia",
    "collarbone": "bone_clavicle",
    "shoulder blade": "bone_scapula",
    "kneecap": "bone_patella",
    "skull": "bone_skull",
    "pelvis": "bone_pelvis",
    "body surface": "skin_torso_head",
    "skin": "skin_torso_head",
  };
  const base = alias[normalized] ?? normalized.replace(/\s+/g, "-");
  const sideSuffix = side === "right" ? "_right" : "_left";
  const candidates = [
    `${base}${sideSuffix}`,
    base,
    `muscle_${base}${sideSuffix}`,
    `bone_${base}${sideSuffix}`,
    `ligament_${base}${sideSuffix}`,
    `tendon_${base}${sideSuffix}`,
    `muscle_${base}`,
    `bone_${base}`,
    `ligament_${base}`,
    `tendon_${base}`,
  ];
  for (const candidate of candidates) {
    const match = structureMap.get(candidate);
    if (match) return match;
  }

  const byName = structures.find(
    (structure) =>
      structure.name.toLowerCase().replace(/\s*\((?:right|left)\)\s*/g, "").replace(/\s+/g, " ").trim() ===
      normalized.replace(/\s*\((?:right|left)\)\s*/g, "").trim(),
  );
  return byName ?? null;
}

export const REGION_GROUPS: Array<{ label: string; regions: string[] }> = [
  { label: "Head & neck", regions: ["Head", "Neck"] },
  {
    label: "Trunk, spine & pelvis",
    regions: [
      "Thorax",
      "Shoulder girdle",
      "Chest",
      "Upper back",
      "Abdomen",
      "Back",
      "Chest wall",
      "Hip and lower back",
      "Lower back",
      "Pelvis",
      "Head, neck and trunk",
      "Upper back and neck",
    ],
  },
  { label: "Shoulder & upper arm", regions: ["Shoulder", "Upper arm"] },
  { label: "Forearm, wrist & hand", regions: ["Elbow", "Forearm", "Wrist", "Hand"] },
  { label: "Hip & thigh", regions: ["Hip", "Thigh"] },
  { label: "Knee & lower leg", regions: ["Knee", "Lower leg", "Ankle"] },
  { label: "Foot & ankle", regions: ["Ankle and hindfoot", "Foot"] },
];

const REGION_GROUP_LOOKUP = new Map<string, string>();
for (const group of REGION_GROUPS) {
  for (const region of group.regions) REGION_GROUP_LOOKUP.set(region, group.label);
}

export function regionGroupFor(region: string): string {
  return REGION_GROUP_LOOKUP.get(region) ?? "Other structures";
}

export const STRUCTURE_TYPE_LABELS: Record<StructureType, string> = {
  bone: "Bone",
  muscle: "Muscle",
  ligament: "Ligament",
  tendon: "Tendon",
  skin: "Body surface",
};

export const STRUCTURE_COUNTS = {
  bones: structures.filter((item) => item.type === "bone").length,
  muscles: structures.filter((item) => item.type === "muscle").length,
  ligaments: structures.filter((item) => item.type === "ligament").length,
  tendons: structures.filter((item) => item.type === "tendon").length,
  skin: structures.filter((item) => item.type === "skin").length,
  total: structures.length,
  triangles: manifest.totalTriangles,
} as const;

export const UNSUPPORTED_LAYERS = [
  "Nerves, blood vessels and organs are not included in this curated learning asset.",
  "Small hand and foot muscles, and many deeper muscles, are not part of the curated set.",
  "Motion clips are draft procedural joint illustrations, not measured or clinically reviewed ranges of motion.",
] as const;
