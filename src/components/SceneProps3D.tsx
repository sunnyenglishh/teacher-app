"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGameStore, type SceneProp3D } from "@/store/gameStore";

function Cow3D() {
  const tailRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (tailRef.current) {
      tailRef.current.rotation.z = Math.sin(state.clock.getElapsedTime() * 6) * 0.45;
    }
  });
  return (
    <group scale={0.78}>
      {/* Body */}
      <mesh position={[0, 0.35, 0]} castShadow>
        <boxGeometry args={[0.68, 0.42, 0.38]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.6} />
      </mesh>
      {/* Black Cow Spots */}
      <mesh position={[-0.1, 0.4, 0.195]}>
        <sphereGeometry args={[0.11, 12, 12]} />
        <meshStandardMaterial color="#1e293b" roughness={0.7} />
      </mesh>
      <mesh position={[0.16, 0.32, 0.195]}>
        <sphereGeometry args={[0.09, 12, 12]} />
        <meshStandardMaterial color="#1e293b" roughness={0.7} />
      </mesh>
      {/* Head */}
      <mesh position={[0.42, 0.5, 0]} castShadow>
        <boxGeometry args={[0.28, 0.28, 0.28]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.6} />
      </mesh>
      {/* Pink Snout */}
      <mesh position={[0.56, 0.43, 0]}>
        <boxGeometry args={[0.12, 0.14, 0.22]} />
        <meshStandardMaterial color="#f9a8d4" roughness={0.5} />
      </mesh>
      {/* Eyes */}
      <mesh position={[0.52, 0.56, 0.11]}>
        <sphereGeometry args={[0.032, 8, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.52, 0.56, -0.11]}>
        <sphereGeometry args={[0.032, 8, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      {/* Horns */}
      <mesh position={[0.38, 0.68, 0.09]} rotation={[0.3, 0, -0.2]}>
        <coneGeometry args={[0.035, 0.13, 8]} />
        <meshStandardMaterial color="#fde68a" roughness={0.5} />
      </mesh>
      <mesh position={[0.38, 0.68, -0.09]} rotation={[-0.3, 0, -0.2]}>
        <coneGeometry args={[0.035, 0.13, 8]} />
        <meshStandardMaterial color="#fde68a" roughness={0.5} />
      </mesh>
      {/* 4 Legs */}
      {[
        [-0.22, 0.06, 0.12],
        [0.22, 0.06, 0.12],
        [-0.22, 0.06, -0.12],
        [0.22, 0.06, -0.12],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]}>
          <cylinderGeometry args={[0.045, 0.045, 0.28, 8]} />
          <meshStandardMaterial color="#e2e8f0" />
        </mesh>
      ))}
      {/* Wagging Tail */}
      <mesh ref={tailRef} position={[-0.38, 0.36, 0]} rotation={[0, 0, 0.4]}>
        <cylinderGeometry args={[0.018, 0.012, 0.28, 6]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
    </group>
  );
}

