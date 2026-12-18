"use client";

import { OrbitControls, useGLTF } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import * as THREE from "three";
import {
  ANATOMY_SOURCE,
  getJointPreset,
  getStructure,
  isStructureInMode,
  structureMap,
  type AnatomyStructure,
  type CameraView,
  type JointPresetId,
  type StructureType,
  type ViewerMode,
} from "@/lib/anatomy";
import {
  MODEL_GLB_TO_SOURCE_Y,
  MODEL_ROOT_OFFSET_Y,
  RIG_PIVOTS,
  segmentForStructure,
  type JointKey,
  type SegmentKey,
} from "@/lib/anatomy-rig";
import {
  poseForComparison,
  poseForMotion,
  type MotionKind,
  type RigPose,
} from "@/lib/anatomy-motions";

export type AnatomyVariant = "lab" | "detail" | "compact" | "hero";

export type ProjectedLabel = {
  id: string;
  x: number;
  y: number;
};

export type AnatomySceneProps = {
  mode: ViewerMode;
  selectedId: string | null;
  jointId: JointPresetId | null;
  hiddenIds: Set<string>;
  highlightIds: string[];
  motion: MotionKind | null;
  progress: number;
  playing: boolean;
  speed: number;
  compare: boolean;
  view: CameraView;
  planes: boolean;
  labels: boolean;
  autoRotate?: boolean;
  variant: AnatomyVariant;
  cameraNonce: number;
  onSelect: (id: string | null) => void;
  onHover: (id: string | null) => void;
  onReady: () => void;
  onProgressTick: (progress: number) => void;
  onPlaybackEnd: () => void;
  onLabels: (labels: ProjectedLabel[]) => void;
  onInteractionChange: (active: boolean) => void;
};

type Materials = {
  normal: Record<StructureType, THREE.Material>;
  ghost: Record<StructureType, THREE.Material>;
  highlight: Record<StructureType, THREE.Material>;
  selected: Record<StructureType, THREE.Material>;
  hover: Record<StructureType, THREE.Material>;
  dimMuscle: THREE.Material;
};

type RigMesh = {
  id: string;
  structure: AnatomyStructure;
  mesh: THREE.Mesh;
  center: THREE.Vector3;
};

type RigPivotGroups = {
  neck: THREE.Group;
  spine: THREE.Group;
  jaw: THREE.Group;
  scapulaR: THREE.Group;
  scapulaL: THREE.Group;
  shoulderR: THREE.Group;
  elbowR: THREE.Group;
  twistR: THREE.Group;
  wristR: THREE.Group;
  fingersR: THREE.Group;
  hipR: THREE.Group;
  kneeR: THREE.Group;
  ankleR: THREE.Group;
};

type BuiltRig = {
  root: THREE.Group;
  pivots: RigPivotGroups;
  meshes: RigMesh[];
};

const VIEW_DIRECTIONS: Record<CameraView, THREE.Vector3> = {
  front: new THREE.Vector3(0, 0.035, 1).normalize(),
  posterior: new THREE.Vector3(0, 0.035, -1).normalize(),
  side: new THREE.Vector3(-1, 0.06, 0.14).normalize(),
  threeQuarter: new THREE.Vector3(-0.6, 0.16, 0.78).normalize(),
};

const JOINT_CAMERA: Record<JointPresetId, { target: [number, number, number]; distance: number }> = {
  "shoulder-right": { target: [-0.16, 0.56, -0.02], distance: 1.45 },
  "elbow-right": { target: [-0.21, 0.28, 0.02], distance: 1.05 },
  "wrist-right": { target: [-0.25, 0.03, 0.02], distance: 0.86 },
  "hip-right": { target: [-0.07, 0.06, -0.02], distance: 1.3 },
  "knee-right": { target: [-0.08, -0.38, -0.02], distance: 1.05 },
  "ankle-right": { target: [-0.09, -0.72, 0.01], distance: 0.86 },
  spine: { target: [0, 0.12, -0.03], distance: 2.25 },
};

const JOINT_FOR_VIEW: Record<JointPresetId, CameraView> = {
  "shoulder-right": "front",
  "elbow-right": "threeQuarter",
  "wrist-right": "threeQuarter",
  "hip-right": "front",
  "knee-right": "side",
  "ankle-right": "side",
  spine: "threeQuarter",
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function initialCameraPosition(view: CameraView): [number, number, number] {
  const distance = 3.7;
  const dir = VIEW_DIRECTIONS[view];
  return [dir.x * distance, dir.y * distance - 0.05, dir.z * distance];
}

function createMaterial(color: string, options: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.58,
    metalness: 0.02,
    ...options,
  });
}

