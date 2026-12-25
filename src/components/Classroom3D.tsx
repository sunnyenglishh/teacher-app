"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Float, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { CharacterState, VisualDemo } from "@/types/teacher";

interface Classroom3DProps {
  state: CharacterState;
  isSpeaking: boolean;
  visualDemo: VisualDemo;
  showDemoProps: boolean;
}

/**
 * Generates a crisp CanvasTexture for the 3D Classroom Blackboard
 * so Hindi text, numbers, and emojis render sharply in WebGL.
 */
function useBlackboardTexture(demo: VisualDemo, showAnswer: boolean) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // Deep classroom chalkboard green gradient
    const grad = ctx.createLinearGradient(0, 0, 1024, 512);
    grad.addColorStop(0, "#143d2b");
    grad.addColorStop(1, "#0d2b1e");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle chalk dust texture
    ctx.fillStyle = "rgba(255,255,255,0.03)";
    for (let i = 0; i < 120; i++) {
      ctx.beginPath();
      ctx.arc(
        (i * 97) % 1024,
        (i * 53) % 512,
        ((i * 13) % 18) + 4,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Chalk border
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, 976, 464);

    // Title
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 52px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(demo.boardTitle, 512, 115);

    if (showAnswer) {
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 96px sans-serif";
      ctx.fillText(demo.boardLine1, 512, 265);

      ctx.fillStyle = "#93c5fd";
      ctx.font = "bold 62px sans-serif";
      ctx.fillText(demo.boardLine2, 512, 390);
    } else {
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 88px sans-serif";
      ctx.fillText("ध्यान से सोचो! 🤔", 512, 275);

      ctx.fillStyle = "#86efac";
      ctx.font = "bold 48px sans-serif";
      ctx.fillText("सही जवाब चुनकर दिखाओ!", 512, 385);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }, [demo, showAnswer]);

  useEffect(() => {
    return () => {
      texture?.dispose();
    };
  }, [texture]);

  return texture;
}

function Blackboard({
  demo,
  showAnswer,
}: {
  demo: VisualDemo;
  showAnswer: boolean;
}) {
  const boardTex = useBlackboardTexture(demo, showAnswer);

  return (
    <group position={[0.1, 1.45, -1.35]}>
      {/* Wooden Frame */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[3.55, 1.85, 0.12]} />
        <meshStandardMaterial color="#8b5a2b" roughness={0.65} />
      </mesh>
      {/* Chalkboard Surface */}
      <mesh position={[0, 0, 0.065]}>
        <planeGeometry args={[3.32, 1.62]} />
        {boardTex ? (
          <meshStandardMaterial map={boardTex} roughness={0.85} />
        ) : (
          <meshStandardMaterial color="#143d2b" roughness={0.85} />
        )}
      </mesh>
      {/* Chalk Tray */}
      <mesh position={[0, -0.96, 0.14]} castShadow>
        <boxGeometry args={[3.4, 0.08, 0.2]} />
        <meshStandardMaterial color="#6d431f" roughness={0.7} />
      </mesh>
      {/* White Chalk */}
      <mesh position={[-0.7, -0.9, 0.16]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.025, 0.025, 0.22, 12]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
      {/* Yellow Duster */}
      <mesh position={[0.85, -0.89, 0.16]}>
        <boxGeometry args={[0.28, 0.07, 0.1]} />
        <meshStandardMaterial color="#f59e0b" />
      </mesh>
    </group>
  );
}