function Hand3D() {
  const fingersRef = useRef<THREE.Group>(null);
  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (fingersRef.current) {
      fingersRef.current.children.forEach((child, i) => {
        child.rotation.x = Math.sin(t * 4.5 + i * 0.7) * 0.22;
      });
    }
  });
  return (
    <group scale={0.95}>
      {/* Palm */}
      <mesh position={[0, 0.2, 0]} castShadow>
        <boxGeometry args={[0.34, 0.34, 0.11]} />
        <meshStandardMaterial color="#fdba74" roughness={0.5} />
      </mesh>
      {/* 5 Wiggling Fingers */}
      <group ref={fingersRef}>
        {/* Thumb */}
        <mesh position={[-0.22, 0.24, 0.02]} rotation={[0, 0, 0.65]}>
          <capsuleGeometry args={[0.038, 0.15, 6, 10]} />
          <meshStandardMaterial color="#fdba74" roughness={0.5} />
        </mesh>
        {/* Index, Middle, Ring, Pinky */}
        {[
          [-0.12, 0.48, 0.2],
          [-0.04, 0.52, 0.24],
          [0.05, 0.5, 0.22],
          [0.13, 0.45, 0.16],
        ].map(([x, y, len], i) => (
          <mesh key={i} position={[x, y, 0]}>
            <capsuleGeometry args={[0.034, len, 6, 10]} />
            <meshStandardMaterial color="#fdba74" roughness={0.5} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Lion3D() {
  return (
    <group scale={0.85}>
      {/* Body */}
      <mesh position={[0, 0.28, 0]} castShadow>
        <boxGeometry args={[0.56, 0.34, 0.32]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.65} />
      </mesh>
      {/* Fluffy Mane */}
      <mesh position={[0.32, 0.45, 0]}>
        <dodecahedronGeometry args={[0.25, 1]} />
        <meshStandardMaterial color="#b45309" roughness={0.8} />
      </mesh>
      {/* Face */}
      <mesh position={[0.42, 0.45, 0]}>
        <sphereGeometry args={[0.16, 14, 14]} />
        <meshStandardMaterial color="#fbbf24" roughness={0.55} />
      </mesh>
      {/* Eyes & Nose */}
      <mesh position={[0.55, 0.5, 0.06]}>
        <sphereGeometry args={[0.026, 8, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.55, 0.5, -0.06]}>
        <sphereGeometry args={[0.026, 8, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.58, 0.43, 0]}>
        <sphereGeometry args={[0.032, 8, 8]} />
        <meshStandardMaterial color="#78350f" />
      </mesh>
      {/* Legs */}
      {[
        [-0.18, 0.04, 0.1],
        [0.18, 0.04, 0.1],
        [-0.18, 0.04, -0.1],
        [0.18, 0.04, -0.1],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]}>
          <cylinderGeometry args={[0.045, 0.045, 0.24, 8]} />
          <meshStandardMaterial color="#d97706" />
        </mesh>
      ))}
    </group>
  );
}

function Elephant3D() {
  const trunkRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (trunkRef.current) {
      trunkRef.current.rotation.z = -0.35 + Math.sin(state.clock.getElapsedTime() * 3.5) * 0.25;
    }
  });
  return (
    <group scale={0.78}>
      <mesh position={[0, 0.35, 0]} castShadow>
        <sphereGeometry args={[0.36, 16, 16]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.7} />
      </mesh>
      <mesh position={[0.36, 0.48, 0]} castShadow>
        <sphereGeometry args={[0.24, 16, 16]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.7} />
      </mesh>
      {/* Big Floppy Ears */}
      <mesh position={[0.28, 0.52, 0.24]} rotation={[0, 0.3, 0]}>
        <boxGeometry args={[0.06, 0.3, 0.22]} />
        <meshStandardMaterial color="#64748b" />
      </mesh>
      <mesh position={[0.28, 0.52, -0.24]} rotation={[0, -0.3, 0]}>
        <boxGeometry args={[0.06, 0.3, 0.22]} />
        <meshStandardMaterial color="#64748b" />
      </mesh>
      {/* Waving Trunk */}
      <mesh ref={trunkRef} position={[0.58, 0.34, 0]} rotation={[0, 0, -0.35]}>
        <cylinderGeometry args={[0.065, 0.04, 0.38, 10]} />
        <meshStandardMaterial color="#94a3b8" />
      </mesh>
      {/* Tusks */}
      <mesh position={[0.52, 0.38, 0.09]} rotation={[0, 0, -1.1]}>
        <coneGeometry args={[0.025, 0.16, 8]} />
        <meshStandardMaterial color="#fef9c3" />
      </mesh>
      <mesh position={[0.52, 0.38, -0.09]} rotation={[0, 0, -1.1]}>
        <coneGeometry args={[0.025, 0.16, 8]} />
        <meshStandardMaterial color="#fef9c3" />
      </mesh>
    </group>
  );
}