function createMaterials(): Materials {
  const colors: Record<StructureType, string> = {
    bone: "#e9e1cf",
    muscle: "#a63f3a",
    ligament: "#cfbc92",
    tendon: "#e0d0a8",
    skin: "#dcb7a6",
  };

  const normal = {
    bone: createMaterial(colors.bone, { roughness: 0.52 }),
    muscle: createMaterial(colors.muscle, { roughness: 0.6 }),
    ligament: createMaterial(colors.ligament, { roughness: 0.58 }),
    tendon: createMaterial(colors.tendon, { roughness: 0.52 }),
    skin: createMaterial(colors.skin, { roughness: 0.78, metalness: 0 }),
  } as Record<StructureType, THREE.Material>;

  const ghostOptions = (type: StructureType): Partial<THREE.MeshStandardMaterialParameters> => {
    if (type === "bone") {
      return { color: "#bfeef0", transparent: true, opacity: 0.34, depthWrite: false, roughness: 0.35 };
    }
    if (type === "muscle") {
      return { color: "#d87a70", transparent: true, opacity: 0.2, depthWrite: false, roughness: 0.5 };
    }
    if (type === "skin") {
      return { color: "#d7f0f2", transparent: true, opacity: 0.08, depthWrite: false, roughness: 0.8 };
    }
    return { color: "#ecdba9", transparent: true, opacity: 0.28, depthWrite: false };
  };

  const ghost = {
    bone: createMaterial("#bfeef0", ghostOptions("bone")),
    muscle: createMaterial("#d87a70", ghostOptions("muscle")),
    ligament: createMaterial("#ecdba9", ghostOptions("ligament")),
    tendon: createMaterial("#ecdba9", ghostOptions("tendon")),
    skin: createMaterial("#d7f0f2", ghostOptions("skin")),
  } as Record<StructureType, THREE.Material>;

  const makeVariant = (color: string, emissive: string, intensity: number) =>
    createMaterial(color, { emissive, emissiveIntensity: intensity, roughness: 0.42 });

  const highlight = {
    bone: makeVariant("#f6ecd4", "#3fb8b6", 0.15),
    muscle: makeVariant("#e96758", "#ff6b48", 0.55),
    ligament: makeVariant("#e9d59f", "#d1a348", 0.25),
    tendon: makeVariant("#f0e0b4", "#d1a348", 0.22),
    skin: makeVariant("#e7c7b8", "#3fb8b6", 0.15),
  } as Record<StructureType, THREE.Material>;

  const selected = {
    bone: makeVariant("#fff6de", "#2fc7c3", 0.42),
    muscle: makeVariant("#ff7c69", "#2fc7c3", 0.38),
    ligament: makeVariant("#f2e2b5", "#2fc7c3", 0.42),
    tendon: makeVariant("#f6e8c4", "#2fc7c3", 0.42),
    skin: makeVariant("#edcfc0", "#2fc7c3", 0.35),
  } as Record<StructureType, THREE.Material>;

  const hover = {
    bone: makeVariant("#fff8e8", "#7ee1dd", 0.28),
    muscle: makeVariant("#c2564d", "#7ee1dd", 0.22),
    ligament: makeVariant("#e7d5a7", "#7ee1dd", 0.26),
    tendon: makeVariant("#eadbb7", "#7ee1dd", 0.26),
    skin: makeVariant("#e6c7b9", "#7ee1dd", 0.2),
  } as Record<StructureType, THREE.Material>;

  return {
    normal,
    ghost,
    highlight,
    selected,
    hover,
    dimMuscle: createMaterial("#6d4a4e", { roughness: 0.75, metalness: 0 }),
  };
}

function disposeMaterials(materials: Materials) {
  const groups: Array<Record<string, THREE.Material>> = [
    materials.normal,
    materials.ghost,
    materials.highlight,
    materials.selected,
    materials.hover,
  ];
  for (const group of groups) {
    for (const material of Object.values(group)) material.dispose();
  }
  materials.dimMuscle.dispose();
}

function extractGeometries(gltf: { scene: THREE.Group }): Map<string, THREE.BufferGeometry> {
  const geometries = new Map<string, THREE.BufferGeometry>();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (!structureMap.has(mesh.name)) return;
    const geometry = mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrixWorld);
    geometry.translate(0, MODEL_GLB_TO_SOURCE_Y, 0);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    geometries.set(mesh.name, geometry);
  });
  return geometries;
}