function FloatingBalloons({
  demo,
  visible,
}: {
  demo: VisualDemo;
  visible: boolean;
}) {
  if (!visible) return null;

  const countA = demo.groupA ?? 2;
  const countB = demo.groupB ?? 0;
  const colorA = demo.balloonColorA ?? "#ef4444";
  const colorB = demo.balloonColorB ?? "#3b82f6";

  const balloons: { x: number; y: number; z: number; color: string; id: string }[] = [];

  for (let i = 0; i < countA; i++) {
    balloons.push({
      id: `a-${i}`,
      x: 0.45 + i * 0.36,
      y: 1.55 + (i % 2) * 0.22,
      z: -0.25 + (i % 2) * 0.15,
      color: colorA,
    });
  }

  for (let i = 0; i < countB; i++) {
    balloons.push({
      id: `b-${i}`,
      x: 0.55 + (countA + i) * 0.36,
      y: 1.5 + (i % 2) * 0.22,
      z: -0.15 - (i % 2) * 0.1,
      color: colorB,
    });
  }

  return (
    <group position={[-0.25, 0, 0]}>
      {balloons.map((b, idx) => (
        <Float
          key={b.id}
          speed={2.4 + idx * 0.2}
          rotationIntensity={0.25}
          floatIntensity={0.5}
        >
          <group position={[b.x, b.y, b.z]}>
            {/* Glossy 3D Balloon */}
            <mesh scale={[0.92, 1.15, 0.92]} castShadow>
              <sphereGeometry args={[0.19, 24, 24]} />
              <meshStandardMaterial
                color={b.color}
                roughness={0.18}
                metalness={0.08}
              />
            </mesh>
            {/* Balloon Knot */}
            <mesh position={[0, -0.23, 0]}>
              <coneGeometry args={[0.04, 0.06, 12]} />
              <meshStandardMaterial color={b.color} />
            </mesh>
            {/* String */}
            <mesh position={[0, -0.58, 0]}>
              <cylinderGeometry args={[0.006, 0.006, 0.68, 8]} />
              <meshStandardMaterial color="#e2e8f0" />
            </mesh>
          </group>
        </Float>
      ))}
    </group>
  );
}

/**
 * Full-Body Articulated 3D Cartoon Teacher
 * Walks forward when angry, points at the 3D blackboard when teaching,
 * jumps joyfully when happy/celebrating, and animates mouth while speaking.
 */
