"use client";

import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, useAnimations, useGLTF } from "@react-three/drei";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { useReducedMotion } from "motion/react";
import * as THREE from "three";
import { audioEngine } from "@/lib/audioEngine";
import { useGameStore } from "@/store/gameStore";
import { SceneProps3D } from "./SceneProps3D";

// Simple ErrorBoundary so if GLB fails to load, a clean placeholder appears
class ModelErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

/**
 * Loads public/models/scientist.glb ("वैज्ञानिक अंकल"),
 * plays baked Blender NLA animation clips, drives shape keys
 * from Web Audio AnalyserNode lip-sync + natural blinking + facial mood,
 * and supports tapping the nose to sneeze!
 */
function CharacterGLB({ modelUrl }: { modelUrl: string }) {
  const groupRef = useRef<THREE.Group>(null);
  const { scene: cached, animations } = useGLTF(modelUrl);
  const scene = useMemo(() => clone(cached), [cached]);
  const reduced = useReducedMotion();
  const enhanced = modelUrl.includes("/enhanced/");
  const { actions } = useAnimations(animations, groupRef);

  const clip = useGameStore((s) => s.clip);
  const faceMood = useGameStore((s) => s.faceMood);
  const rareEvent = useGameStore((s) => s.rareEvent);
  const charFx = useGameStore((s) => s.charFx);
  const tally = useGameStore((s) => s.tally);
  const triggerNoseTap = useGameStore((s) => s.triggerNoseTap);
  const setCharacterLoaded = useGameStore((s) => s.setCharacterLoaded);

  useEffect(() => {
    setCharacterLoaded(true);
    return () => setCharacterLoaded(false);
  }, [setCharacterLoaded, modelUrl]);

  const morphMeshesRef = useRef<(THREE.SkinnedMesh | THREE.Mesh)[]>([]);
  const blinkTimerRef = useRef(2.1);
  const gazeTimerRef = useRef(1.8);
  const chestRef = useRef<THREE.Bone | null>(null);
  const lastMood = useRef(faceMood);
  const gazeTargetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    const collectedMorphMeshes: (THREE.SkinnedMesh | THREE.Mesh)[] = [];
    const discoveredKeys = new Set<string>();
    scene.traverse((obj) => {
      if (obj instanceof THREE.Bone && obj.name === "Spine") chestRef.current = obj;
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
          collectedMorphMeshes.push(mesh);
          for (const k of Object.keys(mesh.morphTargetDictionary)) {
            discoveredKeys.add(k);
          }
        }
      }
    });
    morphMeshesRef.current = collectedMorphMeshes;
    // Cached GLTF materials and geometry remain immutable. Only the rig is local.
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `[LipSync] Loaded ${modelUrl} | morphMeshes=${collectedMorphMeshes.length} | keys=`,
        Array.from(discoveredKeys)
      );
    }
  }, [scene, modelUrl]);

  const prevActionRef = useRef<THREE.AnimationAction | null>(null);

  // Smooth SLERP/LERP crossFadeTo blending between animation clips (zero snapping/jerks!)
  useEffect(() => {
    if (!actions) return;
    const nextAction = actions[clip] || actions["idle"];
    if (!nextAction) return;

    nextAction.enabled = true;
    nextAction.setEffectiveTimeScale(1);
    nextAction.setEffectiveWeight(1);

    const prevAction = prevActionRef.current;
    if (prevAction && prevAction !== nextAction) {
      nextAction.reset().play();
      prevAction.crossFadeTo(nextAction, 0.35, true);
    } else if (!prevAction) {
      nextAction.reset().fadeIn(0.3).play();
    }
    prevActionRef.current = nextAction;
  }, [actions, clip]);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();

    // Smoothly track each counted tally line from left to right when counting!
    if (groupRef.current) {
      const countProgress =
        clip === "counting"
          ? Math.min(1, (tally.drawnA + tally.drawnB) / Math.max(1, tally.a + tally.b))
          : 0;
      const targetZ = clip === "angry" ? 0.65 : clip === "counting" ? -0.1 : 0.0;
      const targetX =
        charFx === "fall"
          ? -0.12
          : clip === "counting"
            ? -0.55 + countProgress * 0.55
            : charFx === "steam"
              ? Math.sin(t * 36) * 0.04
              : 0;
      const targetY =
        charFx === "fall"
          ? -0.14 + Math.abs(Math.sin(t * 7)) * 0.05
          : charFx === "hop"
            ? Math.abs(Math.sin(t * 10)) * 0.22
            : 0;
      const targetRotY =
        charFx === "dizzy"
          ? Math.sin(t * 3.8) * 0.42
          : clip === "counting"
            ? 0.25 - countProgress * 0.45
            : gazeTargetRef.current.x * 0.14 + Math.sin(t * 0.7) * 0.04;
      const targetRotX =
        charFx === "dizzy"
          ? Math.cos(t * 6.5) * 0.14
          : -gazeTargetRef.current.y * 0.06 + Math.sin(t * 1.1) * 0.025;
      const targetRotZ =
        charFx === "fall"
          ? -0.78 + Math.sin(t * 8) * 0.08
          : charFx === "dizzy"
            ? Math.sin(t * 6.5) * 0.26
            : rareEvent === "chair_tip"
              ? Math.sin(t * 14) * 0.28
              : 0;

      groupRef.current.position.z = THREE.MathUtils.lerp(
        groupRef.current.position.z,
        targetZ,
        Math.min(delta * 5, 1)
      );
      groupRef.current.position.x = THREE.MathUtils.lerp(
        groupRef.current.position.x,
        targetX,
        Math.min(delta * 6, 1)
      );
      groupRef.current.position.y = THREE.MathUtils.lerp(
        groupRef.current.position.y,
        targetY,
        Math.min(delta * 7, 1)
      );
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        targetRotY,
        Math.min(delta * 6, 1)
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        targetRotX,
        Math.min(delta * 7, 1)
      );
      groupRef.current.rotation.z = THREE.MathUtils.lerp(
        groupRef.current.rotation.z,
        targetRotZ,
        Math.min(delta * 8, 1)
      );
    }

    // The baked tracks sample absolute TRS on every frame. Apply breath
    // to the fresh local pose after the mixer, never to the cached skeleton.
    const chest = chestRef.current;
    if (enhanced && chest && !reduced && (clip === "idle" || clip === "talking")) {
      const phase = t * 1.53 + 0.24 * Math.sin(0.71 * t);
      chest.scale.y = 1 + Math.sin(phase) * (clip === "idle" ? 0.009 : 0.005);
    }

    // Shape Keys: Mutually-exclusive Visemes + Frame-Rate-Independent Damping (THREE.MathUtils.damp)
    const morphMeshes = morphMeshesRef.current;
    if (morphMeshes.length > 0) {
      // Maps both custom Blender keys & standard ARKit/Oculus keys seamlessly
      const dampKey = (names: string[], targetVal: number, lambda = 16) => {
        for (const mesh of morphMeshes) {
          const dict = mesh.morphTargetDictionary;
          const inf = mesh.morphTargetInfluences;
          if (!dict || !inf) continue;
          for (const name of names) {
            const idx = dict[name];
            if (idx !== undefined) {
              inf[idx] = THREE.MathUtils.damp(inf[idx], targetVal, lambda, delta);
            }
          }
        }
      };

      const lip = audioEngine.getLipSyncFrame();
      const lerpAlpha = 1 - Math.exp(-26 * delta);

      // Rhubarb 9 exact shape keys (A, B, C, D, E, F, G, H, X) — Basis = CLOSED mouth!
      // When silent/stopped, ALL keys lerp smoothly to 0 -> 100% closed mouth!
      const RHUBARB_KEYS = ["A", "B", "C", "D", "E", "F", "G", "H", "X"] as const;
      for (const mesh of morphMeshes) {
        const dict = mesh.morphTargetDictionary;
        const inf = mesh.morphTargetInfluences;
        if (!dict || !inf) continue;
        for (const key of RHUBARB_KEYS) {
          const idx = dict[key];
          if (idx === undefined) continue;
          const target =
            lip.isSpeaking && lip.cue === key && key !== "X" ? lip.weight : 0;
          inf[idx] = THREE.MathUtils.lerp(inf[idx], target, lerpAlpha);
        }
      }

      // Legacy fallback for models that still use mouth_* keys (e.g., aryabhata.glb)
      dampKey(["mouth_closed"], lip.isSpeaking ? 0 : 1.0, lip.isSpeaking ? 22 : 14);
      dampKey(["mouth_aa", "viseme_aa", "mouthOpen"], lip.viseme === "aa" ? lip.weight : 0, 18);
      dampKey(["mouth_ee", "viseme_E", "viseme_I"], lip.viseme === "ee" ? lip.weight : 0, 18);
      dampKey(["mouth_oo", "viseme_O"], lip.viseme === "oo" ? lip.weight : 0, 18);
      dampKey(["mouth_uu", "viseme_U"], lip.viseme === "uu" ? lip.weight : 0, 18);
      dampKey(["mouth_m", "viseme_PP"], lip.viseme === "m" ? lip.weight : 0, 20);

      // Blink with a quick closure and slower release. Shorten large time
      // steps after tab suspension so a blink never gets stuck on return.
      const dt = Math.min(delta, 0.05);
      blinkTimerRef.current -= dt;
      const elapsed = -blinkTimerRef.current;
      const blink = THREE.MathUtils.smoothstep(elapsed, 0, 0.072)
        * (1 - THREE.MathUtils.smoothstep(elapsed, 0.098, 0.232));
      if (elapsed >= 0.232) blinkTimerRef.current = 2.2 + Math.random() * 3.5;
      dampKey(["blink", "eyeBlinkLeft", "eyeBlinkRight"], blink, 90);

      // Hold a conversational target. Only idle glances are stochastic.
      const gaze = gazeTargetRef.current;
      gazeTimerRef.current -= dt;
      if (lastMood.current !== faceMood || reduced) {
        lastMood.current = faceMood;
        gazeTimerRef.current = 1.8;
        gaze.x = gaze.y = 0;
      }
      if (clip === "counting" && !reduced) {
        const progress = (tally.drawnA + tally.drawnB) / Math.max(1, tally.a + tally.b);
        gaze.x = -0.7 + 1.1 * Math.min(progress, 1);
        gaze.y = 0.1;
        gazeTimerRef.current = 0;
      } else if (faceMood === "thinking" && !reduced) {
        gaze.x = 0.58;
        gaze.y = 0.68;
      } else if (gazeTimerRef.current <= 0) {
        const away = gaze.x !== 0 || gaze.y !== 0;
        gaze.x = away ? 0 : (Math.random() - 0.5) * (lip.isSpeaking ? 0.46 : 0.95);
        gaze.y = away ? 0 : Math.random() * 0.25;
        gazeTimerRef.current = away ? 1.7 + Math.random() * 2.6 : 0.28 + Math.random() * 0.45;
      }
      const visible = 1 - blink;
      dampKey(["look_left"], Math.max(0, -gaze.x) * visible, 24);
      dampKey(["look_right"], Math.max(0, gaze.x) * visible, 24);
      dampKey(["look_up"], gaze.y * visible, 24);

      // Limit overlap on shared lids and lip corners during speech.
      dampKey(["angry"], faceMood === "angry" ? 0.48 * visible : 0, 12);
      dampKey(["happy"], faceMood === "happy" ? (lip.isSpeaking ? 0.54 : 0.88) : 0, 9);
      dampKey(["surprised"], faceMood === "surprised" ? 0.7 * visible : 0, 11);
    }
  });

  return (
    <group ref={groupRef} position={[0, 0, 0]}>
      <primitive object={scene} />
      {/* Invisible tap hitbox on Scientist Uncle's nose -> Sneeze! */}
      <mesh
        position={[0, 1.76, 0.34]}
        onClick={(e) => {
          e.stopPropagation();
          triggerNoseTap();
        }}
        onPointerOver={() => {
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
      >
        <sphereGeometry args={[0.16, 12, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

/**
 * Loads public/models/lab.glb + adds animated bubbling chemical particles,
 * spinning globe, and ticking wall clock hands!
 */
function LabRoomProps() {
  const { scene } = useGLTF("/models/lab.glb");
  const rareEvent = useGameStore((s) => s.rareEvent);
  const globeRef = useRef<THREE.Object3D | null>(null);
  const atomRef = useRef<THREE.Group>(null);
  const bubblesRef = useRef<THREE.Group>(null);

  useEffect(() => {
    scene.traverse((obj) => {
      if (obj.name === "GlobeSphere") {
        globeRef.current = obj;
      }
      // Hide old blocky wall clock meshes
      if (obj.name === "WallClock" || obj.name === "WallClockRim") {
        obj.visible = false;
      }
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }, [scene]);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();

    // Spinning Globe
    if (globeRef.current) {
      globeRef.current.rotation.y += delta * 0.7;
    }

    // Spinning 3D Glowing Atom Sculpture on Left Wall
    if (atomRef.current) {
      atomRef.current.rotation.z = t * 0.55;
      atomRef.current.rotation.y = Math.sin(t * 0.8) * 0.35;
    }

    // Bubbling Chemical Particles (explodes wildly on rare flask_boom!)
    if (bubblesRef.current) {
      const speed = rareEvent === "flask_boom" ? 4.5 : 1.1;
      const spread = rareEvent === "flask_boom" ? 1.4 : 0.18;
      bubblesRef.current.children.forEach((child, i) => {
        const phase = (t * speed + i * 0.43) % 1.4;
        child.position.y = 1.16 + phase * (rareEvent === "flask_boom" ? 1.6 : 0.85);
        child.position.x = 1.25 + Math.sin(t * 3 + i * 2) * spread;
        child.position.z = 0.35 + Math.cos(t * 2.5 + i) * spread * 0.6;
        const s = Math.max(0.02, (1.4 - phase) * (rareEvent === "flask_boom" ? 0.14 : 0.065));
        child.scale.setScalar(s);
      });
    }
  });

  return (
    <group>
      <primitive object={scene} />

      {/* Glowing 3D Spinning Science Atom Sculpture (replaces old wall clock!) */}
      <group ref={atomRef} position={[-1.78, 2.25, -1.25]}>
        {/* Golden Glowing Nucleus */}
        <mesh>
          <sphereGeometry args={[0.11, 20, 20]} />
          <meshStandardMaterial
            color="#fbbf24"
            emissive="#f59e0b"
            emissiveIntensity={0.85}
            roughness={0.2}
          />
        </mesh>
        {/* 3 Smooth Orbital Rings */}
        <mesh rotation={[0.4, 0.2, 0]}>
          <torusGeometry args={[0.32, 0.018, 12, 48]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.7} />
        </mesh>
        <mesh rotation={[-0.4, 0.2, Math.PI / 3]}>
          <torusGeometry args={[0.32, 0.018, 12, 48]} />
          <meshStandardMaterial color="#f472b6" emissive="#ec4899" emissiveIntensity={0.7} />
        </mesh>
        <mesh rotation={[0.2, -0.5, -Math.PI / 3]}>
          <torusGeometry args={[0.32, 0.018, 12, 48]} />
          <meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={0.7} />
        </mesh>
      </group>

      {/* Rising Glowing Lab Bubbles */}
      <group ref={bubblesRef}>
        {Array.from({ length: 12 }).map((_, i) => (
          <mesh key={i} position={[1.25, 1.2, 0.35]}>
            <sphereGeometry args={[1, 10, 10]} />
            <meshStandardMaterial
              color={i % 2 === 0 ? "#4ade80" : "#c084fc"}
              emissive={i % 2 === 0 ? "#22c55e" : "#a855f7"}
              emissiveIntensity={0.8}
              roughness={0.15}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/**
 * Subtle idle camera sway + punchy screen-shake when angry!
 */
function CameraRig() {
  const { camera } = useThree();
  const screenShake = useGameStore((s) => s.screenShake);
  const clip = useGameStore((s) => s.clip);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const isAngry = clip === "angry";
    // Dramatic close-up zoom without ever cropping the face or hair!
    const baseZ = isAngry ? 2.58 : 3.28;
    let cx = Math.sin(t * 0.45) * (isAngry ? 0.05 : 0.1);
    let cy = (isAngry ? 1.64 : 1.56) + Math.sin(t * 0.7) * 0.03;

    if (screenShake) {
      cx += (Math.random() - 0.5) * 0.18;
      cy += (Math.random() - 0.5) * 0.14;
    }

    camera.position.x = THREE.MathUtils.lerp(camera.position.x, cx, 0.14);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, cy, 0.14);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, baseZ, 0.12);
    camera.lookAt(0, isAngry ? 1.56 : 1.38, 0);
  });

  return null;
}

/**
 * Lush 3D Forest Gurukul Environment for Aryabhata Ji
 * (Trees, warm sunset sky, grass meadow, ancient banyan/palm grove — NO modern lab!)
 */
function ForestGurukulProps() {
  const treePositions: [number, number, number, number][] = [
    [-2.4, 0, -2.2, 1.15],
    [-1.4, 0, -2.8, 0.95],
    [1.6, 0, -2.6, 1.05],
    [2.5, 0, -2.0, 1.2],
    [0.0, 0, -3.5, 1.3],
  ];

  return (
    <group>
      {/* Stylized 3D Forest Trees */}
      {treePositions.map(([tx, ty, tz, sc], idx) => (
        <group key={idx} position={[tx, ty, tz]} scale={sc}>
          {/* Trunk */}
          <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.14, 0.22, 1.8, 10]} />
            <meshStandardMaterial color="#78350f" roughness={0.85} />
          </mesh>
          {/* Lush Foliage Canopy */}
          <mesh position={[0, 2.05, 0]} castShadow>
            <sphereGeometry args={[0.78, 16, 14]} />
            <meshStandardMaterial color={idx % 2 === 0 ? "#15803d" : "#16a34a"} roughness={0.75} />
          </mesh>
          <mesh position={[0.42, 1.82, 0.2]} castShadow>
            <sphereGeometry args={[0.52, 14, 12]} />
            <meshStandardMaterial color="#22c55e" roughness={0.75} />
          </mesh>
          <mesh position={[-0.4, 1.85, 0.15]} castShadow>
            <sphereGeometry args={[0.5, 14, 12]} />
            <meshStandardMaterial color="#166534" roughness={0.75} />
          </mesh>
        </group>
      ))}

      {/* Warm Golden Sun in Sky */}
      <mesh position={[2.2, 3.2, -5.5]}>
        <sphereGeometry args={[0.55, 20, 20]} />
        <meshStandardMaterial
          color="#fde047"
          emissive="#facc15"
          emissiveIntensity={0.9}
        />
      </mesh>

      {/* Traditional Gurukul Hut (कुटिया) with Thatched Roof & Pillars */}
      <group position={[0, 0, -2.0]}>
        {/* Mud/Sandstone Platform */}
        <mesh position={[0, 0.08, 0]} receiveShadow>
          <boxGeometry args={[3.8, 0.16, 1.8]} />
          <meshStandardMaterial color="#d97706" roughness={0.85} />
        </mesh>
        {/* Wooden Pillars */}
        {[-1.55, 1.55].map((px, i) => (
          <mesh key={i} position={[px, 1.15, 0.65]} castShadow>
            <cylinderGeometry args={[0.09, 0.1, 2.1, 10]} />
            <meshStandardMaterial color="#78350f" roughness={0.75} />
          </mesh>
        ))}
        {/* Back Sandstone Gurukul Wall */}
        <mesh position={[0, 1.15, -0.55]} receiveShadow>
          <boxGeometry args={[3.6, 2.1, 0.14]} />
          <meshStandardMaterial color="#fde68a" roughness={0.85} />
        </mesh>
        {/* Thatched Conical Roof */}
        <mesh position={[0, 2.65, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[2.85, 1.15, 4]} />
          <meshStandardMaterial color="#b45309" roughness={0.9} />
        </mesh>
      </group>

      {/* Ancient Wooden Gurukul Seat & Brass Diya Stand */}
      <mesh position={[-1.45, 0.25, -0.55]} castShadow receiveShadow>
        <cylinderGeometry args={[0.38, 0.44, 0.5, 12]} />
        <meshStandardMaterial color="#a16207" roughness={0.8} />
      </mesh>
      <group position={[1.45, 0, -0.45]}>
        <mesh position={[0, 0.35, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.14, 0.7, 12]} />
          <meshStandardMaterial color="#d97706" metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.78, 0]}>
          <sphereGeometry args={[0.09, 12, 12]} />
          <meshStandardMaterial
            color="#fef08a"
            emissive="#f59e0b"
            emissiveIntensity={1.5}
          />
        </mesh>
      </group>
    </group>
  );
}

function SchoolClassroomProps() {
  return (
    <group>
      {/* Classic Indian School Green Blackboard with Wooden Frame */}
      <group position={[0, 1.85, -1.52]}>
        {/* Wooden Outer Frame */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[3.5, 1.68, 0.08]} />
          <meshStandardMaterial color="#78350f" roughness={0.65} />
        </mesh>
        {/* Matte Green Chalkboard Surface */}
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[3.28, 1.46]} />
          <meshStandardMaterial color="#14532d" roughness={0.88} />
        </mesh>
        {/* Chalk Tray */}
        <mesh position={[0, -0.82, 0.12]} castShadow>
          <boxGeometry args={[3.3, 0.06, 0.16]} />
          <meshStandardMaterial color="#92400e" roughness={0.7} />
        </mesh>
        {/* White Chalk Sticks & Duster */}
        <mesh position={[-0.6, -0.77, 0.14]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.015, 0.015, 0.14, 8]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
        <mesh position={[0.4, -0.76, 0.14]}>
          <boxGeometry args={[0.2, 0.06, 0.08]} />
          <meshStandardMaterial color="#b45309" />
        </mesh>
      </group>

      {/* Teacher's Wooden Classroom Desk on Right */}
      <group position={[1.45, 0, -0.45]}>
        <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.95, 0.08, 0.6]} />
          <meshStandardMaterial color="#92400e" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.39, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.85, 0.72, 0.5]} />
          <meshStandardMaterial color="#b45309" roughness={0.7} />
        </mesh>
        {/* Stack of Textbooks on Desk */}
        <mesh position={[-0.18, 0.86, 0]} castShadow>
          <boxGeometry args={[0.26, 0.07, 0.2]} />
          <meshStandardMaterial color="#dc2626" />
        </mesh>
        <mesh position={[-0.16, 0.92, 0.01]} rotation={[0, 0.15, 0]} castShadow>
          <boxGeometry args={[0.24, 0.06, 0.19]} />
          <meshStandardMaterial color="#2563eb" />
        </mesh>
      </group>

      {/* Classroom Wall Poster / Chart on Left */}
      <mesh position={[-2.2, 1.95, -1.56]}>
        <boxGeometry args={[0.82, 1.05, 0.03]} />
        <meshStandardMaterial color="#fef08a" roughness={0.7} />
      </mesh>
    </group>
  );
}