function buildRig(
  geometries: Map<string, THREE.BufferGeometry>,
  offsetX: number,
  scale: number,
): BuiltRig {
  const root = new THREE.Group();
  root.name = "anatomy-rig";
  root.position.set(offsetX, MODEL_ROOT_OFFSET_Y, 0);
  root.scale.setScalar(scale);

  const pivot = (joint: JointKey, side: "right" | "left") => new THREE.Vector3(...RIG_PIVOTS[side][joint]);

  const spine = new THREE.Group();
  spine.position.copy(pivot("spine", "right"));
  const neck = new THREE.Group();
  neck.position.copy(pivot("neck", "right").sub(pivot("spine", "right")));
  const jaw = new THREE.Group();
  jaw.position.copy(pivot("jaw", "right").sub(pivot("neck", "right")));
  neck.add(jaw);
  spine.add(neck);

  const scapulaR = new THREE.Group();
  scapulaR.position.copy(pivot("scapula", "right").sub(pivot("spine", "right")));
  const scapulaL = new THREE.Group();
  scapulaL.position.copy(pivot("scapula", "left").sub(pivot("spine", "left")));
  spine.add(scapulaR, scapulaL);

  const shoulderR = new THREE.Group();
  shoulderR.position.copy(pivot("shoulder", "right"));
  const elbowR = new THREE.Group();
  elbowR.position.copy(pivot("elbow", "right").sub(pivot("shoulder", "right")));
  const twistR = new THREE.Group();
  const wristR = new THREE.Group();
  wristR.position.copy(pivot("wrist", "right").sub(pivot("elbow", "right")));
  const fingersR = new THREE.Group();
  // approximate finger MCP pivot slightly distal to wrist
  fingersR.position.set(0, -0.06, 0.01);
  wristR.add(fingersR);
  elbowR.add(twistR);
  twistR.add(wristR);
  shoulderR.add(elbowR);

  const shoulderL = new THREE.Group();
  shoulderL.position.copy(pivot("shoulder", "left"));
  const elbowL = new THREE.Group();
  elbowL.position.copy(pivot("elbow", "left").sub(pivot("shoulder", "left")));
  const twistL = new THREE.Group();
  const wristL = new THREE.Group();
  wristL.position.copy(pivot("wrist", "left").sub(pivot("elbow", "left")));
  const fingersL = new THREE.Group();
  fingersL.position.set(0, -0.06, 0.01);
  wristL.add(fingersL);
  elbowL.add(twistL);
  twistL.add(wristL);
  shoulderL.add(elbowL);

  const hipR = new THREE.Group();
  hipR.position.copy(pivot("hip", "right"));
  const kneeR = new THREE.Group();
  kneeR.position.copy(pivot("knee", "right").sub(pivot("hip", "right")));
  const ankleR = new THREE.Group();
  ankleR.position.copy(pivot("ankle", "right").sub(pivot("knee", "right")));
  kneeR.add(ankleR);
  hipR.add(kneeR);

  const hipL = new THREE.Group();
  hipL.position.copy(pivot("hip", "left"));
  const kneeL = new THREE.Group();
  kneeL.position.copy(pivot("knee", "left").sub(pivot("hip", "left")));
  const ankleL = new THREE.Group();
  ankleL.position.copy(pivot("ankle", "left").sub(pivot("knee", "left")));
  kneeL.add(ankleL);
  hipL.add(kneeL);

  root.add(spine, shoulderR, shoulderL, hipR, hipL);

  const meshes: RigMesh[] = [];

  for (const structure of structureMap.values()) {
    const geometry = geometries.get(structure.id);
    if (!geometry) continue;
    const segment = segmentForStructure(structure);
    const side = segment.endsWith("R") ? "right" : segment.endsWith("L") ? "left" : null;
    const mesh = new THREE.Mesh(geometry);
    mesh.name = structure.id;
    mesh.userData.structureId = structure.id;
    mesh.castShadow = false;
    mesh.receiveShadow = false;

    if (segment === "root" || (!side && segment !== "neck" && segment !== "jaw" && segment !== "spine")) {
      root.add(mesh);
    } else if (segment === "neck") {
      mesh.position.copy(pivot("neck", "right")).negate();
      neck.add(mesh);
    } else if (segment === "jaw") {
      mesh.position.copy(pivot("jaw", "right")).negate();
      jaw.add(mesh);
    } else if (segment === "spine") {
      mesh.position.copy(pivot("spine", "right")).negate();
      spine.add(mesh);
    } else if (segment === "scapulaR" || segment === "scapulaL") {
      const s = segment === "scapulaR" ? "right" : "left";
      mesh.position.copy(pivot("scapula", s)).negate();
      (s === "right" ? scapulaR : scapulaL).add(mesh);
    } else if (side) {
      const baseSegment = segment.slice(0, -1) as "upperArm" | "forearm" | "hand" | "fingers" | "thigh" | "shin" | "foot";
      switch (baseSegment) {
        case "upperArm":
          mesh.position.copy(pivot("shoulder", side)).negate();
          (side === "right" ? shoulderR : shoulderL).add(mesh);
          break;
        case "forearm":
          mesh.position.copy(pivot("elbow", side)).negate();
          (side === "right" ? twistR : twistL).add(mesh);
          break;
        case "hand":
          mesh.position.copy(pivot("wrist", side)).negate();
          (side === "right" ? wristR : wristL).add(mesh);
          break;
        case "fingers":
          // fingers pivot is local to wrist group
          mesh.position.copy(pivot("wrist", side)).negate().add(new THREE.Vector3(0, 0.06, -0.01));
          (side === "right" ? fingersR : fingersL).add(mesh);
          break;
        case "thigh":
          mesh.position.copy(pivot("hip", side)).negate();
          (side === "right" ? hipR : hipL).add(mesh);
          break;
        case "shin":
          mesh.position.copy(pivot("knee", side)).negate();
          (side === "right" ? kneeR : kneeL).add(mesh);
          break;
        case "foot":
          mesh.position.copy(pivot("ankle", side)).negate();
          (side === "right" ? ankleR : ankleL).add(mesh);
          break;
        default:
          root.add(mesh);
      }
    } else {
      root.add(mesh);
    }

    const box = geometry.boundingBox ?? new THREE.Box3().setFromBufferAttribute(geometry.getAttribute("position") as THREE.BufferAttribute);
    const center = box.getCenter(new THREE.Vector3());
    meshes.push({ id: structure.id, structure, mesh, center });
  }

  return {
    root,
    pivots: { neck, spine, jaw, scapulaR, scapulaL, shoulderR, elbowR, twistR, wristR, fingersR, hipR, kneeR, ankleR },
    meshes,
  };
}