function Fish3D() {
  const tailRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (tailRef.current) {
      tailRef.current.rotation.y = Math.sin(state.clock.getElapsedTime() * 8) * 0.45;
    }
  });
  return (
    <group scale={0.9}>
      <mesh scale={[1.35, 0.85, 0.55]} castShadow>
        <sphereGeometry args={[0.24, 16, 16]} />
        <meshStandardMaterial color="#f97316" roughness={0.3} />
      </mesh>
      {/* White Clownfish Stripe */}
      <mesh position={[0.04, 0, 0]} scale={[0.35, 0.88, 0.58]}>
        <sphereGeometry args={[0.24, 14, 14]} />
        <meshStandardMaterial color="#ffffff" roughness={0.3} />
      </mesh>
      {/* Tail Fin */}
      <mesh ref={tailRef} position={[-0.36, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[0.18, 0.24, 4]} />
        <meshStandardMaterial color="#fb923c" />
      </mesh>
      {/* Eye */}
      <mesh position={[0.2, 0.06, 0.1]}>
        <sphereGeometry args={[0.035, 8, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
    </group>
  );
}

function Pet3D({ color, pointyEars }: { color: string; pointyEars?: boolean }) {
  return (
    <group scale={0.85}>
      <mesh position={[0, 0.22, 0]} castShadow>
        <boxGeometry args={[0.42, 0.26, 0.26]} />
        <meshStandardMaterial color={color} roughness={0.65} />
      </mesh>
      <mesh position={[0.24, 0.42, 0]} castShadow>
        <sphereGeometry args={[0.17, 14, 14]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      {pointyEars ? (
        <>
          <mesh position={[0.22, 0.59, 0.09]}>
            <coneGeometry args={[0.05, 0.12, 6]} />
            <meshStandardMaterial color={color} />
          </mesh>
          <mesh position={[0.22, 0.59, -0.09]}>
            <coneGeometry args={[0.05, 0.12, 6]} />
            <meshStandardMaterial color={color} />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[0.2, 0.42, 0.17]} rotation={[0.3, 0, 0]}>
            <boxGeometry args={[0.09, 0.18, 0.04]} />
            <meshStandardMaterial color="#78350f" />
          </mesh>
          <mesh position={[0.2, 0.42, -0.17]} rotation={[-0.3, 0, 0]}>
            <boxGeometry args={[0.09, 0.18, 0.04]} />
            <meshStandardMaterial color="#78350f" />
          </mesh>
        </>
      )}
      <mesh position={[0.38, 0.45, 0.06]}>
        <sphereGeometry args={[0.025, 8, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.38, 0.45, -0.06]}>
        <sphereGeometry args={[0.025, 8, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
    </group>
  );
}

function Fruit3D({ color, scale = [1, 1, 1] as [number, number, number] }: { color: string; scale?: [number, number, number] }) {
  return (
    <group>
      <mesh scale={scale} castShadow>
        <sphereGeometry args={[0.26, 20, 20]} />
        <meshStandardMaterial color={color} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.28 * scale[1], 0]}>
        <cylinderGeometry args={[0.02, 0.025, 0.12, 8]} />
        <meshStandardMaterial color="#78350f" />
      </mesh>
      <mesh position={[0.09, 0.3 * scale[1], 0]} rotation={[0, 0, -0.5]}>
        <boxGeometry args={[0.14, 0.05, 0.07]} />
        <meshStandardMaterial color="#22c55e" />
      </mesh>
    </group>
  );
}

function House3D() {
  return (
    <group scale={0.85}>
      <mesh position={[0, 0.22, 0]} castShadow>
        <boxGeometry args={[0.52, 0.44, 0.46]} />
        <meshStandardMaterial color="#fef3c7" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.58, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[0.45, 0.34, 4]} />
        <meshStandardMaterial color="#ef4444" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.14, 0.235]}>
        <boxGeometry args={[0.14, 0.24, 0.02]} />
        <meshStandardMaterial color="#92400e" />
      </mesh>
    </group>
  );
}