function PlaceholderCharacter() {
  return (
    <mesh position={[0, 1.2, 0]} castShadow>
      <capsuleGeometry args={[0.3, 0.9, 12, 24]} />
      <meshStandardMaterial color="#f8fafc" />
    </mesh>
  );
}

/**
 * Dynamic 3D Environmental & Reaction Effects driven by dialogue/question context:
 * - dizzy: spinning golden stars around the character's head!
 * - snow: falling 3D snowflakes!
 * - rain: falling 3D raindrops!
 * - night: glowing crescent moon + twinkling 3D stars!
 * - rainbow: bright 7-band 3D rainbow arc!
 * - fire: rising glowing warm embers!
 */
function DynamicSceneEffects() {
  const sceneEnvFx = useGameStore((s) => s.sceneEnvFx);
  const particlesRef = useRef<THREE.Group>(null);
  const dizzyRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (dizzyRef.current && sceneEnvFx === "dizzy") {
      dizzyRef.current.rotation.y = t * 4.5;
    }
    if (particlesRef.current) {
      if (sceneEnvFx === "snow") {
        particlesRef.current.children.forEach((child, i) => {
          const y = 3.2 - ((t * 0.65 + i * 0.27) % 3.4);
          child.position.y = y;
          child.position.x = ((i * 1.37) % 4.6) - 2.3 + Math.sin(t + i) * 0.15;
          child.position.z = ((i * 0.73) % 2.2) - 0.8;
        });
      } else if (sceneEnvFx === "rain") {
        particlesRef.current.children.forEach((child, i) => {
          const y = 3.3 - ((t * 3.4 + i * 0.23) % 3.5);
          child.position.y = y;
          child.position.x = ((i * 1.19) % 4.4) - 2.2;
          child.position.z = ((i * 0.61) % 2.0) - 0.7;
        });
      } else if (sceneEnvFx === "fire") {
        particlesRef.current.children.forEach((child, i) => {
          const y = ((t * 1.4 + i * 0.31) % 2.6) + 0.15;
          child.position.y = y;
          child.position.x = ((i * 1.13) % 3.6) - 1.8 + Math.sin(t * 4 + i) * 0.12;
          child.position.z = ((i * 0.5) % 1.4) - 0.4;
        });
      }
    }
  });

  if (sceneEnvFx === "dizzy") {
    return (
      <group ref={dizzyRef} position={[0, 2.28, 0]}>
        {[0, 1, 2, 3, 4].map((i) => {
          const a = (i / 5) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.48, Math.sin(i) * 0.06, Math.sin(a) * 0.48]}>
              <octahedronGeometry args={[0.075, 0]} />
              <meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={1.2} />
            </mesh>
          );
        })}
      </group>
    );
  }

  if (sceneEnvFx === "snow") {
    return (
      <group ref={particlesRef}>
        {Array.from({ length: 36 }).map((_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.045, 8, 8]} />
            <meshStandardMaterial color="#ffffff" emissive="#e0f2fe" emissiveIntensity={0.6} />
          </mesh>
        ))}
      </group>
    );
  }

  if (sceneEnvFx === "rain") {
    return (
      <group ref={particlesRef}>
        {Array.from({ length: 36 }).map((_, i) => (
          <mesh key={i}>
            <cylinderGeometry args={[0.008, 0.008, 0.24, 6]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.7} />
          </mesh>
        ))}
      </group>
    );
  }

  if (sceneEnvFx === "fire") {
    return (
      <group ref={particlesRef}>
        {Array.from({ length: 24 }).map((_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.05, 8, 8]} />
            <meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={1.4} />
          </mesh>
        ))}
      </group>
    );
  }

  if (sceneEnvFx === "night") {
    return (
      <group>
        {/* Glowing Night Moon */}
        <mesh position={[1.55, 2.45, -1.4]}>
          <sphereGeometry args={[0.28, 20, 20]} />
          <meshStandardMaterial color="#fef9c3" emissive="#fde047" emissiveIntensity={1.1} />
        </mesh>
        {/* Twinkling Stars */}
        {[-1.8, -1.1, -0.4, 0.5, 1.1, 2.0, -1.5, 0.8].map((sx, i) => (
          <mesh key={i} position={[sx, 2.2 + (i % 3) * 0.28, -1.45]}>
            <octahedronGeometry args={[0.045, 0]} />
            <meshStandardMaterial color="#ffffff" emissive="#fef08a" emissiveIntensity={1.4} />
          </mesh>
        ))}
      </group>
    );
  }

  if (sceneEnvFx === "rainbow") {
    const colors = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#3b82f6", "#6366f1", "#a855f7"];
    return (
      <group position={[0, 0.65, -1.35]}>
        {colors.map((c, i) => (
          <mesh key={c}>
            <torusGeometry args={[1.95 - i * 0.085, 0.042, 10, 48, Math.PI]} />
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.45} />
          </mesh>
        ))}
      </group>
    );
  }

  return null;
}