function setMeshVisible(mesh: THREE.Mesh, visible: boolean) {
  mesh.visible = visible;
}

function setMeshClickable(mesh: THREE.Mesh, clickable: boolean) {
  mesh.userData.clickable = clickable;
}

function setMeshMaterial(mesh: THREE.Mesh, material: THREE.Material) {
  mesh.material = material;
}

function setCanvasCursor(dom: HTMLCanvasElement, cursor: string) {
  dom.style.cursor = cursor;
}

function applyPose(pivots: RigPivotGroups, pose: RigPose) {
  pivots.neck.rotation.set(pose.neck[0], pose.neck[1], pose.neck[2]);
  pivots.spine.rotation.set(pose.spine[0], pose.spine[1], pose.spine[2]);
  pivots.jaw.rotation.set(pose.jaw[0], pose.jaw[1], pose.jaw[2]);
  pivots.scapulaR.rotation.set(pose.scapula[0], pose.scapula[1], pose.scapula[2]);
  pivots.scapulaL.rotation.set(-pose.scapula[0], -pose.scapula[1], -pose.scapula[2]);
  pivots.shoulderR.rotation.set(pose.shoulder[0], pose.shoulder[1], pose.shoulder[2]);
  pivots.elbowR.rotation.set(pose.elbow[0], pose.elbow[1], pose.elbow[2]);
  pivots.twistR.rotation.set(pose.forearmTwist[0], pose.forearmTwist[1], pose.forearmTwist[2]);
  pivots.wristR.rotation.set(pose.hand[0], pose.hand[1], pose.hand[2]);
  pivots.fingersR.rotation.set(pose.fingers[0], pose.fingers[1], pose.fingers[2]);
  pivots.hipR.rotation.set(pose.hip[0], pose.hip[1], pose.hip[2]);
  pivots.kneeR.rotation.set(pose.knee[0], pose.knee[1], pose.knee[2]);
  pivots.ankleR.rotation.set(pose.ankle[0], pose.ankle[1], pose.ankle[2]);
}

type RigInstanceProps = {
  geometries: Map<string, THREE.BufferGeometry>;
  materials: Materials;
  role: "primary" | "secondary";
  offsetX: number;
  scale: number;
  mode: ViewerMode;
  selectedId: string | null;
  jointId: JointPresetId | null;
  hiddenIds: Set<string>;
  hoveredId: string | null;
  highlightIds: string[];
  motion: MotionKind | null;
  progress: number;
  playing: boolean;
  speed: number;
  labelIds: string[];
  register: (role: "primary" | "secondary", group: THREE.Group | null) => void;
  onProgressTick: (progress: number) => void;
  onPlaybackEnd: () => void;
  onLabels: (labels: ProjectedLabel[]) => void;
};