function TeacherCharacter3D({
  state,
  isSpeaking,
}: {
  state: CharacterState;
  isSpeaking: boolean;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const mouthRef = useRef<THREE.Mesh>(null);
  const leftBrowRef = useRef<THREE.Mesh>(null);
  const rightBrowRef = useRef<THREE.Mesh>(null);

  useFrame((clockState, delta) => {
    const t = clockState.clock.getElapsedTime();
    const lerpSpeed = Math.min(delta * 5, 1);

    if (!rootRef.current) return;

    // Target 3D Position & Rotation per state
    let targetX = -0.15;
    let targetZ = 0.0;
    let targetY = 0.0;
    let targetRotY = 0.05;

    if (state === "angry") {
      // Steps forward closer to the kid!
      targetX = 0.0;
      targetZ = 1.25;
      targetRotY = 0;
    } else if (state === "teaching") {
      // Steps aside next to the blackboard & balloons
      targetX = -0.95;
      targetZ = -0.25;
      targetRotY = 0.42;
    } else if (state === "happy" || state === "celebrating") {
      targetX = 0.0;
      targetZ = 0.35;
      targetY = Math.abs(Math.sin(t * 6.5)) * 0.28;
      targetRotY = Math.sin(t * 3) * 0.15;
    } else {
      targetY = Math.sin(t * 2) * 0.025;
    }

    const distToTarget =
      Math.abs(rootRef.current.position.z - targetZ) +
      Math.abs(rootRef.current.position.x - targetX);
    const isWalking = distToTarget > 0.06;

    rootRef.current.position.x = THREE.MathUtils.lerp(
      rootRef.current.position.x,
      targetX,
      lerpSpeed
    );
    rootRef.current.position.z = THREE.MathUtils.lerp(
      rootRef.current.position.z,
      targetZ,
      lerpSpeed
    );
    rootRef.current.position.y = THREE.MathUtils.lerp(
      rootRef.current.position.y,
      targetY,
      Math.min(delta * 10, 1)
    );
    rootRef.current.rotation.y = THREE.MathUtils.lerp(
      rootRef.current.rotation.y,
      targetRotY,
      lerpSpeed
    );

    // Legs walk stride when moving
    if (leftLegRef.current && rightLegRef.current) {
      const walkAngle = isWalking ? Math.sin(t * 14) * 0.45 : 0;
      leftLegRef.current.rotation.x = THREE.MathUtils.lerp(
        leftLegRef.current.rotation.x,
        walkAngle,
        0.2
      );
      rightLegRef.current.rotation.x = THREE.MathUtils.lerp(
        rightLegRef.current.rotation.x,
        -walkAngle,
        0.2
      );
    }

    // Head animation
    if (headRef.current) {
      if (state === "angry") {
        headRef.current.rotation.y = Math.sin(t * 16) * 0.18;
        headRef.current.rotation.x = 0.1;
      } else if (state === "happy" || state === "celebrating") {
        headRef.current.rotation.y = Math.sin(t * 4) * 0.12;
        headRef.current.rotation.x = -0.08 + Math.sin(t * 8) * 0.06;
      } else if (state === "teaching") {
        headRef.current.rotation.y = Math.sin(t * 2.2) * 0.2;
        headRef.current.rotation.x = -0.04;
      } else {
        headRef.current.rotation.y = Math.sin(t * 1.4) * 0.1;
        headRef.current.rotation.x = Math.sin(t * 2) * 0.03;
      }
    }

    // Arms & Pointer Stick animation
    if (leftArmRef.current && rightArmRef.current) {
      if (state === "angry") {
        leftArmRef.current.rotation.z = 0.75;
        leftArmRef.current.rotation.x = -0.35;
        rightArmRef.current.rotation.z = -0.75;
        rightArmRef.current.rotation.x = -0.45 + Math.sin(t * 12) * 0.25;
      } else if (state === "teaching") {
        // Right arm points toward the blackboard!
        rightArmRef.current.rotation.z = -1.15;
        rightArmRef.current.rotation.x = -0.65 + Math.sin(t * 4) * 0.12;
        leftArmRef.current.rotation.z = 0.25;
        leftArmRef.current.rotation.x = -0.15;
      } else if (state === "happy" || state === "celebrating") {
        leftArmRef.current.rotation.z = 2.55 + Math.sin(t * 10) * 0.2;
        rightArmRef.current.rotation.z = -2.55 - Math.sin(t * 10) * 0.2;
        leftArmRef.current.rotation.x = 0;
        rightArmRef.current.rotation.x = 0;
      } else {
        leftArmRef.current.rotation.z = 0.22;
        leftArmRef.current.rotation.x = Math.sin(t * 2) * 0.08;
        rightArmRef.current.rotation.z = -0.35;
        rightArmRef.current.rotation.x = isSpeaking
          ? -0.45 + Math.sin(t * 7) * 0.2
          : -0.1;
      }
    }

    // Eyebrows emotion
    if (leftBrowRef.current && rightBrowRef.current) {
      const browTilt =
        state === "angry" ? -0.45 : state === "happy" ? 0.2 : 0.05;
      leftBrowRef.current.rotation.z = THREE.MathUtils.lerp(
        leftBrowRef.current.rotation.z,
        browTilt,
        0.2
      );
      rightBrowRef.current.rotation.z = THREE.MathUtils.lerp(
        rightBrowRef.current.rotation.z,
        -browTilt,
        0.2
      );
    }

    // Mouth animation
    if (mouthRef.current) {
      const talkScale =
        isSpeaking || state === "explaining" || state === "teaching"
          ? 0.55 + Math.abs(Math.sin(t * 16)) * 1.15
          : state === "happy" || state === "celebrating"
            ? 1.15
            : 0.45;
      mouthRef.current.scale.y = THREE.MathUtils.lerp(
        mouthRef.current.scale.y,
        talkScale,
        0.35
      );
    }
  });

  const skinColor = state === "angry" ? "#f8a5a5" : "#fbd0ac";
  const jacketColor = state === "celebrating" ? "#4f46e5" : "#1e3a5f";

  return (
    <group ref={rootRef} position={[-0.15, 0, 0]}>
      {/* Left Leg */}
      <group ref={leftLegRef} position={[-0.14, 0.72, 0]}>
        <mesh position={[0, -0.34, 0]} castShadow>
          <capsuleGeometry args={[0.09, 0.52, 8, 16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.7} />
        </mesh>
        {/* Shoe */}
        <mesh position={[0, -0.66, 0.07]} castShadow>
          <boxGeometry args={[0.17, 0.11, 0.28]} />
          <meshStandardMaterial color="#0f172a" roughness={0.4} />
        </mesh>
      </group>

      {/* Right Leg */}
      <group ref={rightLegRef} position={[0.14, 0.72, 0]}>
        <mesh position={[0, -0.34, 0]} castShadow>
          <capsuleGeometry args={[0.09, 0.52, 8, 16]} />
          <meshStandardMaterial color="#1e293b" roughness={0.7} />
        </mesh>
        {/* Shoe */}
        <mesh position={[0, -0.66, 0.07]} castShadow>
          <boxGeometry args={[0.17, 0.11, 0.28]} />
          <meshStandardMaterial color="#0f172a" roughness={0.4} />
        </mesh>
      </group>

      {/* Torso / Teacher Blazer */}
      <mesh position={[0, 1.14, 0]} castShadow>
        <capsuleGeometry args={[0.28, 0.5, 12, 24]} />
        <meshStandardMaterial color={jacketColor} roughness={0.55} />
      </mesh>
      {/* White Shirt V */}
      <mesh position={[0, 1.24, 0.24]}>
        <boxGeometry args={[0.18, 0.36, 0.08]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      {/* Red Teacher Tie */}
      <mesh position={[0, 1.18, 0.29]}>
        <coneGeometry args={[0.06, 0.32, 4]} />
        <meshStandardMaterial color="#ef4444" roughness={0.4} />
      </mesh>

      {/* Left Arm */}
      <group ref={leftArmRef} position={[-0.34, 1.38, 0]}>
        <mesh position={[0, -0.25, 0]} castShadow>
          <capsuleGeometry args={[0.075, 0.38, 8, 16]} />
          <meshStandardMaterial color={jacketColor} roughness={0.55} />
        </mesh>
        {/* Hand */}
        <mesh position={[0, -0.5, 0]} castShadow>
          <sphereGeometry args={[0.085, 16, 16]} />
          <meshStandardMaterial color={skinColor} roughness={0.5} />
        </mesh>
      </group>

      {/* Right Arm + Wooden Teaching Pointer Stick */}
      <group ref={rightArmRef} position={[0.34, 1.38, 0]}>
        <mesh position={[0, -0.25, 0]} castShadow>
          <capsuleGeometry args={[0.075, 0.38, 8, 16]} />
          <meshStandardMaterial color={jacketColor} roughness={0.55} />
        </mesh>
        {/* Hand */}
        <mesh position={[0, -0.5, 0]} castShadow>
          <sphereGeometry args={[0.085, 16, 16]} />
          <meshStandardMaterial color={skinColor} roughness={0.5} />
        </mesh>
        {/* Wooden Pointer Stick */}
        <mesh
          position={[0.25, -0.58, 0.14]}
          rotation={[0.3, 0, -1.1]}
          castShadow
        >
          <cylinderGeometry args={[0.015, 0.022, 0.72, 10]} />
          <meshStandardMaterial color="#b45309" roughness={0.5} />
        </mesh>
      </group>

      {/* Neck */}
      <mesh position={[0, 1.56, 0]}>
        <cylinderGeometry args={[0.09, 0.1, 0.14, 16]} />
        <meshStandardMaterial color={skinColor} />
      </mesh>

      {/* Head Group */}
      <group ref={headRef} position={[0, 1.88, 0]}>
        {/* Main 3D Cartoon Head */}
        <mesh castShadow>
          <sphereGeometry args={[0.32, 32, 32]} />
          <meshStandardMaterial color={skinColor} roughness={0.45} />
        </mesh>

        {/* Hair Cap */}
        <mesh position={[0, 0.11, -0.03]} castShadow>
          <sphereGeometry
            args={[0.33, 28, 28, 0, Math.PI * 2, 0, Math.PI * 0.56]}
          />
          <meshStandardMaterial color="#1e293b" roughness={0.7} />
        </mesh>

        {/* Ears */}
        <mesh position={[-0.31, 0, 0]}>
          <sphereGeometry args={[0.07, 16, 16]} />
          <meshStandardMaterial color={skinColor} />
        </mesh>
        <mesh position={[0.31, 0, 0]}>
          <sphereGeometry args={[0.07, 16, 16]} />
          <meshStandardMaterial color={skinColor} />
        </mesh>

        {/* Eyes */}
        <mesh position={[-0.11, 0.04, 0.27]}>
          <sphereGeometry args={[0.055, 16, 16]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        <mesh position={[0.11, 0.04, 0.27]}>
          <sphereGeometry args={[0.055, 16, 16]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
        {/* Pupils */}
        <mesh position={[-0.11, 0.04, 0.315]}>
          <sphereGeometry args={[0.028, 12, 12]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[0.11, 0.04, 0.315]}>
          <sphereGeometry args={[0.028, 12, 12]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>

        {/* 3D Glasses */}
        <mesh position={[-0.11, 0.04, 0.31]}>
          <torusGeometry args={[0.075, 0.012, 10, 24]} />
          <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[0.11, 0.04, 0.31]}>
          <torusGeometry args={[0.075, 0.012, 10, 24]} />
          <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.04, 0.31]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.01, 0.01, 0.07, 8]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>

        {/* Expressive 3D Eyebrows */}
        <mesh ref={leftBrowRef} position={[-0.11, 0.145, 0.29]}>
          <boxGeometry args={[0.11, 0.026, 0.03]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh ref={rightBrowRef} position={[0.11, 0.145, 0.29]}>
          <boxGeometry args={[0.11, 0.026, 0.03]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>

        {/* Nose */}
        <mesh position={[0, -0.02, 0.32]}>
          <sphereGeometry args={[0.036, 12, 12]} />
          <meshStandardMaterial color="#f0b48a" />
        </mesh>

        {/* Animated 3D Mouth */}
        <mesh ref={mouthRef} position={[0, -0.13, 0.285]}>
          <capsuleGeometry args={[0.035, 0.07, 8, 12]} />
          <meshStandardMaterial
            color={state === "angry" ? "#7f1d1d" : "#be123c"}
          />
        </mesh>
      </group>
    </group>
  );
}

export function Classroom3D({
  state,
  isSpeaking,
  visualDemo,
  showDemoProps,
}: Classroom3DProps) {
  const isAngry = state === "angry";

  return (
    <div className="relative h-full w-full min-h-[270px] sm:min-h-[340px] rounded-2xl overflow-hidden bg-gradient-to-b from-amber-100 via-orange-50 to-amber-200">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 1.75, 4.1], fov: 40 }}
      >
        <color attach="background" args={[isAngry ? "#fee2e2" : "#fef3c7"]} />

        {/* Classroom Lighting */}
        <hemisphereLight args={["#ffffff", "#d97706", 0.9]} />
        <directionalLight
          position={[3, 5, 4]}
          intensity={1.35}
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        {isAngry && (
          <pointLight position={[0, 2.2, 2.2]} intensity={3} color="#ef4444" />
        )}

        {/* Classroom Back Wall */}
        <mesh position={[0, 2, -1.55]} receiveShadow>
          <planeGeometry args={[12, 6]} />
          <meshStandardMaterial color={isAngry ? "#fecaca" : "#fde68a"} />
        </mesh>

        {/* Wooden Classroom Floor */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[12, 10]} />
          <meshStandardMaterial color="#d97706" roughness={0.75} />
        </mesh>

        {/* 3D Blackboard */}
        <Blackboard demo={visualDemo} showAnswer={showDemoProps} />

        {/* 3D Floating Balloons for Visual Explanation */}
        <FloatingBalloons demo={visualDemo} visible={showDemoProps} />

        {/* Full-Body 3D Teacher */}
        <TeacherCharacter3D state={state} isSpeaking={isSpeaking} />

        <ContactShadows
          position={[0, 0.01, 0]}
          opacity={0.45}
          scale={7}
          blur={2}
          far={3}
        />

        {/* Gentle Interactive 3D Orbit (Talking Tom style drag!) */}
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          minPolarAngle={Math.PI / 3}
          maxPolarAngle={Math.PI / 2.05}
          minAzimuthAngle={-Math.PI / 5}
          maxAzimuthAngle={Math.PI / 5}
          target={[0, 1.35, 0]}
        />
      </Canvas>
    </div>
  );
}
