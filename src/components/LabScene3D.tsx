"use client";

import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three/webgpu";
import { audioEngine } from "@/lib/audioEngine";
import { useGameStore } from "@/store/gameStore";
import {
  AnimationOrchestrator,
  createEnvironmentTexturePack,
  createRadialContactShadowTexture,
  createStudioEnvironmentMap,
  detectDeviceProfile,
  enhanceCharacterMaterials,
  getCharacterProfile,
  sharedAssetManager,
  useReducedMotion,
  type CharacterId,
  type EnvironmentTexturePack,
  type QualityTier,
} from "@/character";
import type { EnhancedMaterialBundle } from "@/character/core/materialEnhancer";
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
 * Loads the active teacher GLB (with original fallback ready for enhanced v2 drop-in),
 * blends baked NLA clips smoothly, upgrades material polish subtly, and drives all
 * 12 procedural skills simultaneously via AnimationOrchestrator (Skill 13).
 */
function CharacterGLB({
  characterId,
  modelUrl,
  pointerGazeRef,
  reducedMotion,
  liteMaterials,
  preloadOthers,
  onLoadProgress,
}: {
  characterId: CharacterId;
  modelUrl: string;
  pointerGazeRef: React.MutableRefObject<{ x: number; y: number }>;
  reducedMotion: boolean;
  liteMaterials: boolean;
  preloadOthers: boolean;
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
  const orchestrator = useMemo(() => new AnimationOrchestrator(), []);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Record<string, THREE.AnimationAction>>({});
  const prevActionRef = useRef<THREE.AnimationAction | null>(null);
  const matBundleRef = useRef<EnhancedMaterialBundle | null>(null);
  const entranceRef = useRef(0);

  const profile = useMemo(() => getCharacterProfile(characterId), [characterId]);

  const clip = useGameStore((s) => s.clip);
  const faceMood = useGameStore((s) => s.faceMood);
  const rareEvent = useGameStore((s) => s.rareEvent);
  const charFx = useGameStore((s) => s.charFx);
  const tally = useGameStore((s) => s.tally);
  const subtitle = useGameStore((s) => s.subtitle);
  const sceneProp3D = useGameStore((s) => s.sceneProp3D);
  const isBusy = useGameStore((s) => s.isBusy);
  const isFinished = useGameStore((s) => s.isFinished);
  const triggerNoseTap = useGameStore((s) => s.triggerNoseTap);
  const setCharacterLoaded = useGameStore((s) => s.setCharacterLoaded);

  const baseSkinColor = useMemo(
    () => new THREE.Color().setRGB(...profile.baseSkinRgb, THREE.SRGBColorSpace),
    [profile]
  );
  const angrySkinColor = useMemo(
    () => new THREE.Color().setRGB(...profile.angrySkinRgb, THREE.SRGBColorSpace),
    [profile]
  );
  const targetSkinColor = useMemo(() => new THREE.Color(), []);

  // Priority active-first load via shared GLTFLoader/DRACO/Meshopt/KTX2 cache
  useEffect(() => {
    let active = true;
    const syncHit = sharedAssetManager.getCached(modelUrl);

    if (syncHit) {
      setCharacterLoaded(true);
      onLoadProgress(100);
      if (preloadOthers) {
        const otherUrls = [
          "/models/scientist.glb",
          "/models/aryabhata.glb",
          "/models/danda_sir.glb",
          "/models/lab.glb",
        ].filter((u) => u !== modelUrl);
        sharedAssetManager.preloadInBackground(otherUrls);
      }
      return () => {
        active = false;
      };
    }

    setCharacterLoaded(false);
    entranceRef.current = 0;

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

        // Background sequential idle prefetch ONLY on mid/high devices (protects RAM & data on budget phones!)
        if (preloadOthers) {
          const otherUrls = [
            "/models/scientist.glb",
            "/models/aryabhata.glb",
            "/models/danda_sir.glb",
            "/models/lab.glb",
          ].filter((u) => u !== modelUrl);
          sharedAssetManager.preloadInBackground(otherUrls);
        }
      })
      .catch((err) => {
        if (process.env.NODE_ENV !== "production") {
          console.error("[CharacterEngine] Failed to load model:", modelUrl, err);
        }
      });

    return () => {
      active = false;
    };
  }, [modelUrl, preloadOthers, onLoadProgress, setCharacterLoaded]);

  // Programmatic TSL material enhancement (read-only GLBs!) + AnimationMixer + clean disposal
  useEffect(() => {
    if (!loadedAsset) return;
    const { scene, animations } = loadedAsset;

    // Restore pristine GLB materials if revisiting a cached teacher scene
    scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (!mesh.userData.__origMaterial) {
        mesh.userData.__origMaterial = mesh.material;
      } else {
        mesh.material = mesh.userData.__origMaterial as THREE.Material | THREE.Material[];
      }
    });

    const bundle = enhanceCharacterMaterials(scene, characterId, { liteMaterials });
    // Keep materials opaque from frame 0 (no transparent -> opaque flip = zero double shader compile!)
    matBundleRef.current = bundle;
    entranceRef.current = 0;

    const bound = orchestrator.bind(scene, profile);
    if (process.env.NODE_ENV !== "production" && bound) {
      console.info(
        `[CharacterRig] Bound ${profile.id} (${modelUrl}) | bones=${bound.boneCaps.boneCount} | morphs=${bound.morphKeys.length}`
      );
    }

    const mixer = new THREE.AnimationMixer(scene);
    const map: Record<string, THREE.AnimationAction> = {};
    for (const animClip of animations) {
      map[animClip.name] = mixer.clipAction(animClip);
    }
    mixerRef.current = mixer;
    actionsRef.current = map;
    prevActionRef.current = null;

    mixer.stopAllAction();
    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      mixerRef.current = null;
      actionsRef.current = {};
      prevActionRef.current = null;
      sharedAssetManager.disposeInstanceMaterials(bundle.ownedMaterials);
      for (const tex of bundle.ownedTextures) {
        tex.dispose();
      }
      bundle.ownedTextures.clear();
      matBundleRef.current = null;
    };
  }, [loadedAsset, characterId, liteMaterials, modelUrl, profile, orchestrator]);

  // Smooth crossFadeTo blending between base animation clips
  useEffect(() => {
    if (!loadedAsset) return;
    const map = actionsRef.current;
    const nextAction = map[clip] || map["idle"];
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
  }, [loadedAsset, clip]);

  useFrame((state, delta) => {
    if (!loadedAsset) return;
    // Strict dt <= 0.05s clamp so tab switches never break springs or animations
    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    const t = state.clock.getElapsedTime();

    // Smooth zero-recompile scale-in entrance (0.9 -> 1.0) on character mount/switch
    if (groupRef.current && entranceRef.current < 1) {
      entranceRef.current = Math.min(1, entranceRef.current + dt * 4.5);
      const ease = 1 - Math.pow(1 - entranceRef.current, 3);
      groupRef.current.scale.setScalar(0.9 + 0.1 * ease);
    }

    const lip = audioEngine.getLipSyncFrame();
    const countProgress =
      clip === "counting"
        ? Math.min(1, (tally.drawnA + tally.drawnB) / Math.max(1, tally.a + tally.b))
        : 0;

    // Gentle listening state when question is ready and teacher is waiting for kid's tap
    const isListening = !lip.isSpeaking && !isBusy && !isFinished && clip === "idle";

    mixerRef.current?.update(dt);

    const result = orchestrator.update({
      time: t,
      delta: dt,
      profile,
      clip,
      emotion: faceMood,
      isSpeaking: lip.isSpeaking,
      isListening,
      lipSync: lip,
      rareEvent,
      charFx,
      hasActiveProp: Boolean(sceneProp3D),
      countProgress,
      subtitle,
      pointerGaze: pointerGazeRef.current,
      reducedMotion,
    });

    // Smoothly damp root transform from orchestrator (weight shift, counting walk, comedy fall/hop/dizzy)
    if (groupRef.current) {
      const r = result.rootOffset;
      groupRef.current.position.x = THREE.MathUtils.damp(groupRef.current.position.x, r.px, 7, dt);
      groupRef.current.position.y = THREE.MathUtils.damp(groupRef.current.position.y, r.py, 8, dt);
      groupRef.current.position.z = THREE.MathUtils.damp(groupRef.current.position.z, r.pz, 6, dt);
      groupRef.current.rotation.x = THREE.MathUtils.damp(groupRef.current.rotation.x, r.rx, 8, dt);
      groupRef.current.rotation.y = THREE.MathUtils.damp(groupRef.current.rotation.y, r.ry, 7, dt);
      groupRef.current.rotation.z = THREE.MathUtils.damp(groupRef.current.rotation.z, r.rz, 9, dt);
    }

    // Smooth emotional skin tint on upgraded TSL node materials (warm normal -> flushed angry red!)
    const skins = matBundleRef.current?.skinMaterials;
    if (skins && skins.length > 0) {
      targetSkinColor.copy(baseSkinColor).lerp(angrySkinColor, result.skinTintStrength);
      for (let i = 0; i < skins.length; i++) {
        skins[i].color.lerp(targetSkinColor, Math.min(dt * 6, 1));
      }
    }
  });

  if (!loadedAsset) {
    return <PlaceholderCharacter />;
  }

  return (
    <group ref={groupRef} position={[0, 0, 0]}>
      <primitive object={loadedAsset.scene} />
      {/* Invisible tap hitbox on teacher's nose -> Sneeze Easter Egg! */}
      <mesh
        position={profile.noseHitboxOffset}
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
 * Loads public/models/lab.glb through sharedAssetManager + animated bubbling chemical particles,
 * spinning globe, and 3D spinning atom sculpture.
 */
function LabRoomProps() {
  const [labScene, setLabScene] = useState<THREE.Object3D | null>(null);
  const rareEvent = useGameStore((s) => s.rareEvent);
  const globeRef = useRef<THREE.Object3D | null>(null);
  const atomRef = useRef<THREE.Group>(null);
  const bubblesRef = useRef<THREE.Group>(null);

  useEffect(() => {
    let active = true;
    sharedAssetManager
      .load("/models/lab.glb")
      .then((entry) => {
        if (!active) return;
        const s = entry.gltf.scene as unknown as THREE.Object3D;
        s.traverse((obj) => {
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
        setLabScene(s);
      })
      .catch(() => {
        // Silent fallback if lab.glb fails
      });
    return () => {
      active = false;
    };
  }, []);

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
      {labScene && <primitive object={labScene} />}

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
function CameraRig({ reducedMotion }: { reducedMotion: boolean }) {
  const screenShake = useGameStore((s) => s.screenShake);
  const clip = useGameStore((s) => s.clip);

  useFrame((state, delta) => {
    const cam = state.camera;
    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    const t = state.clock.getElapsedTime();
    const isAngry = clip === "angry";

    // Continuous aspect-ratio-aware framing across ultra-narrow foldables (0.35) through 32:9 ultra-wide (4.0)
    const aspect = THREE.MathUtils.clamp(
      state.size.width / Math.max(1, state.size.height),
      0.35,
      4.0
    );
    const narrowOffset = aspect < 1.2 ? Math.pow(1.2 - aspect, 1.05) * 2.55 : 0;
    const wideOffset = aspect > 1.75 ? -Math.min(0.45, (aspect - 1.75) * 0.24) : 0;

    const baseZ = THREE.MathUtils.clamp(
      (isAngry ? 2.58 : 3.28) + narrowOffset + wideOffset,
      2.35,
      5.6
    );
    const baseY = (isAngry ? 1.6 : 1.52) + (aspect < 0.85 ? -0.05 : 0);
    const lookY = (isAngry ? 1.52 : 1.35) + (aspect < 0.85 ? -0.05 : 0);

    const swayAmp = reducedMotion ? 0.2 : 1.0;
    let cx = Math.sin(t * 0.45) * (isAngry ? 0.04 : 0.08) * swayAmp;
    let cy = baseY + Math.sin(t * 0.7) * 0.025 * swayAmp;

    if (screenShake && !reducedMotion) {
      cx += (Math.random() - 0.5) * 0.16;
      cy += (Math.random() - 0.5) * 0.12;
    }

    cam.position.x = THREE.MathUtils.damp(cam.position.x, cx, 7, dt);
    cam.position.y = THREE.MathUtils.damp(cam.position.y, cy, 7, dt);
    cam.position.z = THREE.MathUtils.damp(cam.position.z, baseZ, 6, dt);
    cam.lookAt(0, lookY, 0);
  });

  return null;
}

/**
 * Shared lightweight procedural PMREM studio environment (zero HDRI 404s, WebGPU + WebGL 2).
 */
function StudioEnvironment({ isNight }: { isNight: boolean }) {
  const envRef = useRef<ReturnType<typeof createStudioEnvironmentMap> | null>(null);

  useFrame((state) => {
    if (!envRef.current) {
      try {
        envRef.current = createStudioEnvironmentMap(
          state.gl as unknown as THREE.WebGPURenderer
        );
        state.scene.environment = envRef.current.texture;
      } catch {
        // Safe no-op if renderer backend lacks PMREM support
        return;
      }
    }
    const targetIntensity = isNight ? 0.26 : 0.38;
    if (state.scene.environmentIntensity !== targetIntensity) {
      state.scene.environmentIntensity = targetIntensity;
    }
  });

  useEffect(() => {
    return () => {
      envRef.current?.dispose();
      envRef.current = null;
    };
  }, []);

  return null;
}

/**
 * Zero-GLSL radial contact shadow decal (replaces drei's GLSL-only <ContactShadows>).
 * Works identically under WebGPURenderer and WebGL 2 fallback.
 */
function RadialContactShadow() {
  const shadowTex = useMemo(() => createRadialContactShadowTexture(), []);

  useEffect(() => {
    return () => {
      shadowTex.dispose();
    };
  }, [shadowTex]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
      <planeGeometry args={[2.7, 2.7]} />
      <meshBasicMaterial
        map={shadowTex}
        transparent
        opacity={0.88}
        depthWrite={false}
      />
    </mesh>
  );
}

/**
 * Adaptive FPS governor (PerformanceMonitor-style throttling):
 * Steps DPR down gently if sustained frame times drop below ~34 fps on slow devices.
 */
function PerformanceGovernor({
  onThrottle,
}: {
  onThrottle: (tier: "high" | "medium" | "low") => void;
}) {
  const { gl } = useThree();
  const accumRef = useRef({ frames: 0, time: 0, tier: "high" as "high" | "medium" | "low" });

  useFrame((_, delta) => {
    const dt = Math.min(Math.max(delta, 0.001), 0.1);
    const acc = accumRef.current;
    acc.frames += 1;
    acc.time += dt;

    if (acc.time >= 1.5) {
      const fps = acc.frames / acc.time;
      acc.frames = 0;
      acc.time = 0;

      // Publish quiet internal diagnostics (no UI telemetry)
      if (typeof window !== "undefined") {
        const renderer = gl as unknown as {
          backend?: { isWebGPUBackend?: boolean };
          info?: { render?: { calls?: number; triangles?: number } };
        };
        (window as unknown as Record<string, unknown>).__CHARACTER_ENGINE_METRICS__ = {
          backend: renderer?.backend?.isWebGPUBackend ? "WebGPU" : "WebGL2",
          fps: Math.round(fps),
          drawCalls: renderer?.info?.render?.calls ?? 0,
          triangles: renderer?.info?.render?.triangles ?? 0,
          qualityTier: acc.tier,
          assets: sharedAssetManager.getMetricsSnapshot(),
        };
      }

      if (fps < 28 && acc.tier !== "low") {
        acc.tier = "low";
        onThrottle("low");
      } else if (fps < 36 && acc.tier === "high") {
        acc.tier = "medium";
        onThrottle("medium");
      }
    }
  });

  return null;
}

/**
 * Lush 3D Forest Gurukul Environment for Aryabhata Ji
 * (Trees, warm sunset sky, grass meadow, ancient banyan/palm grove — NO modern lab!)
 */
function ForestGurukulProps({ envTex }: { envTex: EnvironmentTexturePack | null }) {
  const treePositions: [number, number, number, number][] = [
    [-2.4, 0, -2.2, 1.15],
    [-1.4, 0, -2.8, 0.95],
    [1.6, 0, -2.6, 1.05],
    [2.5, 0, -2.0, 1.2],
    [0.0, 0, -3.5, 1.3],
  ];

  return (
    <group>
      {/* Stylized 3D Forest Trees with bark & dappled foliage textures */}
      {treePositions.map(([tx, ty, tz, sc], idx) => (
        <group key={idx} position={[tx, ty, tz]} scale={sc}>
          {/* Bark Trunk */}
          <mesh position={[0, 0.9, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.14, 0.22, 1.8, 12]} />
            <meshStandardMaterial
              color="#c89e7c"
              map={envTex?.bark ?? null}
              bumpMap={envTex?.bark ?? null}
              bumpScale={0.04}
              roughness={0.92}
            />
          </mesh>
          {/* Rich Dappled Foliage Canopy */}
          <mesh position={[0, 2.05, 0]} castShadow receiveShadow>
            <sphereGeometry args={[0.78, 18, 16]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? "#86c87e" : "#9bd48a"}
              map={envTex?.foliage ?? null}
              bumpMap={envTex?.foliage ?? null}
              bumpScale={0.05}
              roughness={0.84}
            />
          </mesh>
          <mesh position={[0.42, 1.82, 0.2]} castShadow receiveShadow>
            <sphereGeometry args={[0.52, 16, 14]} />
            <meshStandardMaterial
              color="#95d182"
              map={envTex?.foliage ?? null}
              bumpMap={envTex?.foliage ?? null}
              bumpScale={0.04}
              roughness={0.86}
            />
          </mesh>
          <mesh position={[-0.4, 1.85, 0.15]} castShadow receiveShadow>
            <sphereGeometry args={[0.5, 16, 14]} />
            <meshStandardMaterial
              color="#78ba70"
              map={envTex?.foliage ?? null}
              bumpMap={envTex?.foliage ?? null}
              bumpScale={0.04}
              roughness={0.86}
            />
          </mesh>
        </group>
      ))}

      {/* Warm Golden Sun in Sky */}
      <mesh position={[2.2, 3.2, -5.5]}>
        <sphereGeometry args={[0.55, 20, 20]} />
        <meshStandardMaterial
          color="#fde047"
          emissive="#f59e0b"
          emissiveIntensity={0.95}
        />
      </mesh>

      {/* Traditional Gurukul Hut (कुटिया) with Layered Thatched Roof & Bark Pillars */}
      <group position={[0, 0, -2.0]}>
        {/* Mud/Sandstone Platform */}
        <mesh position={[0, 0.08, 0]} receiveShadow>
          <boxGeometry args={[3.8, 0.16, 1.8]} />
          <meshStandardMaterial
            color="#d8aa6e"
            map={envTex?.sandstone ?? null}
            bumpMap={envTex?.sandstone ?? null}
            bumpScale={0.025}
            roughness={0.88}
          />
        </mesh>
        {/* Wooden Pillars */}
        {[-1.55, 1.55].map((px, i) => (
          <mesh key={i} position={[px, 1.15, 0.65]} castShadow receiveShadow>
            <cylinderGeometry args={[0.09, 0.11, 2.1, 12]} />
            <meshStandardMaterial
              color="#c89e7c"
              map={envTex?.bark ?? null}
              bumpMap={envTex?.bark ?? null}
              bumpScale={0.035}
              roughness={0.86}
            />
          </mesh>
        ))}
        {/* Back Sandstone Gurukul Wall */}
        <mesh position={[0, 1.15, -0.55]} receiveShadow>
          <boxGeometry args={[3.6, 2.1, 0.14]} />
          <meshStandardMaterial
            color="#ebd2a6"
            map={envTex?.sandstone ?? null}
            bumpMap={envTex?.sandstone ?? null}
            bumpScale={0.02}
            roughness={0.9}
          />
        </mesh>
        {/* Layered Thatched Conical Roof */}
        <mesh position={[0, 2.65, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
          <coneGeometry args={[2.85, 1.15, 4]} />
          <meshStandardMaterial
            color="#d49e66"
            map={envTex?.thatch ?? null}
            bumpMap={envTex?.thatch ?? null}
            bumpScale={0.055}
            roughness={0.95}
          />
        </mesh>
      </group>

      {/* Ancient Wooden Gurukul Seat & Brass Diya Stand */}
      <mesh position={[-1.45, 0.25, -0.55]} castShadow receiveShadow>
        <cylinderGeometry args={[0.38, 0.44, 0.5, 14]} />
        <meshStandardMaterial
          color="#c89660"
          map={envTex?.bark ?? null}
          bumpMap={envTex?.bark ?? null}
          bumpScale={0.035}
          roughness={0.88}
        />
      </mesh>
      <group position={[1.45, 0, -0.45]}>
        <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.06, 0.14, 0.7, 14]} />
          <meshStandardMaterial color="#d49b2c" metalness={0.85} roughness={0.26} />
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

function SchoolClassroomProps({
  wallColor,
  isNight,
  envTex,
}: {
  wallColor: string;
  isNight: boolean;
  envTex: EnvironmentTexturePack | null;
}) {
  return (
    <group>
      {/* Dedicated Warm Cream Classroom Back Wall (subtle matte plaster texture) */}
      <mesh position={[0, 2.2, -1.65]} receiveShadow>
        <planeGeometry args={[20, 10]} />
        <meshStandardMaterial
          color={wallColor}
          map={envTex?.wallPlaster ?? null}
          roughness={0.92}
        />
      </mesh>
      {/* Classroom Painted Dado Rail / Lower Wood Wainscot */}
      <mesh position={[0, 0.45, -1.62]} receiveShadow>
        <planeGeometry args={[20, 0.9]} />
        <meshStandardMaterial
          color="#c89664"
          map={envTex?.woodPlank ?? null}
          roughness={0.8}
        />
      </mesh>
      <mesh position={[0, 0.91, -1.6]}>
        <boxGeometry args={[20, 0.05, 0.04]} />
        <meshStandardMaterial color="#5c3114" roughness={0.62} />
      </mesh>
      {/* Sunlit Classroom Window with Mullions */}
      <group position={[2.25, 2.15, -1.58]}>
        <mesh castShadow>
          <boxGeometry args={[1.18, 1.24, 0.07]} />
          <meshStandardMaterial color="#6e3514" map={envTex?.bark ?? null} roughness={0.65} />
        </mesh>
        <mesh position={[0, 0, 0.04]}>
          <planeGeometry args={[1.0, 1.06]} />
          <meshStandardMaterial
            color={isNight ? "#1e293b" : "#bae6fd"}
            emissive={isNight ? "#0f172a" : "#7dd3fc"}
            emissiveIntensity={isNight ? 0.25 : 0.45}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[0, 0, 0.05]}>
          <boxGeometry args={[0.04, 1.08, 0.02]} />
          <meshStandardMaterial color="#5c2d10" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0, 0.05]}>
          <boxGeometry args={[1.02, 0.04, 0.02]} />
          <meshStandardMaterial color="#5c2d10" roughness={0.6} />
        </mesh>
      </group>

      {/* Classic Indian School Green Blackboard with Wooden Frame & Slate Texture */}
      <group position={[0, 1.85, -1.52]}>
        {/* Wooden Outer Frame */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[3.5, 1.68, 0.08]} />
          <meshStandardMaterial
            color="#a66c3e"
            map={envTex?.bark ?? null}
            roughness={0.68}
          />
        </mesh>
        {/* Matte Green Slate Chalkboard Surface */}
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[3.28, 1.46]} />
          <meshStandardMaterial
            color="#dceee0"
            map={envTex?.chalkboard ?? null}
            roughness={0.92}
          />
        </mesh>
        {/* Chalk Tray */}
        <mesh position={[0, -0.82, 0.12]} castShadow>
          <boxGeometry args={[3.3, 0.06, 0.16]} />
          <meshStandardMaterial color="#783b16" roughness={0.72} />
        </mesh>
        {/* White Chalk Sticks & Duster */}
        <mesh position={[-0.6, -0.77, 0.14]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.015, 0.015, 0.14, 8]} />
          <meshStandardMaterial color="#f8fafc" />
        </mesh>
        <mesh position={[0.4, -0.76, 0.14]}>
          <boxGeometry args={[0.2, 0.06, 0.08]} />
          <meshStandardMaterial color="#a1521e" />
        </mesh>
      </group>

      {/* Teacher's Wooden Classroom Desk on Right */}
      <group position={[1.45, 0, -0.45]}>
        <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.95, 0.08, 0.6]} />
          <meshStandardMaterial
            color="#c8905c"
            map={envTex?.woodPlank ?? null}
            roughness={0.6}
          />
        </mesh>
        <mesh position={[0, 0.39, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.85, 0.72, 0.5]} />
          <meshStandardMaterial
            color="#b47c4a"
            map={envTex?.woodPlank ?? null}
            roughness={0.7}
          />
        </mesh>
        {/* Stack of Textbooks on Desk */}
        <mesh position={[-0.18, 0.86, 0]} castShadow>
          <boxGeometry args={[0.26, 0.07, 0.2]} />
          <meshStandardMaterial color="#b91c1c" roughness={0.65} />
        </mesh>
        <mesh position={[-0.16, 0.92, 0.01]} rotation={[0, 0.15, 0]} castShadow>
          <boxGeometry args={[0.24, 0.06, 0.19]} />
          <meshStandardMaterial color="#1d4ed8" roughness={0.65} />
        </mesh>
      </group>

      {/* Classroom Wall Poster / Chart on Left */}
      <mesh position={[-2.2, 1.95, -1.56]}>
        <boxGeometry args={[0.82, 1.05, 0.03]} />
        <meshStandardMaterial color="#f5e6a8" roughness={0.78} />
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
  const characterLoaded = useGameStore((s) => s.characterLoaded);
  const reducedMotion = useReducedMotion();
  const deviceProfile = useMemo(() => detectDeviceProfile(), []);
  const [qualityTier, setQualityTier] = useState<QualityTier>(deviceProfile.tier);
  const [loadProgress, setLoadProgress] = useState(0);
  const envTex = useMemo<EnvironmentTexturePack | null>(() => {
    if (typeof document === "undefined") return null;
    return createEnvironmentTexturePack(deviceProfile.envTextureSize);
  }, [deviceProfile.envTextureSize]);

  useEffect(() => {
    return () => {
      envTex?.dispose();
    };
  }, [envTex]);

  const isAngry = faceMood === "angry";
  const isNight = sceneEnvFx === "night";
  const isAryabhata = characterId === "aryabhata";
  const isDandaSir = characterId === "danda_sir";
  const isScientist = !isAryabhata && !isDandaSir;

  const isSoftwareGl = deviceProfile.isSoftwareGl;
  const pointerGazeRef = useRef({ x: 0, y: 0 });

  const profile = getCharacterProfile(characterId);
  const modelUrl = profile.enhancedModelUrl ?? profile.originalModelUrl;

  const shadowsEnabled = deviceProfile.shadows && !isSoftwareGl && qualityTier !== "low";
  const activeShadowSize = qualityTier === "high" ? deviceProfile.shadowMapSize : 512;
  const dprValue: number | [number, number] = isSoftwareGl
    ? 1
    : qualityTier === "low"
      ? 1
      : qualityTier === "medium"
        ? [1, 1.15]
        : deviceProfile.dpr;

  const bgColor =
    isNight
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
    isNight
      ? "#1e293b"
      : sceneEnvFx === "snow"
        ? "#e0f2fe"
        : isAngry
          ? "#fecdd3"
          : isDandaSir
            ? "#fef9c3"
            : "#fef3c7";
  const floorColor =
    sceneEnvFx === "snow" ? "#e2e8f0" : isAryabhata ? "#4ade80" : "#92400e";

  return (
    <div
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        pointerGazeRef.current.x = THREE.MathUtils.clamp(nx, -1, 1);
        pointerGazeRef.current.y = THREE.MathUtils.clamp(ny, -1, 1);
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
      <Canvas
        shadows={shadowsEnabled}
        dpr={dprValue}
        gl={async (defaultProps) => {
          const renderer = new THREE.WebGPURenderer({
            canvas: defaultProps.canvas as HTMLCanvasElement,
            antialias: deviceProfile.antialias && !isSoftwareGl,
            powerPreference: deviceProfile.tier === "low" ? "low-power" : "high-performance",
          });
          renderer.toneMapping = THREE.ACESFilmicToneMapping;
          renderer.toneMappingExposure = 0.96;
          renderer.outputColorSpace = THREE.SRGBColorSpace;
          await renderer.init();
          sharedAssetManager.attachRendererForKTX2(renderer);
          return renderer as never;
        }}
        style={{ width: "100%", height: "100%" }}
        camera={{ position: [0, 1.56, 3.28], fov: 40 }}
      >
        <color attach="background" args={[bgColor]} />
        <fog attach="fog" args={[bgColor, 8, 22]} />

        {/* Shared Lightweight PMREM Studio Environment (WebGPU + WebGL 2 compatible) */}
        <StudioEnvironment isNight={isNight} />

        {/* Per-Teacher 3.5:1 Cinematic 3-Point Character Lighting Rig */}
        <hemisphereLight
          args={[
            isNight
              ? "#7da6d8"
              : isAryabhata
                ? "#fff3d6"
                : isDandaSir
                  ? "#fef5d4"
                  : "#dceeff",
            isAryabhata ? "#2d6a34" : "#8a5220",
            isNight ? 0.28 : 0.46,
          ]}
        />
        {/* Sculptural Warm Key Light (~40° front-three-quarter angle for crisp cheek/nose/cloth depth) */}
        <directionalLight
          position={[3.4, 4.8, 3.5]}
          intensity={isNight ? 1.35 : isAryabhata ? 2.3 : 2.15}
          color={isAryabhata ? "#ffedd5" : isDandaSir ? "#fef3c7" : "#fffbeb"}
          castShadow={shadowsEnabled}
          shadow-mapSize={[activeShadowSize, activeShadowSize]}
          shadow-camera-left={-3.2}
          shadow-camera-right={3.2}
          shadow-camera-top={3.5}
          shadow-camera-bottom={-1.0}
          shadow-camera-near={0.5}
          shadow-camera-far={14}
          shadow-bias={-0.0004}
          shadow-normalBias={0.025}
        />
        {/* Restrained Soft Fill Light (keeps shadow side rich & dimensional!) */}
        <pointLight
          position={[-2.6, 2.3, 2.2]}
          intensity={isNight ? 0.22 : 0.38}
          color={isScientist ? "#dbeafe" : "#fde68a"}
          distance={9}
        />
        {/* Crisp Silhouette Rim / Back Light to separate hair & shoulders from background */}
        <directionalLight
          position={[-2.8, 3.0, -3.0]}
          intensity={isNight ? 1.0 : 0.82}
          color={
            isAngry
              ? "#fda4af"
              : isAryabhata
                ? "#fcd34d"
                : isDandaSir
                  ? "#fdba74"
                  : "#93c5fd"
          }
        />
        {isScientist && (
          <pointLight
            position={[1.4, 1.4, 0.6]}
            intensity={1.35}
            color="#4ade80"
            distance={4.5}
          />
        )}
        {isAngry && (
          <pointLight
            position={[0, 2.1, 2.2]}
            intensity={4.0}
            color="#ef4444"
            distance={6}
          />
        )}

        {/* Scientist Lab Walls (strictly scoped to Scientist Uncle, subtle plaster texture) */}
        {isScientist && (
          <>
            <mesh position={[0, 2.2, -1.65]} receiveShadow>
              <planeGeometry args={[20, 10]} />
              <meshStandardMaterial
                color={wallColor}
                map={envTex?.wallPlaster ?? null}
                roughness={0.9}
              />
            </mesh>
            <mesh position={[0, 0.45, -1.62]} receiveShadow>
              <planeGeometry args={[20, 0.9]} />
              <meshStandardMaterial
                color="#c89460"
                map={envTex?.woodPlank ?? null}
                roughness={0.76}
              />
            </mesh>
            <group position={[2.1, 2.15, -1.6]}>
              <mesh>
                <boxGeometry args={[1.15, 1.15, 0.06]} />
                <meshStandardMaterial color="#6e3514" map={envTex?.bark ?? null} roughness={0.62} />
              </mesh>
              <mesh position={[0, 0, 0.035]}>
                <planeGeometry args={[0.98, 0.98]} />
                <meshStandardMaterial
                  color={isNight ? "#1e293b" : "#7dd3fc"}
                  emissive={isNight ? "#0f172a" : "#38bdf8"}
                  emissiveIntensity={isNight ? 0.2 : 0.45}
                />
              </mesh>
            </group>
          </>
        )}

        {/* Textured Ground Floor: Lush Meadow Grass for Aryabhata / Warm Wood Planks for Lab & Classroom */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[26, 22]} />
          <meshStandardMaterial
            color={
              sceneEnvFx === "snow"
                ? floorColor
                : isAryabhata
                  ? "#d8e6d0"
                  : "#e8d8c4"
            }
            map={
              sceneEnvFx === "snow"
                ? null
                : isAryabhata
                  ? (envTex?.grass ?? null)
                  : (envTex?.woodPlank ?? null)
            }
            bumpMap={
              sceneEnvFx === "snow"
                ? null
                : isAryabhata
                  ? (envTex?.grass ?? null)
                  : (envTex?.woodPlank ?? null)
            }
            bumpScale={isAryabhata ? 0.03 : 0.02}
            roughness={isAryabhata ? 0.94 : 0.72}
          />
        </mesh>

        <ModelErrorBoundary fallback={<PlaceholderCharacter />}>
          <Suspense fallback={<PlaceholderCharacter />}>
            {isAryabhata ? (
              <ForestGurukulProps envTex={envTex} />
            ) : isDandaSir ? (
              <SchoolClassroomProps wallColor={wallColor} isNight={isNight} envTex={envTex} />
            ) : (
              <LabRoomProps />
            )}
            <DynamicSceneEffects />
            <SceneProps3D />
            <CharacterGLB
              key={modelUrl}
              characterId={characterId}
              modelUrl={modelUrl}
              pointerGazeRef={pointerGazeRef}
              reducedMotion={reducedMotion}
              liteMaterials={deviceProfile.liteMaterials || qualityTier === "low"}
              preloadOthers={deviceProfile.preloadOthers}
              onLoadProgress={setLoadProgress}
            />
          </Suspense>
        </ModelErrorBoundary>

        <RadialContactShadow />
        <PerformanceGovernor onThrottle={setQualityTier} />
        <CameraRig reducedMotion={reducedMotion} />
      </Canvas>

      {/* Lightweight live model progress overlay (never flashes when pre-parsed in memory!) */}
      {!characterLoaded && !sharedAssetManager.getCached(modelUrl) && (
        <div className="pointer-events-none absolute inset-x-0 bottom-16 z-20 flex justify-center px-4">
          <div className="w-52 rounded-2xl border border-amber-300/40 bg-slate-950/80 px-3.5 py-2 text-center shadow-xl backdrop-blur-md">
            <div className="mb-1.5 h-2 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-300 to-emerald-400 transition-all duration-150"
                style={{ width: `${Math.max(8, loadProgress)}%` }}
              />
            </div>
            <p className="text-[11px] font-bold text-amber-100">
              टीचर आ रहे हैं... {Math.max(8, loadProgress)}%
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