function RigInstance({
  geometries,
  materials,
  role,
  offsetX,
  scale,
  mode,
  selectedId,
  jointId,
  hiddenIds,
  hoveredId,
  highlightIds,
  motion,
  progress,
  playing,
  speed,
  labelIds,
  register,
  onProgressTick,
  onPlaybackEnd,
  onLabels,
}: RigInstanceProps) {
  const invalidate = useThree((state) => state.invalidate);
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const rig = useMemo(() => buildRig(geometries, offsetX, scale), [geometries, offsetX, scale]);
  const localProgress = useRef(clamp(progress, 0, 1));
  const lastTick = useRef(0);
  const finished = useRef(false);
  const highlightSet = useMemo(() => new Set(highlightIds), [highlightIds]);

  useEffect(() => {
    register(role, rig.root);
    return () => register(role, null);
  }, [register, role, rig]);

  const poseAt = useCallback(
    (value: number) => {
      if (!motion) return poseForMotion("shoulder-abduction", 0);
      return role === "secondary" ? poseForComparison(motion, value) : poseForMotion(motion, value);
    },
    [motion, role],
  );

  // Static pose whenever progress or motion changes outside playback.
  useEffect(() => {
    localProgress.current = clamp(progress, 0, 1);
    applyPose(rig.pivots, poseAt(localProgress.current));
    invalidate();
  }, [progress, motion, poseAt, rig, invalidate]);

  useEffect(() => {
    if (playing) finished.current = false;
    invalidate();
  }, [playing, invalidate]);

  // Visibility and material assignment.
  useEffect(() => {
    for (const record of rig.meshes) {
      const { structure, mesh } = record;
      const inMode = isStructureInMode(structure, mode, { selectedId, jointId });
      const visible = inMode && !hiddenIds.has(structure.id);
      setMeshVisible(mesh, visible);
      const isTransparentSkin = mode === "transparent" || (mode === "combined" && structure.type === "skin");
      const clickable = visible && !(structure.type === "skin" && isTransparentSkin);
      setMeshClickable(mesh, clickable);
      if (!visible) continue;

      let material: THREE.Material;
      if (mode === "transparent") {
        material = materials.ghost[structure.type];
      } else if (structure.id === selectedId) {
        material = materials.selected[structure.type];
      } else if (highlightSet.has(structure.id)) {
        material = materials.highlight[structure.type];
      } else if (highlightSet.size > 0 && structure.type === "muscle") {
        material = materials.dimMuscle;
      } else if (structure.id === hoveredId) {
        material = materials.hover[structure.type];
      } else {
        material = materials.normal[structure.type];
      }
      setMeshMaterial(mesh, material);
    }
    invalidate();
  }, [rig, mode, selectedId, jointId, hiddenIds, highlightSet, hoveredId, materials, invalidate]);

  useFrame((_, delta) => {
    if (playing && motion) {
      const next = Math.min(1, localProgress.current + Math.min(delta, 0.08) * 0.44 * speed);
      localProgress.current = next;
      const pose = role === "secondary" ? poseForComparison(motion, next) : poseForMotion(motion, next);
      applyPose(rig.pivots, pose);
      const now = performance.now();
      if (now - lastTick.current > 110 || next >= 1) {
        lastTick.current = now;
        if (role === "primary") onProgressTick(next);
      }
      if (next >= 1 && !finished.current) {
        finished.current = true;
        if (role === "primary") onPlaybackEnd();
      }
    }

    if (role !== "primary") return;

    rig.root.updateMatrixWorld(true);
    if (labelIds.length === 0) {
      return;
    }
    const projected: ProjectedLabel[] = [];
    for (const id of labelIds) {
      const record = rig.meshes.find((item) => item.id === id);
      if (!record || !record.mesh.visible) continue;
      const point = record.center.clone().applyMatrix4(record.mesh.matrixWorld);
      point.project(camera);
      if (point.z < -1 || point.z > 1) continue;
      const x = (point.x * 0.5 + 0.5) * size.width;
      const y = (-point.y * 0.5 + 0.5) * size.height;
      if (x < -60 || y < -30 || x > size.width + 60 || y > size.height + 30) continue;
      projected.push({ id, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
    }
    // Collision handling: keep labels readable by clamping to the canvas,
    // sorting by visual priority (center/selected structures first), then
    // nudging overlapping boxes apart with a bounded multi-pass.
    const marginX = 14;
    const marginTop = 72;
    const marginBottom = 56;
    const boxW = 170;
    const boxH = 28;
    const maxLabels = Math.max(4, Math.floor(size.width < 640 ? 6 : size.width < 980 ? 10 : 14));

    const prioritized = projected
      .map((label) => ({
        ...label,
        x: Math.min(Math.max(label.x, marginX), Math.max(marginX, size.width - boxW - marginX)),
        y: Math.min(Math.max(label.y, marginTop), Math.max(marginTop, size.height - marginBottom)),
        priority: labelIds.indexOf(label.id),
      }))
      .sort((a, b) => {
        const pa = a.priority === -1 ? 999 : a.priority;
        const pb = b.priority === -1 ? 999 : b.priority;
        if (pa !== pb) return pa - pb;
        return a.y - b.y;
      })
      .slice(0, maxLabels);

    const placed: ProjectedLabel[] = [];
    for (const label of prioritized) {
      let x = label.x;
      let y = label.y;
      for (let pass = 0; pass < 8; pass += 1) {
        let moved = false;
        for (const previous of placed) {
          const dx = Math.abs(previous.x - x);
          const dy = Math.abs(previous.y - y);
          if (dx < boxW && dy < boxH) {
            y = previous.y + boxH + 4;
            moved = true;
            if (y > size.height - marginBottom) {
              y = marginTop;
              x = Math.min(x + boxW * 0.55, Math.max(marginX, size.width - boxW - marginX));
            }
          }
        }
        if (!moved) break;
      }
      y = Math.min(Math.max(y, marginTop), Math.max(marginTop, size.height - marginBottom));
      x = Math.min(Math.max(x, marginX), Math.max(marginX, size.width - boxW - marginX));
      placed.push({ id: label.id, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
    }
    if (placed.length > 0) onLabels(placed);
    else onLabels([]);
  });

  return <primitive object={rig.root} />;
}

function PointerRaycaster({
  groups,
  onHover,
  onSelect,
}: {
  groups: React.RefObject<THREE.Group[]>;
  onHover: (id: string | null) => void;
  onSelect: (id: string | null) => void;
}) {
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);

  useEffect(() => {
    const dom = gl.domElement;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let hovered: string | null = null;
    let downX = 0;
    let downY = 0;

    const pick = (event: PointerEvent): string | null => {
      const groupList = groups.current ?? [];
      if (groupList.length === 0) return null;
      const rect = dom.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(groupList, true);
      for (const hit of hits) {
        const object = hit.object as THREE.Mesh;
        if (!object.visible) continue;
        let hiddenAncestor = false;
        let current: THREE.Object3D | null = object;
        while (current) {
          if (!current.visible) {
            hiddenAncestor = true;
            break;
          }
          current = current.parent;
        }
        if (hiddenAncestor) continue;
        if (typeof object.userData.structureId === "string" && object.userData.clickable !== false) {
          return object.userData.structureId as string;
        }
      }
      return null;
    };

    const handleMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const id = pick(event);
      if (id !== hovered) {
        hovered = id;
        onHover(id);
        setCanvasCursor(dom, id ? "pointer" : "grab");
      }
    };
    const handleLeave = () => {
      if (hovered) {
        hovered = null;
        onHover(null);
        setCanvasCursor(dom, "grab");
      }
    };
    const handleDown = (event: PointerEvent) => {
      downX = event.clientX;
      downY = event.clientY;
    };
    const handleClick = (event: MouseEvent) => {
      if (Math.abs(event.clientX - downX) > 6 || Math.abs(event.clientY - downY) > 6) return;
      const id = pick(event as unknown as PointerEvent);
      if (id) onSelect(id);
    };

    setCanvasCursor(dom, "grab");
    dom.addEventListener("pointermove", handleMove);
    dom.addEventListener("pointerleave", handleLeave);
    dom.addEventListener("pointerdown", handleDown);
    dom.addEventListener("click", handleClick);
    return () => {
      dom.removeEventListener("pointermove", handleMove);
      dom.removeEventListener("pointerleave", handleLeave);
      dom.removeEventListener("pointerdown", handleDown);
      dom.removeEventListener("click", handleClick);
    };
  }, [camera, gl, groups, onHover, onSelect]);

  return null;
}

function cameraGoal(
  view: CameraView,
  mode: ViewerMode,
  selectedId: string | null,
  jointId: JointPresetId | null,
  compare: boolean,
  variant: AnatomyVariant,
  narrow = false,
): { target: THREE.Vector3; position: THREE.Vector3 } {
  // Frame the full body prominently by default (owner feedback: model was too small).
  const target = new THREE.Vector3(0, variant === "compact" ? -0.1 : -0.05, 0);
  let distance = variant === "hero" ? 3.6 : variant === "compact" ? 4.0 : 3.55;

  if (mode === "isolate" && selectedId) {
    const structure = getStructure(selectedId);
    if (structure) {
      const { min, max } = structure.bbox;
      const cx = (min[0] + max[0]) / 2;
      const cy = (min[1] + max[1]) / 2 + MODEL_ROOT_OFFSET_Y;
      const cz = (min[2] + max[2]) / 2;
      target.set(cx, cy, cz);
      const size = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
      distance = clamp(size * 3.1 + 0.38, 0.48, 4.4);
    }
  } else if (mode === "joint" && jointId) {
    const preset = JOINT_CAMERA[jointId];
    target.set(preset.target[0], preset.target[1], preset.target[2]);
    distance = preset.distance;
  }

  if (compare) {
    distance = Math.max(distance * 1.35, 5.2);
    target.set(0, -0.05, 0);
  }

  // Portrait phone stages have a large bottom control dock; pull back slightly
  // and raise the body so the whole model stays above the controls.
  if (narrow && variant !== "hero") {
    distance *= compare ? 1.18 : 1.08;
    target.y = compare ? -0.18 : -0.22;
  }

  const dir = VIEW_DIRECTIONS[view];
  const position = target.clone().addScaledVector(dir, distance);
  return { target, position };
}

function CameraRig({
  view,
  mode,
  selectedId,
  jointId,
  compare,
  variant,
  cameraNonce,
}: {
  view: CameraView;
  mode: ViewerMode;
  selectedId: string | null;
  jointId: JointPresetId | null;
  compare: boolean;
  variant: AnatomyVariant;
  cameraNonce: number;
}) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const controls = useThree((state) => state.controls) as unknown as
    | { target: THREE.Vector3; update: () => void }
    | null;
  const invalidate = useThree((state) => state.invalidate);
  const narrow = size.width > 0 && size.width < 520;
  const goal = useMemo(
    () => cameraGoal(view, mode, selectedId, jointId, compare, variant, narrow),
    [view, mode, selectedId, jointId, compare, variant, narrow],
  );
  const animating = useRef(true);
  const first = useRef(true);
  const goalKey = useRef("");

  useEffect(() => {
    if (!controls) return;
    const key = `${cameraNonce}|${goal.position.toArray().map((v) => v.toFixed(3)).join(",")}|${goal.target
      .toArray()
      .map((v) => v.toFixed(3))
      .join(",")}`;
    if (key === goalKey.current) return;
    goalKey.current = key;
    if (first.current) {
      first.current = false;
      camera.position.copy(goal.position);
      controls.target.copy(goal.target);
      controls.update();
      animating.current = false;
      invalidate();
      return;
    }
    animating.current = true;
    invalidate();
  }, [goal, controls, camera, cameraNonce, invalidate]);

  useFrame((_, delta) => {
    if (!controls) return;
    if (animating.current) {
      const alpha = 1 - Math.exp(-7 * Math.min(delta, 0.05));
      camera.position.lerp(goal.position, alpha);
      controls.target.lerp(goal.target, alpha);
      controls.update();
      if (camera.position.distanceTo(goal.position) < 0.006 && controls.target.distanceTo(goal.target) < 0.004) {
        camera.position.copy(goal.position);
        controls.target.copy(goal.target);
        animating.current = false;
      }
      invalidate();
    }
  });

  return null;
}

function AxisGuide({ scale = 1 }: { scale?: number }) {
  const lines = useMemo(() => {
    const group = new THREE.Group();
    const makeLine = (from: [number, number, number], to: [number, number, number], color: string) => {
      const geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(...from),
        new THREE.Vector3(...to),
      ]);
      const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.72 });
      return new THREE.Line(geometry, material);
    };
    group.add(makeLine([0, -0.9 * scale, 0], [0, 1.0 * scale, 0], "#7ddc9f"));
    group.add(makeLine([-0.85 * scale, 0, 0], [0.85 * scale, 0, 0], "#ef9187"));
    group.add(makeLine([0, 0, -0.7 * scale], [0, 0, 0.85 * scale], "#74b9ef"));
    return group;
  }, [scale]);

  useEffect(() => {
    return () => {
      lines.traverse((object) => {
        const line = object as THREE.Line;
        if (line.geometry) line.geometry.dispose();
        if (line.material) {
          const materials = Array.isArray(line.material) ? line.material : [line.material];
          materials.forEach((material) => material.dispose());
        }
      });
    };
  }, [lines]);

  return <primitive object={lines} />;
}