function Lotus3D() {
  return (
    <group scale={0.95}>
      <mesh position={[0, 0.05, 0]}>
        <sphereGeometry args={[0.11, 12, 12]} />
        <meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.4} />
      </mesh>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const a = (i / 8) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * 0.17, 0.08, Math.sin(a) * 0.17]}
            rotation={[Math.sin(a) * 0.5, -a, Math.cos(a) * 0.5]}
          >
            <sphereGeometry args={[0.1, 10, 10]} />
            <meshStandardMaterial color="#f472b6" roughness={0.4} />
          </mesh>
        );
      })}
    </group>
  );
}

function Ship3D() {
  return (
    <group scale={0.85}>
      <mesh position={[0, 0.08, 0]} castShadow>
        <boxGeometry args={[0.68, 0.2, 0.28]} />
        <meshStandardMaterial color="#b45309" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.42, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.56, 8]} />
        <meshStandardMaterial color="#78350f" />
      </mesh>
      <mesh position={[0.12, 0.45, 0]}>
        <boxGeometry args={[0.28, 0.34, 0.03]} />
        <meshStandardMaterial color="#f8fafc" emissive="#e0f2fe" emissiveIntensity={0.3} />
      </mesh>
    </group>
  );
}

function Umbrella3D() {
  return (
    <group scale={0.9} rotation={[0, 0, -0.15]}>
      <mesh position={[0, 0.35, 0]} castShadow>
        <coneGeometry args={[0.38, 0.22, 12]} />
        <meshStandardMaterial color="#ec4899" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.018, 0.018, 0.45, 8]} />
        <meshStandardMaterial color="#334155" metalness={0.6} />
      </mesh>
    </group>
  );
}

function Kite3D() {
  return (
    <group scale={0.85} rotation={[0, 0, 0.2]}>
      <mesh castShadow>
        <octahedronGeometry args={[0.3, 0]} />
        <meshStandardMaterial color="#facc15" emissive="#f59e0b" emissiveIntensity={0.35} />
      </mesh>
      <mesh position={[0, -0.38, 0]}>
        <coneGeometry args={[0.08, 0.2, 4]} />
        <meshStandardMaterial color="#ef4444" />
      </mesh>
    </group>
  );
}

function PlantPot3D() {
  return (
    <group scale={0.9}>
      <mesh position={[0, 0.12, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.14, 0.26, 12]} />
        <meshStandardMaterial color="#ea580c" roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.38, 0]}>
        <sphereGeometry args={[0.2, 14, 14]} />
        <meshStandardMaterial color="#22c55e" roughness={0.6} />
      </mesh>
      <mesh position={[0.12, 0.44, 0.06]}>
        <sphereGeometry args={[0.13, 12, 12]} />
        <meshStandardMaterial color="#16a34a" roughness={0.6} />
      </mesh>
    </group>
  );
}

function Sun3D() {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (ref.current) ref.current.rotation.z = state.clock.getElapsedTime() * 0.8;
  });
  return (
    <group ref={ref} scale={0.9}>
      <mesh>
        <sphereGeometry args={[0.24, 18, 18]} />
        <meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={1.1} />
      </mesh>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const a = (i / 8) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0]} rotation={[0, 0, a - Math.PI / 2]}>
            <coneGeometry args={[0.055, 0.16, 6]} />
            <meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={0.8} />
          </mesh>
        );
      })}
    </group>
  );
}

function FlyingNotes3D() {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (ref.current) {
      ref.current.children.forEach((c, i) => {
        c.position.y = Math.sin(t * 3 + i * 1.4) * 0.3 + i * 0.14;
        c.rotation.x = t * 2 + i;
        c.rotation.z = Math.cos(t * 2.5 + i) * 0.7;
      });
    }
  });
  return (
    <group ref={ref}>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[(i - 1.5) * 0.22, 0.2, (i % 2) * 0.15]}>
          <boxGeometry args={[0.22, 0.015, 0.28]} />
          <meshStandardMaterial color="#fef9c3" />
        </mesh>
      ))}
    </group>
  );
}

