"use client";

import { OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";

type View = "front" | "side";

function ConceptualFigure({ progress }: { progress: number }) {
  const movingArm = useRef<Group>(null);

  useFrame(() => {
    if (movingArm.current) movingArm.current.rotation.z = progress * 1.08;
  });

  return (
    <group position={[0, -0.02, 0]}>
      {/* Primitive shapes are a conceptual joint diagram, not an anatomical model. */}
      <mesh position={[0, -0.08, 0]}>
        <capsuleGeometry args={[0.24, 0.88, 8, 16]} />
        <meshStandardMaterial color="#d9e3dd" roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.72, 0]}>
        <sphereGeometry args={[0.19, 24, 24]} />
        <meshStandardMaterial color="#d9e3dd" roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.48, 0]}>
        <capsuleGeometry args={[0.105, 0.32, 6, 12]} />
        <meshStandardMaterial color="#e9eee9" roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.68, 0]}>
        <capsuleGeometry args={[0.26, 0.2, 6, 16]} />
        <meshStandardMaterial color="#d9e3dd" roughness={0.7} />
      </mesh>

      <mesh position={[0, 0.39, 0.02]}>
        <sphereGeometry args={[0.075, 24, 24]} />
        <meshStandardMaterial color="#f29c78" emissive="#d87957" emissiveIntensity={0.18} />
      </mesh>
      <group ref={movingArm} position={[0.27, 0.39, 0.02]}>
        <mesh position={[0, -0.27, 0]}>
          <capsuleGeometry args={[0.075, 0.39, 6, 12]} />
          <meshStandardMaterial color="#b9cac2" roughness={0.65} />
        </mesh>
        <mesh position={[0, -0.52, 0]}>
          <sphereGeometry args={[0.06, 18, 18]} />
          <meshStandardMaterial color="#f29c78" />
        </mesh>
        <group position={[0, -0.54, 0]} rotation={[0, 0, -0.08]}>
          <mesh position={[0, -0.23, 0]}>
            <capsuleGeometry args={[0.06, 0.34, 6, 12]} />
            <meshStandardMaterial color="#b9cac2" roughness={0.65} />
          </mesh>
          <mesh position={[0, -0.48, 0]}>
            <sphereGeometry args={[0.07, 18, 18]} />
            <meshStandardMaterial color="#e5b99c" />
          </mesh>
        </group>
      </group>

      <mesh position={[0, -0.99, -0.48]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.15, 64]} />
        <meshBasicMaterial color="#233b3d" transparent opacity={0.44} />
      </mesh>
    </group>
  );
}

export default function MovementScene({ progress, view }: { progress: number; view: View }) {
  const cameraPosition: [number, number, number] = view === "front" ? [2.4, 1.4, 6] : [6, 1.3, 0.1];

  return (
    <Canvas camera={{ position: cameraPosition, fov: 36 }} dpr={[1, 1.5]} gl={{ antialias: true, alpha: false }}>
      <color attach="background" args={["#142326"]} />
      <ambientLight intensity={1.7} />
      <directionalLight position={[3, 5, 5]} intensity={3.2} />
      <directionalLight position={[-4, 1, -3]} intensity={1.2} color="#73c7b1" />
      <ConceptualFigure progress={progress} />
      <OrbitControls makeDefault enableDamping dampingFactor={0.08} minDistance={3.3} maxDistance={9} target={[0, -0.12, 0]} />
    </Canvas>
  );
}