function PlaneGuides() {
  const guides = useMemo(() => {
    const group = new THREE.Group();
    const addPlane = (
      width: number,
      height: number,
      color: string,
      rotation: [number, number, number],
      position: [number, number, number],
    ) => {
      const geometry = new THREE.PlaneGeometry(width, height);
      const material = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.075,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
      mesh.position.set(position[0], position[1], position[2]);
      group.add(mesh);

      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geometry),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.45 }),
      );
      edges.rotation.copy(mesh.rotation);
      edges.position.copy(mesh.position);
      group.add(edges);
    };
    // Sagittal (median), frontal (coronal), transverse planes.
    addPlane(1.05, 1.95, "#55d6cf", [0, Math.PI / 2, 0], [0, 0, 0]);
    addPlane(1.35, 1.95, "#7ec8ef", [0, 0, 0], [0, 0, 0]);
    addPlane(1.35, 1.05, "#8fe0c2", [-Math.PI / 2, 0, 0], [0, 0, 0]);
    return group;
  }, []);

  useEffect(() => {
    return () => {
      guides.traverse((object) => {
        const mesh = object as THREE.Mesh | THREE.LineSegments;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          materials.forEach((material) => material.dispose());
        }
      });
    };
  }, [guides]);

  return (
    <group>
      <AxisGuide />
      <primitive object={guides} />
    </group>
  );
}

