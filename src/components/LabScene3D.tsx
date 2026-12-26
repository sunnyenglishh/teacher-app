"use client";

import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { audioEngine } from "@/lib/audioEngine";
import { useGameStore } from "@/store/gameStore";
import {
  detectDeviceProfile,
  getCharacterProfile,
  sharedAssetManager,
  type CharacterId,
} from "@/character";
import { SceneProps3D } from "./SceneProps3D";

// Check WebGL support safely before mounting R3F <Canvas> so non-WebGL / weak devices never crash!
function isWebGLAvailable(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext("webgl", { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext("experimental-webgl");
    return Boolean(gl);
  } catch {
    return false;
  }
}

// Graceful 2D Teacher Fallback Stage (renders if device lacks WebGL or loses GPU context — audio & touch keep working!)
function Fallback2DTeacherStage({
  characterId,
  faceMood,
  onTouch,
}: {
  characterId: CharacterId;
  faceMood: string;
  onTouch: (zone: "nose" | "head" | "body") => void;
}) {
  const palette: Record<CharacterId, { bg: string; label: string; emoji: string; accent: string }> = {
    scientist: { bg: "from-sky-900 via-indigo-900 to-slate-900", label: "वैज्ञानिक अंकल", emoji: "👨‍🔬", accent: "border-sky-300/40" },
    aryabhata: { bg: "from-amber-900 via-orange-900 to-slate-900", label: "आर्यभट्ट जी", emoji: "🧙‍♂️", accent: "border-amber-300/40" },
    danda_sir: { bg: "from-rose-900 via-amber-900 to-slate-900", label: "डंडा सर", emoji: "👨‍🏫", accent: "border-rose-300/40" },
    meethi_madam: { bg: "from-pink-900 via-fuchsia-900 to-slate-900", label: "मीठी मैडम", emoji: "👩‍🏫", accent: "border-pink-300/40" },
  };
  const info = palette[characterId] ?? palette.scientist;
  return (
    <div
      onClick={() => onTouch("body")}
      className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-b ${info.bg} p-6 text-center select-none cursor-pointer`}
    >
      <div
        className={`flex h-36 w-36 items-center justify-center rounded-full border-4 ${info.accent} bg-white/10 text-7xl shadow-2xl transition-transform duration-200 ${
          faceMood === "happy" ? "scale-110" : faceMood === "angry" ? "scale-95" : "scale-100"
        }`}
      >
        {info.emoji}
      </div>
      <p className="mt-4 text-lg font-extrabold text-amber-200">{info.label}</p>
    </div>
  );
}

// Simple ErrorBoundary so if GLB or WebGL fails to load, a clean 2D fallback appears (never crashes app!)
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
 * Ultra-fast 0.2ms material polish directly on native MeshStandardMaterial
 * (ZERO WebGPU/TSL shader compilation freezes, ZERO CPU CanvasTexture loops!)
 */
function polishCharacterMaterials(
  scene: THREE.Object3D,
  shadowsEnabled: boolean
): {
  morphMeshes: (THREE.SkinnedMesh | THREE.Mesh)[];
  skinMats: THREE.MeshStandardMaterial[];
} {
  const morphMeshes: (THREE.SkinnedMesh | THREE.Mesh)[] = [];
  const skinMats: THREE.MeshStandardMaterial[] = [];

  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = shadowsEnabled;
    // Disable self-shadowing on character meshes to eliminate moire / horizontal shadow-acne stripes!
    mesh.receiveShadow = false;

    if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
      morphMeshes.push(mesh);
    }

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!(m instanceof THREE.MeshStandardMaterial)) continue;
      const n = (m.name || "").toLowerCase();
      if (n.includes("skin")) {
        m.roughness = 0.52;
        m.metalness = 0.02;
        skinMats.push(m);
      } else if (n.includes("eye") || n.includes("iris") || n.includes("pupil")) {
        m.roughness = 0.12;
        m.metalness = 0.05;
      } else if (n.includes("glass") || n.includes("gold") || n.includes("button")) {
        m.roughness = 0.22;
        m.metalness = 0.78;
      } else if (n.includes("lip") || n.includes("tongue") || n.includes("teeth")) {
        m.roughness = 0.24;
      } else if (n.includes("hair")) {
        m.roughness = 0.65;
      }
    }
  });

  return { morphMeshes, skinMats };
}

/**
 * Fast, silky-smooth 3D Teacher loader using Meshopt GLBs (550-810 KB),
 * baked Blender 30fps NLA clips (crossFadeTo), Rhubarb A-H/X lip-sync,
 * real 3D eyelid blinking, natural eye saccades, pointer gaze follow, and comedy FX!
 */
function CharacterGLB({
  characterId,
  modelUrl,
  shadowsEnabled,
  preloadOthers,
  pointerGazeRef,
  onLoadProgress,
}: {
  characterId: CharacterId;
  modelUrl: string;
  shadowsEnabled: boolean;
  preloadOthers: boolean;
  pointerGazeRef: React.MutableRefObject<{ x: number; y: number }>;
  onLoadProgress: (pct: number) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const [loadedAsset, setLoadedAsset] = useState<{
    scene: THREE.Object3D;
    animations: THREE.AnimationClip[];
  } | null>(() => {
    const cached = sharedAssetManager.getCached(modelUrl);
    if (!cached) return null;
    return {
      scene: cached.gltf.scene as unknown as THREE.Object3D,
      animations: cached.gltf.animations as unknown as THREE.AnimationClip[],
    };
  });

  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Record<string, THREE.AnimationAction>>({});
  const prevActionRef = useRef<THREE.AnimationAction | null>(null);
  const morphMeshesRef = useRef<(THREE.SkinnedMesh | THREE.Mesh)[]>([]);
  const skinMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);

  const clip = useGameStore((s) => s.clip);
  const faceMood = useGameStore((s) => s.faceMood);
  const rareEvent = useGameStore((s) => s.rareEvent);
  const charFx = useGameStore((s) => s.charFx);
  const tally = useGameStore((s) => s.tally);
  const triggerTouchReaction = useGameStore((s) => s.triggerTouchReaction);
  const touchBounceAt = useGameStore((s) => s.touchBounceAt);
  const setCharacterLoaded = useGameStore((s) => s.setCharacterLoaded);

  const profile = useMemo(() => getCharacterProfile(characterId), [characterId]);
  const baseSkinColor = useMemo(
    () => new THREE.Color().setRGB(...profile.baseSkinRgb, THREE.SRGBColorSpace),
    [profile]
  );
  const angrySkinColor = useMemo(
    () => new THREE.Color().setRGB(...profile.angrySkinRgb, THREE.SRGBColorSpace),
    [profile]
  );

  const blinkTimerRef = useRef(1.6);
  const gazeTimerRef = useRef(1.2);
  const gazeTargetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Priority active-first Meshopt GLB load (zero Draco/KTX2 CDN stalls!)
  useEffect(() => {
    let active = true;
    const syncHit = sharedAssetManager.getCached(modelUrl);
    if (syncHit) {
      setLoadedAsset({
        scene: syncHit.gltf.scene as unknown as THREE.Object3D,
        animations: syncHit.gltf.animations as unknown as THREE.AnimationClip[],
      });
      setCharacterLoaded(true);
      onLoadProgress(100);
      return () => {
        active = false;
      };
    }

    setCharacterLoaded(false);
    sharedAssetManager
      .load(modelUrl, (p) => {
        if (active) onLoadProgress(Math.round(p * 100));
      })
      .then((entry) => {
        if (!active) return;
        setLoadedAsset({
          scene: entry.gltf.scene as unknown as THREE.Object3D,
          animations: entry.gltf.animations as unknown as THREE.AnimationClip[],
        });
        setCharacterLoaded(true);
        onLoadProgress(100);

        // Skip preloading all other 3D rigs on low-RAM ₹10K Android phones to prevent GPU OOM
        if (preloadOthers && detectDeviceProfile().tier !== "low") {
          const others = [
            "/models/scientist.glb",
            "/models/aryabhata.glb",
            "/models/danda_sir.glb",
            "/models/lab.glb",
          ].filter((u) => u !== modelUrl);
          sharedAssetManager.preloadInBackground(others);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
      setCharacterLoaded(false);
    };
  }, [modelUrl, preloadOthers, setCharacterLoaded, onLoadProgress]);

  // Bind AnimationMixer & polish materials once when model loads
  useEffect(() => {
    if (!loadedAsset) return;
    const { scene, animations } = loadedAsset;
    const { morphMeshes, skinMats } = polishCharacterMaterials(scene, shadowsEnabled);
    morphMeshesRef.current = morphMeshes;
    skinMatsRef.current = skinMats;

    const mixer = new THREE.AnimationMixer(scene);
    const acts: Record<string, THREE.AnimationAction> = {};
    for (const anim of animations) {
      acts[anim.name] = mixer.clipAction(anim);
    }
    mixerRef.current = mixer;
    actionsRef.current = acts;
    prevActionRef.current = null;

    const initial = acts[clip] || acts["idle"];
    if (initial) {
      initial.reset().fadeIn(0.25).play();
      prevActionRef.current = initial;
    }

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      mixerRef.current = null;
      actionsRef.current = {};
      prevActionRef.current = null;
    };
  }, [loadedAsset, shadowsEnabled]);

  // Smooth crossFadeTo between baked Blender NLA clips
  useEffect(() => {
    const acts = actionsRef.current;
    const nextAction = acts[clip] || acts["idle"];
    if (!nextAction) return;

    nextAction.enabled = true;
    nextAction.setEffectiveTimeScale(1);
    nextAction.setEffectiveWeight(1);

    const prevAction = prevActionRef.current;
    if (prevAction && prevAction !== nextAction) {
      nextAction.reset().play();
      prevAction.crossFadeTo(nextAction, 0.32, true);
    } else if (!prevAction) {
      nextAction.reset().fadeIn(0.25).play();
    }
    prevActionRef.current = nextAction;
  }, [clip]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.getElapsedTime();

    if (mixerRef.current) {
      mixerRef.current.update(delta);
    }

    if (groupRef.current) {
      const countProgress =
        clip === "counting"
          ? Math.min(1, (tally.drawnA + tally.drawnB) / Math.max(1, tally.a + tally.b))
          : 0;

      const targetZ = clip === "angry" ? 0.55 : clip === "counting" ? -0.1 : 0.0;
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
            : Math.sin(t * 1.9) * 0.012; // subtle organic breathing float
      const targetRotY =
        charFx === "dizzy"
          ? Math.sin(t * 3.8) * 0.42
          : clip === "counting"
            ? 0.25 - countProgress * 0.45
            : gazeTargetRef.current.x * 0.12 +
              pointerGazeRef.current.x * 0.08 +
              Math.sin(t * 0.7) * 0.03;
      const targetRotX =
        charFx === "dizzy"
          ? Math.cos(t * 6.5) * 0.14
          : -gazeTargetRef.current.y * 0.05 + Math.sin(t * 1.1) * 0.02;
      const targetRotZ =
        charFx === "fall"
          ? -0.78 + Math.sin(t * 8) * 0.08
          : charFx === "dizzy"
            ? Math.sin(t * 6.5) * 0.26
            : rareEvent === "chair_tip"
              ? Math.sin(t * 14) * 0.28
              : 0;

      groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, targetZ, Math.min(delta * 5, 1));
      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, targetX, Math.min(delta * 6, 1));
      groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetY, Math.min(delta * 7, 1));
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, Math.min(delta * 6, 1));
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetRotX, Math.min(delta * 7, 1));
      groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, targetRotZ, Math.min(delta * 8, 1));
    }

    // Angry red face tint
    for (const sm of skinMatsRef.current) {
      sm.color.lerp(faceMood === "angry" ? angrySkinColor : baseSkinColor, Math.min(delta * 6, 1));
    }

    // Morph Targets: Exact Rhubarb A-H/X Lip-Sync + 3D Eyelid Blinking + Eye Saccades + Vivid Moods
    const morphMeshes = morphMeshesRef.current;
    if (morphMeshes.length > 0) {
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
      const lerpAlpha = Math.min(1, delta * 21);

      const RHUBARB_KEYS = ["A", "B", "C", "D", "E", "F", "G", "H", "X"] as const;
      for (const mesh of morphMeshes) {
        const dict = mesh.morphTargetDictionary;
        const inf = mesh.morphTargetInfluences;
        if (!dict || !inf) continue;
        for (const key of RHUBARB_KEYS) {
          const idx = dict[key];
          if (idx === undefined) continue;
          const target = lip.isSpeaking && lip.cue === key && key !== "X" ? lip.weight : 0;
          inf[idx] = THREE.MathUtils.lerp(inf[idx], target, lerpAlpha);
        }
      }

      // Real 3D Eyelid Blinking every ~1.6–3.1s
      blinkTimerRef.current -= delta;
      if (blinkTimerRef.current <= -0.18) {
        blinkTimerRef.current = 1.6 + Math.random() * 1.5;
      }
      const isBlinking = blinkTimerRef.current < 0;
      dampKey(["blink"], isBlinking ? 1.0 : 0.0, isBlinking ? 52 : 34);

      // Natural Eye Saccades ("इधर-उधर देखना")
      gazeTimerRef.current -= delta;
      if (gazeTimerRef.current <= 0) {
        gazeTimerRef.current = 1.3 + Math.random() * 1.5;
        const r = Math.random();
        if (r < 0.32) gazeTargetRef.current = { x: -1, y: 0 };
        else if (r < 0.64) gazeTargetRef.current = { x: 1, y: 0 };
        else if (r < 0.80) gazeTargetRef.current = { x: 0, y: 1 };
        else gazeTargetRef.current = { x: 0, y: 0 };
      }
      const gx = faceMood === "thinking" ? 0.85 : gazeTargetRef.current.x;
      const gy = faceMood === "thinking" ? 0.9 : gazeTargetRef.current.y;
      dampKey(["look_left"], gx < -0.1 ? Math.abs(gx) : 0, 14);
      dampKey(["look_right"], gx > 0.1 ? gx : 0, 14);
      dampKey(["look_up"], gy > 0.1 ? gy : 0, 14);

      // Vivid facial moods (clamp angry eyelid weight while blinking so lids never double-displace!)
      dampKey(["angry"], faceMood === "angry" ? (isBlinking ? 0.45 : 1.0) : 0, 11);
      dampKey(["happy"], faceMood === "happy" ? 1.0 : 0, 11);
      dampKey(["surprised"], faceMood === "surprised" ? 1.0 : 0, 11);
    }

    // Playful 220ms Squash & Stretch spring bounce on direct teacher touch!
    if (groupRef.current) {
      const elapsedMs = Date.now() - touchBounceAt;
      if (touchBounceAt > 0 && elapsedMs >= 0 && elapsedMs < 240) {
        const p = elapsedMs / 240;
        const env = Math.sin(p * Math.PI);
        const sx = 1 + 0.08 * env;
        const sy = 1 - 0.10 * env;
        groupRef.current.scale.set(sx, sy, sx);
      } else {
        groupRef.current.scale.set(1, 1, 1);
      }
    }
  });

  if (!loadedAsset) return <PlaceholderCharacter />;

  const handleZonePointerDown =
    (zone: "nose" | "head" | "body") => (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      void triggerTouchReaction(zone);
    };

  return (
    <group ref={groupRef} position={[0, 0, 0]}>
      <primitive object={loadedAsset.scene} />
      {/* 1. Nose hit-zone (highest priority playful poke) */}
      <mesh
        position={[0, 1.76, 0.34]}
        onPointerDown={handleZonePointerDown("nose")}
        onPointerOver={() => {
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
      >
        <sphereGeometry args={[0.14, 10, 10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {/* 2. Head / hair / glasses hit-zone */}
      <mesh
        position={[0, 1.98, 0.05]}
        onPointerDown={handleZonePointerDown("head")}
        onPointerOver={() => {
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
      >
        <sphereGeometry args={[0.28, 10, 10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {/* 3. Body / chest / belly / saree hit-zone */}
      <mesh
        position={[0, 1.15, 0.08]}
        onPointerDown={handleZonePointerDown("body")}
        onPointerOver={() => {
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
      >
        <sphereGeometry args={[0.34, 10, 10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

/**
 * Lightweight 22.8 KB Meshopt Lab room + glowing spinning 3D Atom + bubbling chemical particles
 */
function LabRoomProps({ shadowsEnabled }: { shadowsEnabled: boolean }) {
  const [labScene, setLabScene] = useState<THREE.Object3D | null>(() => {
    const cached = sharedAssetManager.getCached("/models/lab.glb");
    return cached ? (cached.gltf.scene as unknown as THREE.Object3D) : null;
  });
  const rareEvent = useGameStore((s) => s.rareEvent);
  const globeRef = useRef<THREE.Object3D | null>(null);
  const atomRef = useRef<THREE.Group>(null);
  const bubblesRef = useRef<THREE.Group>(null);

  useEffect(() => {
    let active = true;
    if (!labScene) {
      sharedAssetManager
        .load("/models/lab.glb")
        .then((entry) => {
          if (active) setLabScene(entry.gltf.scene as unknown as THREE.Object3D);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [labScene]);

  useEffect(() => {
    if (!labScene) return;
    labScene.traverse((obj) => {
      if (obj.name === "GlobeSphere") globeRef.current = obj;
      if (obj.name === "WallClock" || obj.name === "WallClockRim") obj.visible = false;
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = shadowsEnabled;
        obj.receiveShadow = shadowsEnabled;
      }
    });
  }, [labScene, shadowsEnabled]);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (globeRef.current) globeRef.current.rotation.y += delta * 0.7;
    if (atomRef.current) {
      atomRef.current.rotation.z = t * 0.55;
      atomRef.current.rotation.y = Math.sin(t * 0.8) * 0.35;
    }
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
      {labScene && <primitive object={labScene} />}
      <group ref={atomRef} position={[-1.78, 2.25, -1.25]}>
        <mesh>
          <sphereGeometry args={[0.11, 16, 16]} />
          <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.85} roughness={0.2} />
        </mesh>
        <mesh rotation={[0.4, 0.2, 0]}>
          <torusGeometry args={[0.32, 0.018, 10, 32]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.7} />
        </mesh>
        <mesh rotation={[-0.4, 0.2, Math.PI / 3]}>
          <torusGeometry args={[0.32, 0.018, 10, 32]} />
          <meshStandardMaterial color="#f472b6" emissive="#ec4899" emissiveIntensity={0.7} />
        </mesh>
        <mesh rotation={[0.2, -0.5, -Math.PI / 3]}>
          <torusGeometry args={[0.32, 0.018, 10, 32]} />
          <meshStandardMaterial color="#4ade80" emissive="#22c55e" emissiveIntensity={0.7} />
        </mesh>
      </group>
      <group ref={bubblesRef}>
        {Array.from({ length: 10 }).map((_, i) => (
          <mesh key={i} position={[1.25, 1.2, 0.35]}>
            <sphereGeometry args={[1, 8, 8]} />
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

function ForestGurukulProps({ shadowsEnabled }: { shadowsEnabled: boolean }) {
  const treePositions: [number, number, number, number][] = [
    [-2.4, 0, -2.2, 1.15],
    [-1.4, 0, -2.8, 0.95],
    [1.6, 0, -2.6, 1.05],
    [2.5, 0, -2.0, 1.2],
    [0.0, 0, -3.5, 1.3],
  ];

  return (
    <group>
      {treePositions.map(([tx, ty, tz, sc], idx) => (
        <group key={idx} position={[tx, ty, tz]} scale={sc}>
          <mesh position={[0, 0.9, 0]} castShadow={shadowsEnabled}>
            <cylinderGeometry args={[0.14, 0.22, 1.8, 8]} />
            <meshStandardMaterial color="#78350f" roughness={0.85} />
          </mesh>
          <mesh position={[0, 2.05, 0]} castShadow={shadowsEnabled}>
            <sphereGeometry args={[0.78, 14, 12]} />
            <meshStandardMaterial color={idx % 2 === 0 ? "#15803d" : "#16a34a"} roughness={0.75} />
          </mesh>
          <mesh position={[0.42, 1.82, 0.2]}>
            <sphereGeometry args={[0.52, 12, 10]} />
            <meshStandardMaterial color="#22c55e" roughness={0.75} />
          </mesh>
          <mesh position={[-0.4, 1.85, 0.15]}>
            <sphereGeometry args={[0.5, 12, 10]} />
            <meshStandardMaterial color="#166534" roughness={0.75} />
          </mesh>
        </group>
      ))}
      <mesh position={[2.2, 3.2, -5.5]}>
        <sphereGeometry args={[0.55, 16, 16]} />
        <meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.9} />
      </mesh>
      <group position={[0, 0, -2.0]}>
        <mesh position={[0, 0.08, 0]} receiveShadow={shadowsEnabled}>
          <boxGeometry args={[3.8, 0.16, 1.8]} />
          <meshStandardMaterial color="#d97706" roughness={0.85} />
        </mesh>
        {[-1.55, 1.55].map((px, i) => (
          <mesh key={i} position={[px, 1.15, 0.65]} castShadow={shadowsEnabled}>
            <cylinderGeometry args={[0.09, 0.1, 2.1, 8]} />
            <meshStandardMaterial color="#78350f" roughness={0.75} />
          </mesh>
        ))}
        <mesh position={[0, 1.15, -0.55]} receiveShadow={shadowsEnabled}>
          <boxGeometry args={[3.6, 2.1, 0.14]} />
          <meshStandardMaterial color="#fde68a" roughness={0.85} />
        </mesh>
        <mesh position={[0, 2.65, 0]} rotation={[0, Math.PI / 4, 0]} castShadow={shadowsEnabled}>
          <coneGeometry args={[2.85, 1.15, 4]} />
          <meshStandardMaterial color="#b45309" roughness={0.9} />
        </mesh>
      </group>
      <mesh position={[-1.45, 0.25, -0.55]} castShadow={shadowsEnabled}>
        <cylinderGeometry args={[0.38, 0.44, 0.5, 10]} />
        <meshStandardMaterial color="#a16207" roughness={0.8} />
      </mesh>
      <group position={[1.45, 0, -0.45]}>
        <mesh position={[0, 0.35, 0]}>
          <cylinderGeometry args={[0.06, 0.14, 0.7, 10]} />
          <meshStandardMaterial color="#d97706" metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.78, 0]}>
          <sphereGeometry args={[0.09, 10, 10]} />
          <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.5} />
        </mesh>
      </group>
    </group>
  );
}

function SchoolClassroomProps({ shadowsEnabled }: { shadowsEnabled: boolean }) {
  return (
    <group>
      <group position={[0, 1.85, -1.52]}>
        <mesh castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <boxGeometry args={[3.5, 1.68, 0.08]} />
          <meshStandardMaterial color="#78350f" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[3.28, 1.46]} />
          <meshStandardMaterial color="#14532d" roughness={0.88} />
        </mesh>
        <mesh position={[0, -0.82, 0.12]}>
          <boxGeometry args={[3.3, 0.06, 0.16]} />
          <meshStandardMaterial color="#92400e" roughness={0.7} />
        </mesh>
        <mesh position={[-0.6, -0.77, 0.14]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.015, 0.015, 0.14, 8]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
        <mesh position={[0.4, -0.76, 0.14]}>
          <boxGeometry args={[0.2, 0.06, 0.08]} />
          <meshStandardMaterial color="#b45309" />
        </mesh>
      </group>
      <group position={[1.45, 0, -0.45]}>
        <mesh position={[0, 0.78, 0]} castShadow={shadowsEnabled}>
          <boxGeometry args={[0.95, 0.08, 0.6]} />
          <meshStandardMaterial color="#92400e" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.39, 0]}>
          <boxGeometry args={[0.85, 0.72, 0.5]} />
          <meshStandardMaterial color="#b45309" roughness={0.7} />
        </mesh>
        <mesh position={[-0.18, 0.86, 0]}>
          <boxGeometry args={[0.26, 0.07, 0.2]} />
          <meshStandardMaterial color="#dc2626" />
        </mesh>
        <mesh position={[-0.16, 0.92, 0.01]} rotation={[0, 0.15, 0]}>
          <boxGeometry args={[0.24, 0.06, 0.19]} />
          <meshStandardMaterial color="#2563eb" />
        </mesh>
      </group>
      <mesh position={[-2.2, 1.95, -1.56]}>
        <boxGeometry args={[0.82, 1.05, 0.03]} />
        <meshStandardMaterial color="#fef08a" roughness={0.7} />
      </mesh>
    </group>
  );
}

function KindergartenClassroomProps({ shadowsEnabled }: { shadowsEnabled: boolean }) {
  return (
    <group>
      {/* Warm Pastel Learning Board with Soft Pink-Gold Frame */}
      <group position={[0, 1.88, -1.52]}>
        <mesh castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <boxGeometry args={[3.4, 1.62, 0.08]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[3.18, 1.4]} />
          <meshStandardMaterial color="#0f766e" roughness={0.85} />
        </mesh>
      </group>
      {/* Colorful Classroom Bunting Pennants across top */}
      {[-1.5, -1.0, -0.5, 0.0, 0.5, 1.0, 1.5].map((bx, i) => (
        <mesh key={i} position={[bx, 2.86, -1.42]} rotation={[0, 0, Math.PI]}>
          <coneGeometry args={[0.14, 0.24, 3]} />
          <meshStandardMaterial
            color={["#f43f5e", "#facc15", "#38bdf8", "#a855f7", "#22c55e", "#fb923c", "#ec4899"][i]}
            roughness={0.5}
          />
        </mesh>
      ))}
      {/* Warm Wooden Teacher Desk with Flower Vase & Red Apple */}
      <group position={[1.42, 0, -0.45]}>
        <mesh position={[0, 0.78, 0]} castShadow={shadowsEnabled}>
          <boxGeometry args={[0.92, 0.08, 0.58]} />
          <meshStandardMaterial color="#d97706" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.39, 0]}>
          <boxGeometry args={[0.82, 0.72, 0.48]} />
          <meshStandardMaterial color="#fde68a" roughness={0.7} />
        </mesh>
        {/* Flower Vase */}
        <mesh position={[0.18, 0.94, 0]}>
          <cylinderGeometry args={[0.06, 0.08, 0.24, 12]} />
          <meshStandardMaterial color="#ec4899" roughness={0.3} />
        </mesh>
        <mesh position={[0.18, 1.12, 0]}>
          <sphereGeometry args={[0.11, 12, 12]} />
          <meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.35} />
        </mesh>
        {/* Shiny Red Apple */}
        <mesh position={[-0.18, 0.88, 0.08]}>
          <sphereGeometry args={[0.07, 12, 12]} />
          <meshStandardMaterial color="#ef4444" roughness={0.25} />
        </mesh>
      </group>
      {/* Cute Rainbow Star Poster on Left Wall */}
      <mesh position={[-2.18, 1.95, -1.56]}>
        <boxGeometry args={[0.82, 1.05, 0.03]} />
        <meshStandardMaterial color="#fbcfe8" roughness={0.65} />
      </mesh>
    </group>
  );
}

function PlaceholderCharacter() {
  return (
    <mesh position={[0, 1.2, 0]}>
      <capsuleGeometry args={[0.28, 0.85, 8, 16]} />
      <meshStandardMaterial color="#f8fafc" roughness={0.5} />
    </mesh>
  );
}

function CameraRig() {
  const { camera, size } = useThree();
  const screenShake = useGameStore((s) => s.screenShake);
  const clip = useGameStore((s) => s.clip);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const isAngry = clip === "angry";
    // Responsive Z pullback on narrow portrait mobile viewports (360x740) so head/hands never clip!
    const aspect = size.width / Math.max(1, size.height);
    const portraitPullback = aspect < 0.85 ? THREE.MathUtils.clamp((0.85 - aspect) * 1.45, 0, 0.85) : 0;
    const baseZ = (isAngry ? 2.68 : 3.28) + portraitPullback;
    let cx = Math.sin(t * 0.45) * (isAngry ? 0.05 : 0.09);
    let cy = (isAngry ? 1.62 : 1.56) + Math.sin(t * 0.7) * 0.025;

    if (screenShake) {
      cx += (Math.random() - 0.5) * 0.16;
      cy += (Math.random() - 0.5) * 0.12;
    }

    camera.position.x = THREE.MathUtils.lerp(camera.position.x, cx, 0.14);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, cy, 0.14);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, baseZ, 0.12);
    camera.lookAt(0, isAngry ? 1.54 : 1.38, 0);
  });

  return null;
}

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
          child.position.y = 3.2 - ((t * 0.65 + i * 0.27) % 3.4);
          child.position.x = ((i * 1.37) % 4.6) - 2.3 + Math.sin(t + i) * 0.15;
          child.position.z = ((i * 0.73) % 2.2) - 0.8;
        });
      } else if (sceneEnvFx === "rain") {
        particlesRef.current.children.forEach((child, i) => {
          child.position.y = 3.3 - ((t * 3.4 + i * 0.23) % 3.5);
          child.position.x = ((i * 1.19) % 4.4) - 2.2;
          child.position.z = ((i * 0.61) % 2.0) - 0.7;
        });
      } else if (sceneEnvFx === "fire") {
        particlesRef.current.children.forEach((child, i) => {
          child.position.y = ((t * 1.4 + i * 0.31) % 2.6) + 0.15;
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
        {Array.from({ length: 24 }).map((_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.045, 6, 6]} />
            <meshStandardMaterial color="#ffffff" emissive="#e0f2fe" emissiveIntensity={0.6} />
          </mesh>
        ))}
      </group>
    );
  }
  if (sceneEnvFx === "rain") {
    return (
      <group ref={particlesRef}>
        {Array.from({ length: 24 }).map((_, i) => (
          <mesh key={i}>
            <cylinderGeometry args={[0.008, 0.008, 0.24, 5]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0ea5e9" emissiveIntensity={0.7} />
          </mesh>
        ))}
      </group>
    );
  }
  if (sceneEnvFx === "fire") {
    return (
      <group ref={particlesRef}>
        {Array.from({ length: 18 }).map((_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.05, 6, 6]} />
            <meshStandardMaterial color="#fb923c" emissive="#f97316" emissiveIntensity={1.4} />
          </mesh>
        ))}
      </group>
    );
  }
  if (sceneEnvFx === "night") {
    return (
      <group>
        <mesh position={[1.55, 2.45, -1.4]}>
          <sphereGeometry args={[0.28, 16, 16]} />
          <meshStandardMaterial color="#fef9c3" emissive="#fde047" emissiveIntensity={1.1} />
        </mesh>
        {[-1.8, -1.1, -0.4, 0.5, 1.1, 2.0].map((sx, i) => (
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
            <torusGeometry args={[1.95 - i * 0.085, 0.042, 8, 36, Math.PI]} />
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
  const characterLoaded = useGameStore((s) => s.characterLoaded);
  const setCharacterLoaded = useGameStore((s) => s.setCharacterLoaded);
  const triggerTouchReaction = useGameStore((s) => s.triggerTouchReaction);
  const deviceProfile = useMemo(() => detectDeviceProfile(), []);
  const [loadProgress, setLoadProgress] = useState(0);
  const [webglLost, setWebglLost] = useState(false);
  const [hasWebGL, setHasWebGL] = useState(true);
  const pointerGazeRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const ok = isWebGLAvailable();
    setHasWebGL(ok);
    if (!ok) {
      // Unblock startGame() immediately so audio & quiz still run cleanly in 2D mode!
      setCharacterLoaded(true);
    }
  }, [setCharacterLoaded]);

  const isAngry = faceMood === "angry";
  const isNight = sceneEnvFx === "night";
  const isAryabhata = characterId === "aryabhata";
  const isDandaSir = characterId === "danda_sir";
  const isMeethiMadam = characterId === "meethi_madam";
  const isScientist = !isAryabhata && !isDandaSir && !isMeethiMadam;

  const profile = getCharacterProfile(characterId);
  // Low-end ₹10K phones get ultra-light 554-649KB Meshopt GLBs; mid/high get enhanced 711-817KB Meshopt GLBs!
  const modelUrl =
    deviceProfile.tier === "low"
      ? profile.originalModelUrl
      : (profile.enhancedModelUrl ?? profile.originalModelUrl);

  const shadowsEnabled = deviceProfile.shadows && !deviceProfile.isSoftwareGl;
  const dprValue: number | [number, number] = deviceProfile.tier === "low" ? 1 : deviceProfile.dpr;

  const bgColor = isNight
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
  const wallColor = isNight
    ? "#1e293b"
    : sceneEnvFx === "snow"
      ? "#e0f2fe"
      : isAngry
        ? "#fecdd3"
        : isMeethiMadam
          ? "#fce7f3"
          : isDandaSir
            ? "#fef9c3"
            : "#fef3c7";
  const floorColor = sceneEnvFx === "snow" ? "#e2e8f0" : isAryabhata ? "#4ade80" : "#92400e";

  return (
    <div
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        pointerGazeRef.current.x = THREE.MathUtils.clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
        pointerGazeRef.current.y = THREE.MathUtils.clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
      }}
      onPointerLeave={() => {
        pointerGazeRef.current.x = 0;
        pointerGazeRef.current.y = 0;
      }}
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
      {(!hasWebGL || webglLost) ? (
        <Fallback2DTeacherStage
          characterId={characterId}
          faceMood={faceMood}
          onTouch={(z) => void triggerTouchReaction(z)}
        />
      ) : (
        <ModelErrorBoundary
          fallback={
            <Fallback2DTeacherStage
              characterId={characterId}
              faceMood={faceMood}
              onTouch={(z) => void triggerTouchReaction(z)}
            />
          }
        >
      <Canvas
        shadows={shadowsEnabled}
        dpr={dprValue}
        onCreated={({ gl }) => {
          const dom = gl.domElement;
          dom.addEventListener(
            "webglcontextlost",
            (ev) => {
              ev.preventDefault();
              setWebglLost(true);
              setCharacterLoaded(true);
            },
            false
          );
          dom.addEventListener(
            "webglcontextrestored",
            () => {
              setWebglLost(false);
            },
            false
          );
        }}
        gl={{
          antialias: deviceProfile.antialias && !deviceProfile.isSoftwareGl,
          powerPreference: deviceProfile.tier === "low" ? "low-power" : "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.04,
        }}
        style={{ width: "100%", height: "100%" }}
        camera={{ position: [0, 1.56, 3.28], fov: 40 }}
      >
        <color attach="background" args={[bgColor]} />
        <fog attach="fog" args={[bgColor, 8, 22]} />

        {/* Crisp 3-Point Pixar Lighting (0 shader compile lag, rich depth on ₹10K phones!) */}
        <hemisphereLight
          args={[
            isNight ? "#94a3b8" : "#ffffff",
            isAryabhata ? "#22c55e" : "#d97706",
            isNight ? 0.65 : 1.15,
          ]}
        />
        <directionalLight
          position={[3.0, 5.2, 4.2]}
          intensity={isNight ? 1.1 : 1.75}
          color={isAryabhata ? "#fff7ed" : "#fffbeb"}
          castShadow={shadowsEnabled}
          shadow-mapSize={[deviceProfile.shadowMapSize, deviceProfile.shadowMapSize]}
          shadow-bias={-0.0008}
          shadow-normalBias={0.045}
        />
        <pointLight
          position={[-2.5, 2.5, 2.2]}
          intensity={isNight ? 0.45 : 0.9}
          color={isScientist ? "#dbeafe" : "#fef08a"}
          distance={9}
        />
        <directionalLight
          position={[-2.6, 3.0, -3.0]}
          intensity={0.75}
          color={isAngry ? "#fda4af" : "#e0f2fe"}
        />
        {isAngry && <pointLight position={[0, 2.1, 2.2]} intensity={3.2} color="#ef4444" distance={6} />}

        {/* Walls for Scientist Lab & Danda Sir School Classroom */}
        {!isAryabhata && (
          <>
            <mesh position={[0, 2.2, -1.65]} receiveShadow={shadowsEnabled}>
              <planeGeometry args={[20, 10]} />
              <meshStandardMaterial color={wallColor} roughness={0.82} />
            </mesh>
            <mesh position={[0, 0.45, -1.62]} receiveShadow={shadowsEnabled}>
              <planeGeometry args={[20, 0.9]} />
              <meshStandardMaterial color="#b45309" roughness={0.75} />
            </mesh>
            {isScientist && (
              <group position={[2.1, 2.15, -1.6]}>
                <mesh>
                  <boxGeometry args={[1.15, 1.15, 0.06]} />
                  <meshStandardMaterial color="#78350f" roughness={0.6} />
                </mesh>
                <mesh position={[0, 0, 0.035]}>
                  <planeGeometry args={[0.98, 0.98]} />
                  <meshStandardMaterial color="#7dd3fc" emissive="#38bdf8" emissiveIntensity={0.45} />
                </mesh>
              </group>
            )}
          </>
        )}

        {/* Ground Floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow={shadowsEnabled}>
          <planeGeometry args={[26, 22]} />
          <meshStandardMaterial color={floorColor} roughness={isAryabhata ? 0.9 : 0.68} />
        </mesh>

        {/* Soft Lightweight Ground Shadow Disc (0 GPU shadow-map overhead on ₹10K phones!) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <circleGeometry args={[0.62, 24]} />
          <meshBasicMaterial color="#0f172a" transparent opacity={0.22} depthWrite={false} />
        </mesh>

        <ModelErrorBoundary fallback={<PlaceholderCharacter />}>
          <Suspense fallback={<PlaceholderCharacter />}>
            {isAryabhata ? (
              <ForestGurukulProps shadowsEnabled={shadowsEnabled} />
            ) : isMeethiMadam ? (
              <KindergartenClassroomProps shadowsEnabled={shadowsEnabled} />
            ) : isDandaSir ? (
              <SchoolClassroomProps shadowsEnabled={shadowsEnabled} />
            ) : (
              <LabRoomProps shadowsEnabled={shadowsEnabled} />
            )}
            <DynamicSceneEffects />
            <SceneProps3D />
            <CharacterGLB
              key={modelUrl}
              characterId={characterId}
              modelUrl={modelUrl}
              shadowsEnabled={shadowsEnabled}
              preloadOthers={deviceProfile.preloadOthers}
              pointerGazeRef={pointerGazeRef}
              onLoadProgress={setLoadProgress}
            />
          </Suspense>
        </ModelErrorBoundary>

        <CameraRig />
      </Canvas>
        </ModelErrorBoundary>
      )}

      {/* Clean Progress Indicator only while fetching on first load */}
      {!characterLoaded && loadProgress < 100 && (
        <div className="pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 rounded-full bg-slate-950/75 px-4 py-1.5 text-xs font-bold text-amber-300 backdrop-blur">
          टीचर तैयार हो रहे हैं... {loadProgress}%
        </div>
      )}
    </div>
  );
}