export function LabScene3D() {
  const faceMood = useGameStore((s) => s.faceMood);
  const characterId = useGameStore((s) => s.characterId);
  const sceneEnvFx = useGameStore((s) => s.sceneEnvFx);
  const isAngry = faceMood === "angry";
  const isAryabhata = characterId === "aryabhata";
  const isDandaSir = characterId === "danda_sir";
  const teacher = isDandaSir ? "danda_sir" : isAryabhata ? "aryabhata" : "scientist";
  const original = `/models/${teacher}.glb`;
  const enhanced = `/models/enhanced/${teacher}.glb`;

  const bgColor =
    sceneEnvFx === "night"
      ? "#0f172a"
      : sceneEnvFx === "snow"
        ? "#dbeafe"
        : sceneEnvFx === "fire"
          ? "#ffedd5"
          : isAngry
            ? "#fde2e4"
            : isAryabhata
              ? "#bae6fd"
              : "#e0f2fe";
  const wallColor =
    sceneEnvFx === "night"
      ? "#1e293b"
      : sceneEnvFx === "snow"
        ? "#e0f2fe"
        : isAngry
          ? "#fecdd3"
          : "#fef3c7";
  const floorColor =
    sceneEnvFx === "snow" ? "#e2e8f0" : isAryabhata ? "#4ade80" : "#92400e";

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        overflow: "hidden",
        background: isAryabhata
          ? "linear-gradient(180deg, #7dd3fc 0%, #fef08a 58%, #22c55e 100%)"
          : "linear-gradient(180deg, #dbeafe 0%, #fef3c7 65%, #92400e 100%)",
      }}
    >
      <Canvas
        shadows
        dpr={[1, 1.5]}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        style={{ width: "100%", height: "100%" }}
        camera={{ position: [0, 1.56, 3.28], fov: 40 }}
      >
        <color attach="background" args={[bgColor]} />
        <fog attach="fog" args={[bgColor, 8, 22]} />

        {/* Soft key, neutral fill and warm edge light. Use one shadow pass. */}
        <Environment preset={isAryabhata ? "park" : "apartment"} environmentIntensity={0.46} />
        <hemisphereLight args={["#fffaf5", "#dbcbbe", 1.05]} />
        <directionalLight
          position={[-2.7, 5, 4.5]}
          intensity={1.65}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-normalBias={0.014}
          shadow-bias={-0.0001}
        />
        <directionalLight position={[2.3, 3.6, -3]} intensity={1.08} color="#ffe6c8" />
        <pointLight
          position={[2.4, 2.8, 2.2]}
          intensity={1.1}
          color="#fff4e3"
          distance={8}
        />
        {!isAryabhata && (
          <pointLight
            position={[1.4, 1.4, 0.6]}
            intensity={0.32}
            color="#c7f4ff"
            distance={4.5}
          />
        )}
        {isAngry && (
          <pointLight
            position={[0, 2.1, 2.2]}
            intensity={1.3}
            color="#ff9072"
            distance={6}
          />
        )}

        {/* Scientist Lab Walls (only shown for Scientist Uncle) */}
        {!isAryabhata && (
          <>
            <mesh position={[0, 2.2, -1.65]} receiveShadow>
              <planeGeometry args={[20, 10]} />
              <meshStandardMaterial color={wallColor} roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.45, -1.62]} receiveShadow>
              <planeGeometry args={[20, 0.9]} />
              <meshStandardMaterial color="#b45309" roughness={0.75} />
            </mesh>
            <group position={[2.1, 2.15, -1.6]}>
              <mesh>
                <boxGeometry args={[1.15, 1.15, 0.06]} />
                <meshStandardMaterial color="#78350f" roughness={0.6} />
              </mesh>
              <mesh position={[0, 0, 0.035]}>
                <planeGeometry args={[0.98, 0.98]} />
                <meshStandardMaterial
                  color="#7dd3fc"
                  emissive="#38bdf8"
                  emissiveIntensity={0.45}
                />
              </mesh>
            </group>
          </>
        )}

        {/* Ground Floor: Lush Green Grass for Aryabhata / Warm Wood for Scientist */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[26, 22]} />
          <meshStandardMaterial color={floorColor} roughness={isAryabhata ? 0.9 : 0.68} />
        </mesh>

        <ModelErrorBoundary key={characterId} fallback={<PlaceholderCharacter />}>
          <Suspense fallback={<PlaceholderCharacter />}>
            {isAryabhata ? (
              <ForestGurukulProps />
            ) : isDandaSir ? (
              <SchoolClassroomProps />
            ) : (
              <LabRoomProps />
            )}
            <DynamicSceneEffects />
            <SceneProps3D />
            <ModelErrorBoundary fallback={<CharacterGLB key={original} modelUrl={original} />}>
              <CharacterGLB key={enhanced} modelUrl={enhanced} />
            </ModelErrorBoundary>
          </Suspense>
        </ModelErrorBoundary>

        <CameraRig />
      </Canvas>
    </div>
  );
}