function SoftShadow() {
  const texture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 128;
    const context = canvas.getContext("2d");
    if (!context) return null;
    const gradient = context.createRadialGradient(128, 64, 4, 128, 64, 122);
    gradient.addColorStop(0, "rgba(3, 23, 36, 0.48)");
    gradient.addColorStop(0.55, "rgba(3, 23, 36, 0.18)");
    gradient.addColorStop(1, "rgba(3, 23, 36, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 256, 128);
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    return result;
  }, []);

  useEffect(() => () => texture?.dispose(), [texture]);

  if (!texture) return null;
  return (
    <mesh position={[0, -0.865, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-1}>
      <planeGeometry args={[2.2, 1.2]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} opacity={0.82} />
    </mesh>
  );
}

function SceneContent(props: AnatomySceneProps) {
  const {
    mode,
    selectedId,
    jointId,
    hiddenIds,
    highlightIds,
    motion,
    progress,
    playing,
    speed,
    compare,
    view,
    planes,
    labels,
    autoRotate = false,
    variant,
    cameraNonce,
    onSelect,
    onHover,
    onReady,
    onProgressTick,
    onPlaybackEnd,
    onLabels,
    onInteractionChange,
  } = props;

  const gltf = useGLTF(ANATOMY_SOURCE.asset);
  const geometries = useMemo(() => extractGeometries(gltf), [gltf]);
  const materials = useMemo(() => createMaterials(), []);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [interacting, setInteracting] = useState(false);
  const groupsRef = useRef<THREE.Group[]>([]);
  const handlersRef = useRef({ onSelect, onHover, onReady, onProgressTick, onPlaybackEnd, onLabels, onInteractionChange });
  const labelCacheRef = useRef<ProjectedLabel[]>([]);

  useEffect(() => {
    handlersRef.current = { onSelect, onHover, onReady, onProgressTick, onPlaybackEnd, onLabels, onInteractionChange };
  });

  useEffect(() => {
    return () => {
      for (const geometry of geometries.values()) geometry.dispose();
      disposeMaterials(materials);
    };
  }, [geometries, materials]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => handlersRef.current.onReady());
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const register = useCallback((role: "primary" | "secondary", group: THREE.Group | null) => {
    if (role === "primary") {
      groupsRef.current[0] = group as THREE.Group;
    } else {
      groupsRef.current[1] = group as THREE.Group;
    }
    groupsRef.current = groupsRef.current.filter(Boolean);
  }, []);

  const handleHover = useCallback((id: string | null) => {
    setHoveredId(id);
    handlersRef.current.onHover(id);
  }, []);

  const handleSelect = useCallback((id: string | null) => {
    handlersRef.current.onSelect(id);
  }, []);

  const handleLabels = useCallback((next: ProjectedLabel[]) => {
    const previous = labelCacheRef.current;
    const same =
      previous.length === next.length &&
      previous.every(
        (item, index) =>
          item.id === next[index]?.id &&
          Math.abs(item.x - next[index].x) < 1.5 &&
          Math.abs(item.y - next[index].y) < 1.5,
      );
    if (same) return;
    labelCacheRef.current = next;
    handlersRef.current.onLabels(next);
  }, []);

  const labelIds = useMemo(() => {
    if (!labels) return [];
    const ids: string[] = [];
    if (selectedId) ids.push(selectedId);
    for (const id of highlightIds) {
      if (!ids.includes(id) && ids.length < 4) ids.push(id);
    }
    return ids;
  }, [labels, selectedId, highlightIds]);

  const handleInteractStart = useCallback(() => {
    setInteracting(true);
    handlersRef.current.onInteractionChange(true);
  }, []);
  const handleInteractEnd = useCallback(() => {
    setInteracting(false);
    handlersRef.current.onInteractionChange(false);
  }, []);

  // When labels are switched off or targets disappear, clear stale overlay labels.
  useEffect(() => {
    if (labelIds.length === 0 && labelCacheRef.current.length > 0) {
      labelCacheRef.current = [];
      handlersRef.current.onLabels([]);
    }
  }, [labelIds]);

  return (
    <>
      <ambientLight intensity={1.15} />
      <hemisphereLight args={["#effcff", "#123047", 1.1]} />
      <directionalLight position={[3, 4, 5]} intensity={2.5} color="#fff4e6" />
      <directionalLight position={[-4, 1.5, 2]} intensity={1.25} color="#8ee0e6" />
      <directionalLight position={[0, 2, -4]} intensity={1.75} color="#54bed0" />

      <SoftShadow />
      <RigInstance
        geometries={geometries}
        materials={materials}
        role="primary"
        offsetX={compare ? -0.54 : 0}
        scale={compare ? 0.82 : 1}
        mode={mode}
        selectedId={selectedId}
        jointId={jointId}
        hiddenIds={hiddenIds}
        hoveredId={hoveredId}
        highlightIds={highlightIds}
        motion={motion}
        progress={progress}
        playing={playing}
        speed={speed}
        labelIds={roleLabels(labelIds, compare)}
        register={register}
        onProgressTick={handleProgressTick}
        onPlaybackEnd={handlePlaybackEnd}
        onLabels={handleLabels}
      />
      {compare && (
        <RigInstance
          geometries={geometries}
          materials={materials}
          role="secondary"
          offsetX={0.54}
          scale={0.82}
          mode={mode}
          selectedId={selectedId}
          jointId={jointId}
          hiddenIds={hiddenIds}
          hoveredId={hoveredId}
          highlightIds={highlightIds}
          motion={motion}
          progress={progress}
          playing={playing}
          speed={speed}
          labelIds={[]}
          register={register}
          onProgressTick={handleProgressTick}
          onPlaybackEnd={handlePlaybackEnd}
          onLabels={handleLabels}
        />
      )}

      {planes && <PlaneGuides />}

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.085}
        enablePan={false}
        rotateSpeed={0.72}
        zoomSpeed={0.8}
        minDistance={0.4}
        maxDistance={9}
        minPolarAngle={0.12}
        maxPolarAngle={Math.PI * 0.92}
        target={[0, 0, 0]}
        autoRotate={Boolean(autoRotate)}
        autoRotateSpeed={0.55}
        onStart={handleInteractStart}
        onEnd={handleInteractEnd}
      />
      <CameraRig
        view={view}
        mode={mode}
        selectedId={selectedId}
        jointId={jointId}
        compare={compare}
        variant={variant}
        cameraNonce={cameraNonce}
      />
      <PointerRaycaster groups={groupsRef} onHover={handleHover} onSelect={handleSelect} />
      <ActiveController continuous={playing || Boolean(autoRotate) || interacting} />
    </>
  );

  function roleLabels(ids: string[], isCompare: boolean) {
    return isCompare ? [] : ids;
  }

  function handleProgressTick(value: number) {
    handlersRef.current.onProgressTick(value);
  }

  function handlePlaybackEnd() {
    handlersRef.current.onPlaybackEnd();
  }
}