function RenderProp({ prop }: { prop: SceneProp3D }) {
  switch (prop) {
    case "cow":
      return <Cow3D />;
    case "hand":
      return <Hand3D />;
    case "lion":
      return <Lion3D />;
    case "elephant":
      return <Elephant3D />;
    case "fish":
      return <Fish3D />;
    case "dog":
      return <Pet3D color="#b45309" />;
    case "cat":
      return <Pet3D color="#fb923c" pointyEars />;
    case "apple":
      return <Fruit3D color="#ef4444" />;
    case "mango":
      return <Fruit3D color="#facc15" scale={[0.85, 1.2, 0.85]} />;
    case "tomato":
      return <Fruit3D color="#dc2626" scale={[1.1, 0.88, 1.1]} />;
    case "pomegranate":
      return <Fruit3D color="#be123c" />;
    case "ball":
      return (
        <mesh castShadow>
          <sphereGeometry args={[0.28, 18, 18]} />
          <meshStandardMaterial color="#3b82f6" roughness={0.3} />
        </mesh>
      );
    case "grapes":
      return (
        <group scale={0.85}>
          {[
            [0, 0.25, 0],
            [-0.1, 0.14, 0.05],
            [0.1, 0.14, 0.05],
            [0, 0.02, 0.08],
            [-0.08, -0.06, 0],
            [0.08, -0.06, 0],
            [0, -0.18, 0],
          ].map(([x, y, z], i) => (
            <mesh key={i} position={[x, y, z]}>
              <sphereGeometry args={[0.095, 12, 12]} />
              <meshStandardMaterial color="#9333ea" roughness={0.25} />
            </mesh>
          ))}
        </group>
      );
    case "house":
      return <House3D />;
    case "lotus":
      return <Lotus3D />;
    case "pot":
      return <PlantPot3D />;
    case "umbrella":
      return <Umbrella3D />;
    case "ship":
      return <Ship3D />;
    case "kite":
      return <Kite3D />;
    case "sun":
      return <Sun3D />;
    case "notes":
      return <FlyingNotes3D />;
    case "eye":
      return (
        <group scale={0.9}>
          <mesh>
            <sphereGeometry args={[0.24, 18, 18]} />
            <meshStandardMaterial color="#ffffff" roughness={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.2]}>
            <sphereGeometry args={[0.1, 14, 14]} />
            <meshStandardMaterial color="#2563eb" />
          </mesh>
          <mesh position={[0, 0, 0.27]}>
            <sphereGeometry args={[0.05, 12, 12]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
        </group>
      );
    default:
      return null;
  }
}

/**
 * Floating, gently animated 3D side prop matching the active question or dialogue!
 * Positioned cleanly to the right of the teacher so kids see the actual 3D Cow, Hand,
 * Lion, Elephant, Fish, Apple, Mango, Lotus, Kite, Ship, Umbrella, etc.
 */
export function SceneProps3D() {
  const sceneProp3D = useGameStore((s) => s.sceneProp3D);
  const tallyVisible = useGameStore((s) => s.tally.visible);
  const clip = useGameStore((s) => s.clip);
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.getElapsedTime();
    groupRef.current.position.y = 1.25 + Math.sin(t * 2.4) * 0.08;
    groupRef.current.rotation.y = Math.sin(t * 1.1) * 0.45;
  });

  // Hide floating props/balls during counting so the 3D board & pointer stay 100% distraction-free!
  if (!sceneProp3D || tallyVisible || clip === "counting") return null;

  return (
    <group ref={groupRef} position={[1.15, 1.25, 0.4]}>
      <RenderProp prop={sceneProp3D} />
    </group>
  );
}
