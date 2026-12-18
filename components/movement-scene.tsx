"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import type { ConceptMotion, JointId, ViewerSide } from "@/lib/movement-motion";

const BODY = "#d9e3dd";
const LIMB_STATIC = "#c7d5cd";
const LIMB_MOVING = "#b9cac2";
const JOINT_IDLE = "#e5b99c";
const JOINT_ACTIVE = "#f29c78";

function Joint({
  active = false,
  position = [0, 0, 0],
}: {
  active?: boolean;
  position?: [number, number, number];
}) {
  return (
    <mesh position={position}>
      <sphereGeometry args={[active ? 0.088 : 0.062, 20, 20]} />
      <meshStandardMaterial
        color={active ? JOINT_ACTIVE : JOINT_IDLE}
        emissive={active ? "#d87957" : "#000000"}
        emissiveIntensity={active ? 0.45 : 0}
        roughness={0.55}
      />
    </mesh>
  );
}

function ConceptualFigure({ progress, motion }: { progress: number; motion: ConceptMotion }) {
  const shoulderR = useRef<Group>(null);
  const elbowR = useRef<Group>(null);
  const wristR = useRef<Group>(null);
  const hipR = useRef<Group>(null);
  const kneeR = useRef<Group>(null);
  const ankleR = useRef<Group>(null);
  const highlight: JointId = motion.activeJoint;

  useFrame(() => {
    const p = Math.max(0, Math.min(1, progress));

    for (const joint of [shoulderR, elbowR, wristR, hipR, kneeR, ankleR]) {
      joint.current?.rotation.set(0, 0, 0);
    }

    switch (motion.kind) {
      case "shoulder-abduction":
        if (shoulderR.current) shoulderR.current.rotation.z = p * 1.45;
        break;
      case "shoulder-flexion":
        if (shoulderR.current) shoulderR.current.rotation.x = -p * 1.65;
        break;
      case "elbow-flexion":
        if (shoulderR.current) shoulderR.current.rotation.x = -0.18;
        if (elbowR.current) elbowR.current.rotation.x = -p * 1.85;
        break;
      case "forearm-pronation":
        if (shoulderR.current) shoulderR.current.rotation.x = -0.22;
        if (elbowR.current) elbowR.current.rotation.x = -1.42;
        if (wristR.current) wristR.current.rotation.y = p * Math.PI;
        break;
      case "forearm-supination":
        if (shoulderR.current) shoulderR.current.rotation.x = -0.22;
        if (elbowR.current) elbowR.current.rotation.x = -1.42;
        if (wristR.current) wristR.current.rotation.y = (1 - p) * Math.PI;
        break;
      case "hip-flexion":
        if (hipR.current) hipR.current.rotation.x = -p * 1.3;
        break;
      case "knee-extension":
        if (kneeR.current) kneeR.current.rotation.x = (1 - p) * 1.35;
        break;
      case "ankle-dorsiflexion":
        if (ankleR.current) ankleR.current.rotation.x = -p * 0.52;
        break;
    }
  });

  return (
    <group>
      {/* Primitive shapes are a schematic joint diagram, not an anatomical model. */}
      <mesh position={[0, 0.08, 0]}>
        <capsuleGeometry args={[0.22, 0.66, 8, 16]} />
        <meshStandardMaterial color={BODY} roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.54, 0]}>
        <capsuleGeometry args={[0.07, 0.12, 6, 12]} />
        <meshStandardMaterial color="#e9eee9" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.74, 0]}>
        <sphereGeometry args={[0.185, 24, 24]} />
        <meshStandardMaterial color={BODY} roughness={0.72} />
      </mesh>
      <mesh position={[0, -0.37, 0]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.2, 0.14, 6, 16]} />
        <meshStandardMaterial color={BODY} roughness={0.72} />
      </mesh>

      {/* Static left arm */}
      <group position={[-0.29, 0.38, 0]}>
        <mesh position={[0, -0.19, 0]}>
          <capsuleGeometry args={[0.07, 0.28, 6, 12]} />
          <meshStandardMaterial color={LIMB_STATIC} roughness={0.65} />
        </mesh>
        <Joint position={[0, -0.4, 0]} />
        <mesh position={[0, -0.57, 0]}>
          <capsuleGeometry args={[0.06, 0.24, 6, 12]} />
          <meshStandardMaterial color={LIMB_STATIC} roughness={0.65} />
        </mesh>
        <Joint position={[0, -0.78, 0]} />
      </group>

      {/* Articulated right arm */}
      <group ref={shoulderR} position={[0.29, 0.38, 0]}>
        <Joint active={highlight === "shoulder-right"} />
        <mesh position={[0, -0.19, 0]}>
          <capsuleGeometry args={[0.07, 0.28, 6, 12]} />
          <meshStandardMaterial color={LIMB_MOVING} roughness={0.65} />
        </mesh>
        <Joint position={[0, -0.4, 0]} active={highlight === "elbow-right"} />
        <group ref={elbowR} position={[0, -0.4, 0]}>
          <mesh position={[0, -0.17, 0]}>
            <capsuleGeometry args={[0.06, 0.24, 6, 12]} />
            <meshStandardMaterial color={LIMB_MOVING} roughness={0.65} />
          </mesh>
          <Joint position={[0, -0.35, 0]} active={highlight === "wrist-right"} />
          <group ref={wristR} position={[0, -0.35, 0]}>
            {/* Flat hand plate with a palm marker dot and thumb bead so axial rotation is visible. */}
            <mesh position={[0, -0.1, 0]}>
              <boxGeometry args={[0.15, 0.2, 0.045]} />
              <meshStandardMaterial color="#8fbfae" roughness={0.5} />
            </mesh>
            <mesh position={[0.085, -0.06, 0]}>
              <sphereGeometry args={[0.03, 12, 12]} />
              <meshStandardMaterial color="#7bae9c" roughness={0.55} />
            </mesh>
            <mesh position={[0, -0.1, 0.028]}>
              <sphereGeometry args={[0.03, 14, 14]} />
              <meshStandardMaterial color={JOINT_ACTIVE} emissive="#d87957" emissiveIntensity={0.25} />
            </mesh>
            <mesh position={[0, -0.1, -0.028]}>
              <sphereGeometry args={[0.03, 14, 14]} />
              <meshStandardMaterial color="#2f5b52" roughness={0.6} />
            </mesh>
          </group>
        </group>
      </group>

      {/* Static left leg */}
      <group position={[-0.13, -0.42, 0]}>
        <mesh position={[0, -0.25, 0]}>
          <capsuleGeometry args={[0.085, 0.34, 6, 12]} />
          <meshStandardMaterial color={LIMB_STATIC} roughness={0.68} />
        </mesh>
        <Joint position={[0, -0.5, 0]} />
        <mesh position={[0, -0.73, 0]}>
          <capsuleGeometry args={[0.07, 0.32, 6, 12]} />
          <meshStandardMaterial color={LIMB_STATIC} roughness={0.68} />
        </mesh>
        <Joint position={[0, -0.97, 0]} />
        <mesh position={[0, -1.005, 0.1]}>
          <boxGeometry args={[0.13, 0.075, 0.28]} />
          <meshStandardMaterial color="#bfcfc7" roughness={0.65} />
        </mesh>
      </group>

      {/* Articulated right leg */}
      <group ref={hipR} position={[0.13, -0.42, 0]}>
        <Joint active={highlight === "hip-right"} />
        <mesh position={[0, -0.25, 0]}>
          <capsuleGeometry args={[0.085, 0.34, 6, 12]} />
          <meshStandardMaterial color={LIMB_MOVING} roughness={0.68} />
        </mesh>
        <Joint position={[0, -0.5, 0]} active={highlight === "knee-right"} />
        <group ref={kneeR} position={[0, -0.5, 0]}>
          <mesh position={[0, -0.23, 0]}>
            <capsuleGeometry args={[0.07, 0.32, 6, 12]} />
            <meshStandardMaterial color={LIMB_MOVING} roughness={0.68} />
          </mesh>
          <Joint position={[0, -0.47, 0]} active={highlight === "ankle-right"} />
          <group ref={ankleR} position={[0, -0.47, 0]}>
            <mesh position={[0, -0.035, 0.1]}>
              <boxGeometry args={[0.13, 0.075, 0.28]} />
              <meshStandardMaterial color="#a8c4b8" roughness={0.6} />
            </mesh>
            <mesh position={[0, -0.035, 0.25]}>
              <sphereGeometry args={[0.045, 14, 14]} />
              <meshStandardMaterial color={JOINT_ACTIVE} emissive="#d87957" emissiveIntensity={0.2} />
            </mesh>
          </group>
        </group>
      </group>

      <mesh position={[0, -1.475, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.05, 64]} />
        <meshBasicMaterial color="#233b3d" transparent opacity={0.44} />
      </mesh>
    </group>
  );
}

export default function MovementScene({
  progress,
  view,
  motion,
}: {
  progress: number;
  view: ViewerSide;
  motion: ConceptMotion;
}) {
  const cameraPosition: [number, number, number] =
    view === "front" ? [1.5, 0.15, 5.9] : [6, 0.15, 0.6];

  return (
    <Canvas
      key={view}
      camera={{ position: cameraPosition, fov: 36 }}
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: false }}
    >
      <color attach="background" args={["#142326"]} />
      <ambientLight intensity={1.75} />
      <directionalLight position={[3, 5, 5]} intensity={3.2} />
      <directionalLight position={[-4, 1, -3]} intensity={1.2} color="#73c7b1" />
      <ConceptualFigure progress={progress} motion={motion} />
      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={3.2}
        maxDistance={9}
        target={[0, -0.3, 0]}
      />
    </Canvas>
  );
}