function ActiveController({ continuous }: { continuous: boolean }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    invalidate();
  }, [continuous, invalidate]);
  return null;
}

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

export default function AnatomyScene(props: AnatomySceneProps) {
  const reducedMotion = usePrefersReducedMotion();
  const { playing, autoRotate, variant, view, onInteractionChange } = props;
  const [interacting, setInteracting] = useState(false);
  const continuous = playing || (Boolean(autoRotate) && !reducedMotion) || interacting;

  useEffect(() => {
    if (!autoRotate || !reducedMotion) return;
    // When reduced motion is requested, callers should not auto-rotate.
  }, [autoRotate, reducedMotion]);

  return (
    <Canvas
      dpr={[1, variant === "compact" || variant === "hero" ? 1.35 : 1.6]}
      frameloop={continuous ? "always" : "demand"}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      }}
      camera={{
        fov: variant === "hero" ? 29 : 28,
        near: 0.05,
        far: 60,
        position: initialCameraPosition(view),
      }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.06;
        gl.outputColorSpace = THREE.SRGBColorSpace;
      }}
    >
      <Suspense fallback={null}>
        <SceneContent {...props} autoRotate={Boolean(autoRotate) && !reducedMotion} onInteractionChange={(active) => { setInteracting(active); onInteractionChange(active); }} />
      </Suspense>
    </Canvas>
  );
}
