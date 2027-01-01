"use client";

import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { audioEngine } from "@/lib/audioEngine";
import {
  BOARD_STICK_Z,
  computeTallyBoardLayout,
  getActiveStickWorldPos,
  ROW_B_Y,
} from "@/lib/countingBoardLayout";
import { clampExpressionMorph, clampVisemeMorph, getSafeFaceTint } from "@/lib/morphGuard";
import { behaviorController } from "@/lib/behaviorController";
import { useGameStore } from "@/store/gameStore";
import {
  detectDeviceProfile,
  getCharacterProfile,
  sharedAssetManager,
  type CharacterId,
} from "@/character";
import { SceneProps3D } from "./SceneProps3D";
import { BoardView } from "./BoardView";
import { buildBoardForQuestion } from "@/lib/boardContent";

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
    danda_sir: { bg: "from-violet-900 via-amber-900 to-slate-900", label: "जादू सर", emoji: "🪄", accent: "border-violet-300/40" },
    meethi_madam: { bg: "from-pink-900 via-fuchsia-900 to-slate-900", label: "मीठी मैडम", emoji: "👩‍🏫", accent: "border-pink-300/40" },
    gappu_robot: { bg: "from-sky-900 via-blue-900 to-slate-900", label: "गप्पू रोबोट", emoji: "🤖", accent: "border-sky-300/40" },
    guddi: { bg: "from-sky-700 via-emerald-800 to-green-950", label: "गुड्डी हाथी", emoji: "🐘", accent: "border-amber-300/50" },
    sheru: { bg: "from-amber-700 via-orange-800 to-slate-950", label: "शेरू सर", emoji: "🦁", accent: "border-amber-300/60" },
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
  usesVertexColorSkin: boolean;
} {
  const morphMeshes: (THREE.SkinnedMesh | THREE.Mesh)[] = [];
  const skinMats: THREE.MeshStandardMaterial[] = [];
  let usesVertexColorSkin = false;

  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = shadowsEnabled;
    // Disable self-shadowing on character meshes to eliminate moire / horizontal shadow-acne stripes!
    mesh.receiveShadow = false;

    if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
      // Zero all morph targets synchronously BEFORE first paint so frame-0 NEVER spikes or closes eyes!
      for (let i = 0; i < mesh.morphTargetInfluences.length; i++) {
        mesh.morphTargetInfluences[i] = 0;
      }
      morphMeshes.push(mesh);
    }

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!(m instanceof THREE.MeshStandardMaterial)) continue;
      const n = (m.name || "").toLowerCase();
      if (n.includes("clay_skin")) {
        // Vertex-color clay skin: keep base tint pure white so vertex colours render accurately!
        m.roughness = 0.56;
        m.metalness = 0.0;
        m.color.setRGB(1, 1, 1);
        m.vertexColors = true;
        skinMats.push(m);
        usesVertexColorSkin = true;
      } else if (n === "clay") {
        m.color.setRGB(1, 1, 1);
        m.vertexColors = true;
      } else if (n.includes("skin")) {
        m.roughness = 0.52;
        m.metalness = 0.02;
        skinMats.push(m);
      } else if (n.includes("eye") || n.includes("iris") || n.includes("pupil")) {
        m.roughness = 0.14;
        m.metalness = 0.04;
      } else if (n.includes("glass") || n.includes("gold") || n.includes("button")) {
        m.roughness = 0.22;
        m.metalness = 0.84;
      } else if (n.includes("lip") || n.includes("tongue") || n.includes("teeth")) {
        m.roughness = 0.24;
      } else if (n.includes("hair")) {
        m.roughness = 0.65;
      }
    }
  });

  return { morphMeshes, skinMats, usesVertexColorSkin };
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
  const actionWeightsRef = useRef<Record<string, number>>({});
  const activeClipNameRef = useRef<string>("idle");
  const morphMeshesRef = useRef<(THREE.SkinnedMesh | THREE.Mesh)[]>([]);
  const skinMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const usesVcSkinRef = useRef(false);
  const armLBoneRef = useRef<THREE.Object3D | null>(null);
  const headBoneRef = useRef<THREE.Object3D | null>(null);
  const savedArmQuatRef = useRef(new THREE.Quaternion());
  const savedHeadQuatRef = useRef(new THREE.Quaternion());
  const hasSavedPoseRef = useRef(false);
  const pointerGroupRef = useRef<THREE.Group | null>(null);
  const pointerShaftRef = useRef<THREE.Mesh | null>(null);
  const pointerTipRef = useRef<THREE.Object3D | null>(null);
  const ptrShaftLenRef = useRef(0.5);
  const lastGlanceStepRef = useRef<number | null>(null);
  const glanceAtChildRef = useRef(true);
  const ikArmQuatRef = useRef(new THREE.Quaternion());
  const ikBlendRef = useRef(0);
  const ikHeadYawRef = useRef(0);
  const ikHeadPitchRef = useRef(0);
  const tmpVecA = useMemo(() => new THREE.Vector3(), []);
  const tmpVecB = useMemo(() => new THREE.Vector3(), []);
  const tmpVecC = useMemo(() => new THREE.Vector3(), []);
  const tmpQuatA = useMemo(() => new THREE.Quaternion(), []);
  const tmpQuatB = useMemo(() => new THREE.Quaternion(), []);
  const upAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  const clip = useGameStore((s) => s.clip);
  const faceMood = useGameStore((s) => s.faceMood);
  const rareEvent = useGameStore((s) => s.rareEvent);
  const charFx = useGameStore((s) => s.charFx);
  const tally = useGameStore((s) => s.tally);
  const started = useGameStore((s) => s.started);
  const activePrank = useGameStore((s) => s.activePrank);
  const triggerTouchReaction = useGameStore((s) => s.triggerTouchReaction);
  const touchBounceAt = useGameStore((s) => s.touchBounceAt);
  const setCharacterLoaded = useGameStore((s) => s.setCharacterLoaded);

  const profile = useMemo(() => getCharacterProfile(characterId), [characterId]);
  const whiteColor = useMemo(() => new THREE.Color("#ffffff"), []);
  const wrongTintColor = useMemo(() => {
    const safe = getSafeFaceTint(characterId, "wrong");
    return new THREE.Color("#ffffff").lerp(new THREE.Color(safe.colorHex), safe.intensity);
  }, [characterId]);
  const baseSkinColor = useMemo(
    () => new THREE.Color().setRGB(...profile.baseSkinRgb, THREE.SRGBColorSpace),
    [profile]
  );
  const safeLegacyWrongColor = useMemo(() => {
    const safe = getSafeFaceTint(characterId, "wrong");
    return baseSkinColor.clone().lerp(new THREE.Color(safe.colorHex), safe.intensity);
  }, [characterId, baseSkinColor]);

  const blinkClockRef = useRef({ t: 0, next: 1.5 });
  const gazeTimerRef = useRef(1.2);
  const gazeTargetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const sheruShadesGroupRef = useRef<THREE.Group | null>(null);
  const sheruShadesBaseYRef = useRef(0);
  const sheruShadesBaseZRef = useRef(0);
  const sheruShadesOffsetRef = useRef(0);

  // Priority active-first Meshopt GLB load (zero Draco/KTX2 CDN stalls!)
  useEffect(() => {
    let active = true;
    const syncHit = sharedAssetManager.getCached(modelUrl);
    if (syncHit) {
      setLoadedAsset({
        scene: syncHit.gltf.scene as unknown as THREE.Object3D,
        animations: syncHit.gltf.animations as unknown as THREE.AnimationClip[],
      });
      onLoadProgress(100);
      const settleTid = window.setTimeout(() => {
        if (active) setCharacterLoaded(true);
      }, 380);
      return () => {
        active = false;
        window.clearTimeout(settleTid);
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
        onLoadProgress(100);
        window.setTimeout(() => {
          if (active) setCharacterLoaded(true);
        }, 380);

        // Skip preloading all other 3D rigs on low-RAM ₹10K Android phones to prevent GPU OOM
        if (preloadOthers && detectDeviceProfile().tier !== "low") {
          const others = [
            getCharacterProfile("scientist").originalModelUrl,
            getCharacterProfile("aryabhata").originalModelUrl,
            getCharacterProfile("danda_sir").originalModelUrl,
            getCharacterProfile("meethi_madam").originalModelUrl,
            getCharacterProfile("gappu_robot").originalModelUrl,
            getCharacterProfile("guddi").originalModelUrl,
            getCharacterProfile("sheru").originalModelUrl,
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
    const { morphMeshes, skinMats, usesVertexColorSkin } = polishCharacterMaterials(scene, shadowsEnabled);
    morphMeshesRef.current = morphMeshes;
    skinMatsRef.current = skinMats;
    usesVcSkinRef.current = usesVertexColorSkin;

    // Locate Arm_L & Head bones and mount a 3D wooden classroom pointer on Meethi Madam's hand!
    const armL = scene.getObjectByName("Arm_L") ?? null;
    const headB = scene.getObjectByName("Head") ?? null;
    armLBoneRef.current = armL;
    headBoneRef.current = headB;
    ikBlendRef.current = 0;

    let mountedPointer: THREE.Group | null = null;
    if (armL) {
      const existing = armL.getObjectByName("TeacherCountingPointer");
      if (existing) armL.remove(existing);
      const ptrGroup = new THREE.Group();
      ptrGroup.name = "TeacherCountingPointer";
      ptrGroup.position.set(0, 0.54, 0);
      ptrGroup.visible = false;

      const shaftColor =
        characterId === "scientist"
          ? "#cbd5e1"
          : characterId === "danda_sir"
            ? "#6d28d9"
            : "#b45309";
      const shaftGeo = new THREE.CylinderGeometry(0.011, 0.016, 1.0, 10);
      shaftGeo.translate(0, 0.5, 0);
      const shaftMat = new THREE.MeshStandardMaterial({
        color: shaftColor,
        roughness: characterId === "scientist" ? 0.25 : 0.45,
        metalness: characterId === "scientist" ? 0.65 : 0.1,
      });
      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      ptrGroup.add(shaft);

      // Unique per-teacher pointer tip per Character Bible!
      const tipGroup = new THREE.Group();
      tipGroup.position.set(0, 0.55, 0);
      if (characterId === "meethi_madam") {
        // फूल वाली डंडी (5-petal pink blossom + golden center)
        tipGroup.add(
          new THREE.Mesh(
            new THREE.SphereGeometry(0.026, 12, 10),
            new THREE.MeshStandardMaterial({ color: "#fde047", emissive: "#f59e0b", emissiveIntensity: 1.35, roughness: 0.25 })
          )
        );
        const petalGeo = new THREE.SphereGeometry(0.024, 10, 8);
        const petalMat = new THREE.MeshStandardMaterial({ color: "#f472b6", emissive: "#ec4899", emissiveIntensity: 0.55, roughness: 0.35 });
        for (let p = 0; p < 5; p++) {
          const ang = (p * Math.PI * 2) / 5;
          const petal = new THREE.Mesh(petalGeo, petalMat);
          petal.position.set(Math.cos(ang) * 0.036, 0, Math.sin(ang) * 0.036);
          petal.scale.set(1.15, 0.55, 0.85);
          tipGroup.add(petal);
        }
      } else if (characterId === "scientist") {
        // रोशनी वाला antenna (glowing cyan sphere tip)
        tipGroup.add(
          new THREE.Mesh(
            new THREE.SphereGeometry(0.044, 14, 12),
            new THREE.MeshStandardMaterial({ color: "#38bdf8", emissive: "#0ea5e9", emissiveIntensity: 1.7, roughness: 0.15 })
          )
        );
      } else if (characterId === "aryabhata") {
        // लकड़ी की कलम (carved golden-wood nib)
        tipGroup.add(
          new THREE.Mesh(
            new THREE.ConeGeometry(0.026, 0.09, 10),
            new THREE.MeshStandardMaterial({ color: "#fbbf24", emissive: "#d97706", emissiveIntensity: 0.5, roughness: 0.4 })
          )
        );
      } else {
        // जादू सर: तारे वाली जादुई छड़ी (glowing golden star wand!)
        tipGroup.add(
          new THREE.Mesh(
            new THREE.OctahedronGeometry(0.056, 0),
            new THREE.MeshStandardMaterial({ color: "#fde047", emissive: "#f59e0b", emissiveIntensity: 1.8, roughness: 0.18 })
          )
        );
      }
      ptrGroup.add(tipGroup);

      armL.add(ptrGroup);
      mountedPointer = ptrGroup;
      pointerGroupRef.current = ptrGroup;
      pointerShaftRef.current = shaft;
      pointerTipRef.current = tipGroup;
    } else {
      pointerGroupRef.current = null;
      pointerShaftRef.current = null;
      pointerTipRef.current = null;
    }

    const ONE_SHOT_CLIPS = new Set(["happy_jump", "celebrate", "angry", "facepalm", "sneeze", "laugh", "wave"]);
    const mixer = new THREE.AnimationMixer(scene);
    const acts: Record<string, THREE.AnimationAction> = {};
    const weights: Record<string, number> = {};
    for (const anim of animations) {
      const act = mixer.clipAction(anim);
      if (ONE_SHOT_CLIPS.has(anim.name)) {
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = true;
      } else {
        act.setLoop(THREE.LoopRepeat, Infinity);
      }
      acts[anim.name] = act;
      weights[anim.name] = 0;
    }
    mixerRef.current = mixer;
    actionsRef.current = acts;
    actionWeightsRef.current = weights;

    // Start straight on idle/clip at weight 1 so there is zero blend from the bind pose
    const initialName = acts[clip] ? clip : acts["idle"] ? "idle" : animations[0]?.name ?? "idle";
    activeClipNameRef.current = initialName;
    if (acts[initialName]) {
      weights[initialName] = 1;
      acts[initialName].reset().setEffectiveWeight(1).play();
    }
    if (armL && headB) {
      mixer.update(0);
      savedArmQuatRef.current.copy(armL.quaternion);
      savedHeadQuatRef.current.copy(headB.quaternion);
      hasSavedPoseRef.current = true;
    } else {
      hasSavedPoseRef.current = false;
    }

    // Attach Sheru Sir's sunglasses as rigid meshes on the Head bone so they actually slide down during thinking!
    // Keep original SkinnedMeshes intact (hidden) so sharedAssetManager's cached GLTF stays reusable across switches.
    let shadesGroup: THREE.Group | null = null;
    const hiddenSkinnedShades: THREE.Object3D[] = [];
    if (characterId === "sheru" && headB) {
      scene.updateMatrixWorld(true);
      const parts: THREE.Object3D[] = [];
      scene.traverse((o) => {
        if (o.name.startsWith("shades_")) parts.push(o);
      });
      if (parts.length > 0) {
        shadesGroup = new THREE.Group();
        shadesGroup.name = "SheruShadesRigid";
        scene.add(shadesGroup);
        for (const p of parts) {
          if ((p as THREE.Mesh).isMesh) {
            const src = p as THREE.Mesh;
            const rigid = new THREE.Mesh(src.geometry, src.material);
            rigid.applyMatrix4(src.matrixWorld);
            rigid.castShadow = shadowsEnabled;
            rigid.receiveShadow = false;
            shadesGroup.attach(rigid);
            if ((src as THREE.SkinnedMesh).isSkinnedMesh) {
              hiddenSkinnedShades.push(src);
              src.visible = false;
            }
          }
        }
        headB.attach(shadesGroup);
        sheruShadesGroupRef.current = shadesGroup;
        sheruShadesBaseYRef.current = shadesGroup.position.y;
        sheruShadesBaseZRef.current = shadesGroup.position.z;
      } else {
        sheruShadesGroupRef.current = null;
      }
    } else {
      sheruShadesGroupRef.current = null;
    }
    sheruShadesOffsetRef.current = 0;

    // Lightweight QA inspection hook on localhost only (lets Playwright verify real 3D room, bones & shades motion!)
    const isLocalQaHost =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
    if (isLocalQaHost) {
      const qaRoom = characterId === "aryabhata" || characterId === "sheru" ? "jungle" : "indoor";
      (window as unknown as Record<string, unknown>).__qa = {
        characterId,
        room: qaRoom,
        hasShadesRigid: Boolean(shadesGroup),
        getShadesOffset: () => Number(sheruShadesOffsetRef.current.toFixed(4)),
        point: (name: string) => {
          const obj = scene.getObjectByName(name);
          if (!obj) return null;
          scene.updateMatrixWorld(true);
          const v = new THREE.Vector3();
          if ((obj as THREE.SkinnedMesh).isSkinnedMesh && typeof (obj as THREE.SkinnedMesh).getVertexPosition === "function") {
            (obj as THREE.SkinnedMesh).getVertexPosition(0, v);
            v.applyMatrix4(obj.matrixWorld);
          } else {
            obj.getWorldPosition(v);
          }
          return [Number(v.x.toFixed(4)), Number(v.y.toFixed(4)), Number(v.z.toFixed(4))];
        },
        setMood: (mood: "neutral" | "happy" | "thinking" | "angry" | "surprised") => {
          useGameStore.setState({ faceMood: mood });
        },
        behavior: {
          get state() {
            return behaviorController.state;
          },
          get teacher() {
            return behaviorController.teacher;
          },
          get log() {
            return behaviorController.log;
          },
          getActiveGaze: () => behaviorController.getActivePointerGaze(),
          setTimings: (o: { pose?: number; hint?: number; together?: number } | null) =>
            behaviorController.setTimings(o),
        },
      };
    }

    return () => {
      if (shadesGroup && headB) {
        headB.remove(shadesGroup);
      }
      for (const s of hiddenSkinnedShades) {
        s.visible = true;
      }
      sheruShadesGroupRef.current = null;
      if (mountedPointer && armL) {
        armL.remove(mountedPointer);
      }
      pointerGroupRef.current = null;
      pointerShaftRef.current = null;
      pointerTipRef.current = null;
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      mixerRef.current = null;
      actionsRef.current = {};
      actionWeightsRef.current = {};
      hasSavedPoseRef.current = false;
      // On low-tier phones, dispose GPU buffers on switch to keep memory flat across teacher switches
      if (detectDeviceProfile().tier === "low") {
        scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.geometry?.dispose?.();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if (!m) continue;
            const anyM = m as unknown as Record<string, { dispose?: () => void }>;
            for (const tk of ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap"]) {
              anyM[tk]?.dispose?.();
            }
            m.dispose?.();
          }
        });
      }
    };
  }, [loadedAsset, shadowsEnabled, characterId]);

  // Track desired active clip; frame loop owns smooth normalized weights (zero warp / zero pop!)
  useEffect(() => {
    const acts = actionsRef.current;
    const nextName = acts[clip] ? clip : acts["idle"] ? "idle" : activeClipNameRef.current;
    activeClipNameRef.current = nextName;
  }, [clip]);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.getElapsedTime();

    const armL = armLBoneRef.current;
    const headB = headBoneRef.current;

    // Restore clean animated bone poses BEFORE mixer update so IK/head offsets never accumulate
    if (hasSavedPoseRef.current) {
      if (armL) armL.quaternion.copy(savedArmQuatRef.current);
      if (headB) headB.quaternion.copy(savedHeadQuatRef.current);
    }

    const mixer = mixerRef.current;
    if (mixer) {
      const FADE_SEC: Record<string, number> = {
        idle: 0.35,
        talking: 0.25,
        counting: 0.25,
        happy_jump: 0.2,
        celebrate: 0.2,
        angry: 0.3,
        facepalm: 0.25,
        wave: 0.25,
        sneeze: 0.2,
        laugh: 0.25,
      };
      const acts = actionsRef.current;
      const weights = actionWeightsRef.current;
      const targetName = activeClipNameRef.current;
      const fade = FADE_SEC[targetName] ?? 0.28;
      let sum = 0;
      for (const name of Object.keys(acts)) {
        const action = acts[name];
        const goal = name === targetName ? 1 : 0;
        const w = weights[name] ?? 0;
        if (goal === 1 && w === 0) {
          action.reset().play();
        }
        const next = w + THREE.MathUtils.clamp(goal - w, -delta / fade, delta / fade);
        weights[name] = next < 0.0005 ? 0 : next > 0.9995 ? 1 : next;
        sum += weights[name];
      }
      if (sum > 0) {
        for (const name of Object.keys(acts)) {
          const action = acts[name];
          const w = weights[name] ?? 0;
          if (w > 0) {
            action.enabled = true;
            action.setEffectiveTimeScale(1);
            action.setEffectiveWeight(w / sum);
          } else {
            action.setEffectiveWeight(0);
            action.stop();
          }
        }
      }
      mixer.update(delta);
    }

    // Save clean mixer result right after mixer.update (before additive IK / head aim)
    if (armL && headB) {
      savedArmQuatRef.current.copy(armL.quaternion);
      savedHeadQuatRef.current.copy(headB.quaternion);
      hasSavedPoseRef.current = true;
    }

    const isMeethi = characterId === "meethi_madam";
    const isMeethiCounting = tally.visible;
    const showBoard = started || isMeethiCounting;
    const activeStickPos = isMeethiCounting ? getActiveStickWorldPos(tally) : null;

    if (groupRef.current) {
      const countProgress =
        clip === "counting"
          ? Math.min(1, (tally.drawnA + tally.drawnB) / Math.max(1, tally.a + tally.b))
          : 0;

      // Whenever board text OR 3D counting sticks show, stand on the LEFT so board stays 100% uncovered!
      const isNarrowPortrait = state.size.width / Math.max(1, state.size.height) < 0.75;
      const rawTargetZ = isMeethiCounting
        ? -0.60
        : showBoard
          ? -0.35
          : clip === "angry"
            ? 0.18
            : clip === "counting"
              ? -0.08
              : 0.0;
      const targetZ = showBoard
        ? rawTargetZ
        : THREE.MathUtils.clamp(rawTargetZ, -0.14, 0.22);
      const rawTargetX = showBoard
        ? (isNarrowPortrait ? -0.72 : -0.96)
        : charFx === "fall"
          ? -0.10
          : clip === "counting"
            ? -0.26 + countProgress * 0.26
            : charFx === "steam"
              ? Math.sin(t * 36) * 0.03
              : 0;
      const targetX = showBoard
        ? rawTargetX
        : THREE.MathUtils.clamp(rawTargetX, -0.32, 0.32);
      const targetY =
        charFx === "fall"
          ? -0.14 + Math.abs(Math.sin(t * 7)) * 0.05
          : charFx === "hop"
            ? Math.abs(Math.sin(t * 10)) * 0.22
            : Math.sin(t * 1.9) * 0.012; // subtle organic breathing float
      const bCfg = behaviorController.getConfig(characterId);
      const activeGaze = behaviorController.getActivePointerGaze();
      const targetRotY = isMeethiCounting
        ? activeStickPos
          ? 0.22
          : 0.06
        : THREE.MathUtils.clamp(
            charFx === "dizzy"
              ? Math.sin(t * 3.8) * 0.22
              : clip === "counting"
                ? 0.16 - countProgress * 0.32
                : gazeTargetRef.current.x * 0.035 +
                  (activeGaze ? activeGaze.x * bCfg.maxYawRad * 0.55 : pointerGazeRef.current.x * 0.025) +
                  Math.sin(t * 0.7) * 0.012,
            -bCfg.maxYawRad,
            bCfg.maxYawRad
          );
      // Note: screen +Y is DOWN, and in Three.js +rotation.x pitches a +Z-facing character DOWN toward the finger!
      const targetRotX = THREE.MathUtils.clamp(
        charFx === "dizzy"
          ? Math.cos(t * 5.2) * 0.06
          : (activeGaze ? activeGaze.y * bCfg.maxPitchRad * 0.45 : -gazeTargetRef.current.y * 0.018) + Math.sin(t * 1.1) * 0.010,
        -bCfg.maxPitchRad,
        bCfg.maxPitchRad
      );
      // Keep Meethi Madam's body upright on wrong answers — only a gentle head tilt!
      const targetRotZ = isMeethi
        ? 0
        : THREE.MathUtils.clamp(
            charFx === "fall"
              ? -0.09 + Math.sin(t * 6) * 0.025
              : charFx === "dizzy"
                ? Math.sin(t * 5.0) * 0.08
                : rareEvent === "chair_tip"
                  ? Math.sin(t * 9) * 0.08
                  : 0,
            -0.10,
            0.10
          );

      groupRef.current.position.z = showBoard
        ? THREE.MathUtils.damp(groupRef.current.position.z, targetZ, 8, delta)
        : THREE.MathUtils.clamp(
            THREE.MathUtils.damp(groupRef.current.position.z, targetZ, 7, delta),
            -0.18,
            0.24
          );
      groupRef.current.position.x = showBoard
        ? THREE.MathUtils.damp(groupRef.current.position.x, targetX, 8, delta)
        : THREE.MathUtils.clamp(
            THREE.MathUtils.damp(groupRef.current.position.x, targetX, 7, delta),
            -0.34,
            0.34
          );
      groupRef.current.position.y = THREE.MathUtils.damp(groupRef.current.position.y, targetY, 8, delta);
      groupRef.current.rotation.y = THREE.MathUtils.damp(groupRef.current.rotation.y, targetRotY, 8, delta);
      groupRef.current.rotation.x = THREE.MathUtils.damp(groupRef.current.rotation.x, targetRotX, 8, delta);
      groupRef.current.rotation.z = THREE.MathUtils.damp(groupRef.current.rotation.z, targetRotZ, 9, delta);
      groupRef.current.updateMatrixWorld(true);
    }

    // Real Arm_L Bone IK Aim + Dynamic Pointer Tip Touching Active 3D Tally Stick!
    const ptrGroup = pointerGroupRef.current;
    const ptrShaft = pointerShaftRef.current;
    const ptrTip = pointerTipRef.current;
    if (armL && ptrGroup && ptrShaft && ptrTip) {
      const wantPoint = Boolean(activeStickPos);
      ikBlendRef.current = THREE.MathUtils.damp(ikBlendRef.current, wantPoint ? 1 : 0, wantPoint ? 10 : 8, delta);
      ptrGroup.visible = ikBlendRef.current > 0.04;

      if (activeStickPos && armL.parent) {
        armL.parent.updateMatrixWorld(true);
        armL.getWorldPosition(tmpVecA); // shoulder world pos
        tmpVecB.set(activeStickPos[0], activeStickPos[1], activeStickPos[2]); // stick world pos
        tmpVecC.copy(tmpVecB).sub(tmpVecA);
        const dist = tmpVecC.length();
        if (dist > 0.05) {
          tmpVecC.divideScalar(dist); // desired world direction
          armL.parent.getWorldQuaternion(tmpQuatA);
          tmpQuatA.invert();
          tmpVecC.applyQuaternion(tmpQuatA).normalize(); // direction in Arm_L parent local space
          tmpQuatB.setFromUnitVectors(upAxis, tmpVecC);
          if (ikBlendRef.current < 0.08) {
            ikArmQuatRef.current.copy(armL.quaternion);
          }
          ikArmQuatRef.current.slerp(tmpQuatB, 1 - Math.exp(-12 * delta));
        }
        // Damp pointer shaft length smoothly so stick never snaps between numbers
        const targetShaftLen = THREE.MathUtils.clamp(dist - 0.54, 0.22, 1.65);
        ptrShaftLenRef.current = THREE.MathUtils.damp(ptrShaftLenRef.current, targetShaftLen, 10, delta);
        ptrShaft.scale.set(1, ptrShaftLenRef.current, 1);
        ptrTip.position.set(0, ptrShaftLenRef.current, 0);
        ptrTip.rotation.y = t * 4.5;
      }

      if (ikBlendRef.current > 0.005) {
        armL.quaternion.slerp(ikArmQuatRef.current, ikBlendRef.current);
      }
    }

    // Subtle Head Aim toward active stick while counting — glance changes ONLY on a new counting step!
    if (headB) {
      if (lastGlanceStepRef.current !== tally.activeStickIndex) {
        lastGlanceStepRef.current = tally.activeStickIndex;
        glanceAtChildRef.current =
          !activeStickPos || (tally.activeStickIndex != null && tally.activeStickIndex % 3 === 0);
      }
      const glanceAtChild = glanceAtChildRef.current;
      const bCfgHead = behaviorController.getConfig(characterId);
      const activeGazeHead = behaviorController.getActivePointerGaze();
      const desiredYaw =
        activeStickPos && !glanceAtChild
          ? THREE.MathUtils.clamp((activeStickPos[0] + 0.84) * 0.26, 0.08, 0.42)
          : activeGazeHead
            ? THREE.MathUtils.clamp(activeGazeHead.x * bCfgHead.maxYawRad, -bCfgHead.maxYawRad, bCfgHead.maxYawRad)
            : 0;
      const desiredPitch =
        activeStickPos && !glanceAtChild
          ? THREE.MathUtils.clamp((activeStickPos[1] - 1.65) * 0.22, -0.14, 0.16)
          : activeGazeHead
            ? THREE.MathUtils.clamp(-activeGazeHead.y * bCfgHead.maxPitchRad, -bCfgHead.maxPitchRad, bCfgHead.maxPitchRad)
            : 0;
      ikHeadYawRef.current = THREE.MathUtils.damp(ikHeadYawRef.current, desiredYaw, bCfgHead.gazeSpeed, delta);
      ikHeadPitchRef.current = THREE.MathUtils.damp(ikHeadPitchRef.current, desiredPitch, bCfgHead.gazeSpeed, delta);
      if (Math.abs(ikHeadYawRef.current) > 0.002 || Math.abs(ikHeadPitchRef.current) > 0.002) {
        headB.rotation.y += ikHeadYawRef.current;
        headB.rotation.x -= ikHeadPitchRef.current;
      }
    }

    // Sheru Sir signature 3D hook: sunglasses slide down onto eyes while thinking, pop playfully up on celebration!
    if (characterId === "sheru" && sheruShadesGroupRef.current) {
      const preferReduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      const targetShadeOffset = preferReduced
        ? 0
        : faceMood === "thinking"
          ? 1
          : faceMood === "happy" || faceMood === "surprised"
            ? -0.35
            : 0;
      sheruShadesOffsetRef.current = THREE.MathUtils.damp(
        sheruShadesOffsetRef.current,
        targetShadeOffset,
        10,
        delta
      );
      const t = sheruShadesOffsetRef.current;
      sheruShadesGroupRef.current.position.y = sheruShadesBaseYRef.current - t * 0.20;
      sheruShadesGroupRef.current.position.z = sheruShadesBaseZRef.current + Math.max(0, t) * 0.04;
    }

    // Safe gentle blush tint on wrong answers only (never bright tomato-red!)
    const isWrongTint = faceMood === "angry" && useGameStore.getState().hadWrongOnCurrent;
    const targetNormal = usesVcSkinRef.current ? whiteColor : baseSkinColor;
    const targetWrong = usesVcSkinRef.current ? wrongTintColor : safeLegacyWrongColor;
    for (const sm of skinMatsRef.current) {
      sm.color.lerp(isWrongTint ? targetWrong : targetNormal, Math.min(delta * 6, 1));
    }

    // Morph Targets: Exponential-damped Rhubarb A-H/X Lip-Sync + Clamped Moods + 3D Eyelid Blinking
    const morphMeshes = morphMeshesRef.current;
    if (morphMeshes.length > 0) {
      const dampKey = (names: string[], rawTarget: number, lambda = 16) => {
        for (const mesh of morphMeshes) {
          const dict = mesh.morphTargetDictionary;
          const inf = mesh.morphTargetInfluences;
          if (!dict || !inf) continue;
          for (const name of names) {
            const idx = dict[name];
            if (idx !== undefined) {
              const targetVal = clampExpressionMorph(name, rawTarget);
              const next = THREE.MathUtils.damp(inf[idx], targetVal, lambda, delta);
              inf[idx] = next < 0.005 ? 0 : next;
            }
          }
        }
      };

      // Single mouth writer: smoothly damp every Rhubarb key; X is the only rest pose (no hard snaps!)
      const lip = audioEngine.getLipSyncFrame();
      const shape = lip.isSpeaking && lip.cue !== "X" ? lip.cue : "X";
      const RHUBARB_KEYS = ["A", "B", "C", "D", "E", "F", "G", "H", "X"] as const;
      for (const mesh of morphMeshes) {
        const dict = mesh.morphTargetDictionary;
        const inf = mesh.morphTargetInfluences;
        if (!dict || !inf) continue;
        for (const key of RHUBARB_KEYS) {
          const idx = dict[key];
          if (idx === undefined) continue;
          const target =
            key === shape
              ? key === "X"
                ? 1
                : clampVisemeMorph(lip.weight)
              : 0;
          const next = THREE.MathUtils.damp(inf[idx], target, target > 0 ? 28 : 18, delta);
          inf[idx] = next < 0.005 ? 0 : next;
        }
      }

      // Smooth Talking-Tom cartoon blink (0.10s close, 0.035s hold, 0.165s soft open + 15% double-blink)
      const bc = blinkClockRef.current;
      bc.t += delta;
      const sinceBlink = bc.t - bc.next;
      const BLINK_CLOSE = 0.1;
      const BLINK_HOLD = 0.035;
      const BLINK_OPEN = 0.165;
      const BLINK_TOTAL = BLINK_CLOSE + BLINK_HOLD + BLINK_OPEN;
      const easeSmooth = (x: number) => x * x * (3 - 2 * x);
      const blinkWeight =
        sinceBlink < 0 || sinceBlink > BLINK_TOTAL
          ? 0
          : sinceBlink < BLINK_CLOSE
            ? easeSmooth(sinceBlink / BLINK_CLOSE)
            : sinceBlink < BLINK_CLOSE + BLINK_HOLD
              ? 1
              : 1 - easeSmooth((sinceBlink - BLINK_CLOSE - BLINK_HOLD) / BLINK_OPEN);
      if (sinceBlink > BLINK_TOTAL) {
        bc.next = bc.t + (Math.random() < 0.15 ? 0.08 : 2.5 + Math.random() * 3.0);
      }
      const isBlinking = blinkWeight > 0.35;
      for (const m of morphMeshesRef.current) {
        const idx = m.morphTargetDictionary?.["blink"] ?? m.morphTargetDictionary?.["Blink"];
        if (idx !== undefined && m.morphTargetInfluences) {
          m.morphTargetInfluences[idx] = blinkWeight * 0.92;
        }
      }

      // Eye Contact First: keep teacher looking warmly AT THE CHILD ~88% of the time!
      // Only take brief, subtle glances sideways/up (~12%), then return straight to eye contact.
      gazeTimerRef.current -= delta;
      if (gazeTimerRef.current <= 0) {
        const r = Math.random();
        if (r < 0.88) {
          gazeTargetRef.current = { x: 0, y: 0 };
          gazeTimerRef.current = 2.8 + Math.random() * 2.2;
        } else if (r < 0.93) {
          gazeTargetRef.current = { x: -0.45, y: 0 };
          gazeTimerRef.current = 0.6 + Math.random() * 0.4;
        } else if (r < 0.98) {
          gazeTargetRef.current = { x: 0.45, y: 0 };
          gazeTimerRef.current = 0.6 + Math.random() * 0.4;
        } else {
          gazeTargetRef.current = { x: 0, y: 0.40 };
          gazeTimerRef.current = 0.6 + Math.random() * 0.4;
        }
      }
      const gx = isMeethiCounting
        ? activeStickPos && !(tally.activeStickIndex != null && tally.activeStickIndex % 3 === 0)
          ? 0.40
          : 0
        : faceMood === "thinking"
          ? 0.28
          : gazeTargetRef.current.x * 0.45;
      const gy = isMeethiCounting
        ? activeStickPos && activeStickPos[1] > 1.8
          ? 0.28
          : 0
        : faceMood === "thinking"
          ? 0.28
          : gazeTargetRef.current.y * 0.40;
      dampKey(["look_left"], gx < -0.1 ? Math.abs(gx) : 0, 14);
      dampKey(["look_right"], gx > 0.1 ? gx : 0, 14);
      dampKey(["look_up"], gy > 0.1 ? gy : 0, 14);

      // Vivid facial moods (strictly capped so clay mouth/jaw vertices NEVER spike or clip!)
      dampKey(["angry"], faceMood === "angry" ? (isBlinking ? 0.25 : 0.45) : 0, 11);
      dampKey(["happy"], faceMood === "happy" ? (characterId === "scientist" ? 0.2 : 0.45) : 0, 11);
      dampKey(["surprised"], faceMood === "surprised" ? 0.35 : 0, 11);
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
      {/* 3-Streak Prank Reward: 3D Colorful Joker / Party Hat on any teacher's head! */}
      {activePrank === "joker_hat" && (
        <group position={[0, 2.08, 0.02]} rotation={[0.08, 0, 0.14]}>
          <mesh position={[0, 0.24, 0]}>
            <coneGeometry args={[0.26, 0.52, 16]} />
            <meshStandardMaterial color="#a855f7" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.26, 0.045, 10, 24]} />
            <meshStandardMaterial color="#fde047" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.52, 0]}>
            <sphereGeometry args={[0.075, 12, 12]} />
            <meshStandardMaterial color="#f43f5e" emissive="#fb7185" emissiveIntensity={0.6} />
          </mesh>
        </group>
      )}
      {/* 3-Streak Prank Reward: Floating Balloon above teacher! */}
      {activePrank === "balloon" && (
        <group position={[0.45, 2.25, 0.18]}>
          <mesh>
            <sphereGeometry args={[0.22, 16, 16]} />
            <meshStandardMaterial color="#ec4899" emissive="#f472b6" emissiveIntensity={0.45} roughness={0.2} />
          </mesh>
          <mesh position={[0, -0.32, 0]}>
            <cylinderGeometry args={[0.008, 0.008, 0.35, 6]} />
            <meshStandardMaterial color="#fef08a" />
          </mesh>
        </group>
      )}
      {/* 1. Nose hit-zone (highest priority playful poke) */}
      <mesh
        position={[0, 1.46, 0.50]}
        onPointerDown={handleZonePointerDown("nose")}
        onPointerOver={() => {
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
      >
        <sphereGeometry args={[0.16, 10, 10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {/* 2. Head / hair / glasses hit-zone */}
      <mesh
        position={[0, 1.88, 0.05]}
        onPointerDown={handleZonePointerDown("head")}
        onPointerOver={() => {
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
      >
        <sphereGeometry args={[0.38, 10, 10]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      {/* 3. Body / chest / belly / saree hit-zone */}
      <mesh
        position={[0, 0.78, 0.10]}
        onPointerDown={handleZonePointerDown("body")}
        onPointerOver={() => {
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
      >
        <sphereGeometry args={[0.40, 10, 10]} />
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
      // Hide lab.glb's forward BlackboardFrame (z=-0.35) & legacy BlackboardSurface (z=-1.29) which hid CountingBoard3D (-1.40) and BoardView (-1.465)
      if (obj.name === "BlackboardFrame") obj.visible = false;
      if (obj.name === "BlackboardSurface" || /blackboard/i.test(obj.name)) obj.visible = false;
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
      {/* Aligned Lab Classroom Blackboard at exact z=-1.52 (surface -1.475) matching all other teachers */}
      <group position={[0, 1.88, -1.52]}>
        <mesh castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <boxGeometry args={[3.5, 1.68, 0.08]} />
          <meshStandardMaterial color="#78350f" roughness={0.62} />
        </mesh>
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[3.28, 1.46]} />
          <meshStandardMaterial color="#0f5132" roughness={0.86} />
        </mesh>
      </group>
      {/* Procedural Lab Desks (keeps right & left benches crisp after hiding lab.glb's merged BlackboardFrame!) */}
      <group position={[1.55, 0, 0.35]}>
        <mesh position={[0, 0.72, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <boxGeometry args={[1.22, 0.08, 0.66]} />
          <meshStandardMaterial color="#c69c6d" roughness={0.68} />
        </mesh>
        {[
          [-0.52, 0.35, -0.26],
          [0.52, 0.35, -0.26],
          [-0.52, 0.35, 0.26],
          [0.52, 0.35, 0.26],
        ].map(([lx, ly, lz], idx) => (
          <mesh key={idx} position={[lx, ly, lz]} castShadow={shadowsEnabled}>
            <boxGeometry args={[0.07, 0.7, 0.07]} />
            <meshStandardMaterial color="#9c7248" roughness={0.75} />
          </mesh>
        ))}
      </group>
      <group position={[-1.55, 0, 0.35]}>
        <mesh position={[0, 0.72, 0]} castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <boxGeometry args={[1.1, 0.08, 0.64]} />
          <meshStandardMaterial color="#c69c6d" roughness={0.68} />
        </mesh>
        {[
          [-0.46, 0.35, -0.24],
          [0.46, 0.35, -0.24],
          [-0.46, 0.35, 0.24],
          [0.46, 0.35, 0.24],
        ].map(([lx, ly, lz], idx) => (
          <mesh key={idx} position={[lx, ly, lz]} castShadow={shadowsEnabled}>
            <boxGeometry args={[0.07, 0.7, 0.07]} />
            <meshStandardMaterial color="#9c7248" roughness={0.75} />
          </mesh>
        ))}
      </group>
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

function JungleWaterfallProps({ shadowsEnabled }: { shadowsEnabled: boolean }) {
  const streakRefs = useRef<(THREE.Mesh | null)[]>([]);
  const foamRefs = useRef<(THREE.Mesh | null)[]>([]);
  const rippleRef = useRef<THREE.Mesh | null>(null);
  const ripple2Ref = useRef<THREE.Mesh | null>(null);
  const reducedMotionRef = useRef(false);

  useEffect(() => {
    reducedMotionRef.current = Boolean(
      typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    );
  }, []);

  // Lightweight animated water streaks, splash mist & pool ripples (zero custom shaders!)
  useFrame(({ clock }) => {
    if (reducedMotionRef.current) return;
    const t = clock.getElapsedTime();

    streakRefs.current.forEach((m, i) => {
      if (!m) return;
      const isRightMain = i < 6;
      const topY = isRightMain ? 3.55 : 3.25;
      const fallH = isRightMain ? 3.35 : 3.05;
      const speed = 1.05 + (i % 3) * 0.28;
      const phase = ((t * speed + i * 0.37) % 1);
      m.position.y = topY - phase * fallH;
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.28 + Math.sin(phase * Math.PI) * 0.48;
    });

    foamRefs.current.forEach((m, i) => {
      if (!m) return;
      const s = 0.92 + Math.sin(t * 2.6 + i * 1.1) * 0.16;
      m.scale.set(s, 0.72 + Math.cos(t * 2.1 + i) * 0.12, s);
      m.position.y = 0.14 + Math.abs(Math.sin(t * 1.9 + i * 0.8)) * 0.11;
    });

    if (rippleRef.current) {
      const p = (t * 0.55) % 1;
      const sc = 0.45 + p * 1.15;
      rippleRef.current.scale.set(sc, sc, 1);
      (rippleRef.current.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.42;
    }
    if (ripple2Ref.current) {
      const p = (t * 0.55 + 0.5) % 1;
      const sc = 0.45 + p * 1.15;
      ripple2Ref.current.scale.set(sc, sc, 1);
      (ripple2Ref.current.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.42;
    }
  });

  const treePositions: [number, number, number, number][] = [
    [-3.15, 0, -2.55, 1.28],
    [-2.45, 0, -3.55, 1.18],
    [-0.75, 0, -4.65, 1.22],
    [2.95, 0, -2.85, 1.3],
    [3.35, 0, -3.95, 1.15],
  ];

  // Layered cliff boulders behind the board (no hut / no kutiya!)
  const rocks: { pos: [number, number, number]; args: [number, number, number]; color: string; moss?: boolean }[] = [
    { pos: [1.95, 1.85, -4.15], args: [2.25, 3.8, 1.25], color: "#475569", moss: true },
    { pos: [0.35, 1.7, -4.35], args: [1.85, 3.55, 1.15], color: "#64748b", moss: true },
    { pos: [-1.55, 1.65, -4.25], args: [2.05, 3.45, 1.2], color: "#475569", moss: true },
    { pos: [2.85, 1.25, -3.75], args: [1.25, 2.55, 1.0], color: "#334155", moss: true },
    { pos: [-2.65, 1.15, -3.7], args: [1.2, 2.35, 1.0], color: "#334155", moss: true },
  ];

  const rightStreaks: number[] = [1.45, 1.68, 1.9, 2.12, 2.34, 2.52];
  const leftStreaks: number[] = [-2.28, -2.02, -1.78, -1.55];

  return (
    <group name="SheruJungleWaterfall">
      {/* Warm tropical sun */}
      <mesh position={[2.8, 3.7, -6.5]}>
        <sphereGeometry args={[0.52, 16, 16]} />
        <meshBasicMaterial color="#fef08a" />
      </mesh>

      {/* Cliff Rock Wall with Mossy Top Ledges */}
      {rocks.map((r, i) => (
        <group key={`rock-${i}`} position={r.pos}>
          <mesh receiveShadow={shadowsEnabled} castShadow={shadowsEnabled}>
            <boxGeometry args={r.args} />
            <meshStandardMaterial color={r.color} roughness={0.92} />
          </mesh>
          {r.moss && (
            <mesh position={[0, r.args[1] / 2 + 0.08, 0.05]}>
              <boxGeometry args={[r.args[0] + 0.14, 0.24, r.args[2] + 0.12]} />
              <meshStandardMaterial color={i % 2 === 0 ? "#16a34a" : "#22c55e"} roughness={0.85} />
            </mesh>
          )}
        </group>
      ))}

      {/* Main Hero Waterfall Curtain (right side behind board + soaring above board top!) */}
      <group name="MainWaterfall">
        {/* Top river crest pouring over the cliff */}
        <mesh position={[1.98, 3.68, -3.52]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.38, 0.92]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.28} roughness={0.2} />
        </mesh>
        {/* Main vertical water curtain */}
        <mesh position={[1.98, 1.88, -3.48]}>
          <planeGeometry args={[1.38, 3.65]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#0ea5e9"
            emissiveIntensity={0.32}
            transparent
            opacity={0.88}
            roughness={0.18}
            metalness={0.08}
          />
        </mesh>
        {/* Soft inner cyan core */}
        <mesh position={[1.98, 1.88, -3.45]}>
          <planeGeometry args={[0.96, 3.62]} />
          <meshBasicMaterial color="#bae6fd" transparent opacity={0.42} />
        </mesh>
        {/* Top rounded lip foam */}
        <mesh position={[1.98, 3.68, -3.42]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.14, 0.14, 1.38, 10]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.85} />
        </mesh>
        {/* Animated falling water streaks */}
        {rightStreaks.map((sx, i) => (
          <mesh
            key={`rs-${i}`}
            ref={(el) => { streakRefs.current[i] = el; }}
            position={[sx, 2.5 - (i % 3) * 0.7, -3.41]}
          >
            <planeGeometry args={[0.11, 0.65]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.62} depthWrite={false} />
          </mesh>
        ))}
      </group>

      {/* Secondary Jungle Cascade (left side behind board) */}
      <group name="LeftWaterfall">
        <mesh position={[-1.92, 3.38, -3.58]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.96, 0.72]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.25} roughness={0.2} />
        </mesh>
        <mesh position={[-1.92, 1.72, -3.56]}>
          <planeGeometry args={[0.96, 3.36]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#0ea5e9"
            emissiveIntensity={0.28}
            transparent
            opacity={0.84}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[-1.92, 3.38, -3.51]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.11, 0.11, 0.96, 10]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.82} />
        </mesh>
        {leftStreaks.map((sx, i) => (
          <mesh
            key={`ls-${i}`}
            ref={(el) => { streakRefs.current[6 + i] = el; }}
            position={[sx, 2.2 - (i % 3) * 0.65, -3.5]}
          >
            <planeGeometry args={[0.09, 0.56]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.55} depthWrite={false} />
          </mesh>
        ))}
      </group>

      {/* Center Upper Stream peeking cleanly above the learning board */}
      <mesh position={[0.18, 3.25, -3.68]}>
        <planeGeometry args={[1.05, 0.62]} />
        <meshStandardMaterial color="#7dd3fc" emissive="#0284c7" emissiveIntensity={0.25} transparent opacity={0.78} roughness={0.2} />
      </mesh>

      {/* Sparkling Turquoise Plunge Pool */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.1, 0.025, -3.15]} receiveShadow={shadowsEnabled}>
        <circleGeometry args={[3.4, 32]} />
        <meshStandardMaterial color="#0ea5e9" emissive="#0369a1" emissiveIntensity={0.22} roughness={0.14} metalness={0.15} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.98, 0.032, -3.28]} ref={rippleRef}>
        <ringGeometry args={[0.55, 0.66, 28]} />
        <meshBasicMaterial color="#e0f2fe" transparent opacity={0.38} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.98, 0.033, -3.28]} ref={ripple2Ref}>
        <ringGeometry args={[0.55, 0.66, 28]} />
        <meshBasicMaterial color="#e0f2fe" transparent opacity={0.25} depthWrite={false} />
      </mesh>

      {/* Splash Foam Clouds at Base of Waterfalls */}
      {[
        [1.52, 0.16, -3.32, 0.34],
        [1.98, 0.2, -3.26, 0.44],
        [2.44, 0.16, -3.32, 0.34],
        [-2.22, 0.14, -3.4, 0.28],
        [-1.82, 0.18, -3.34, 0.36],
        [-1.52, 0.14, -3.4, 0.26],
      ].map(([fx, fy, fz, fr], i) => (
        <mesh
          key={`foam-${i}`}
          ref={(el) => { foamRefs.current[i] = el; }}
          position={[fx, fy, fz]}
        >
          <sphereGeometry args={[fr, 10, 8]} />
          <meshBasicMaterial color="#f0f9ff" transparent opacity={0.78} depthWrite={false} />
        </mesh>
      ))}

      {/* Lush Jungle Trees (framing left & right sides cleanly — center waterfall open!) */}
      {treePositions.map(([tx, ty, tz, sc], idx) => (
        <group key={`jtree-${idx}`} position={[tx, ty, tz]} scale={sc}>
          <mesh position={[0, 1.05, 0]} castShadow={shadowsEnabled}>
            <cylinderGeometry args={[0.13, 0.22, 2.1, 8]} />
            <meshStandardMaterial color="#5c2d0c" roughness={0.88} />
          </mesh>
          <mesh position={[0, 2.25, 0]} castShadow={shadowsEnabled}>
            <sphereGeometry args={[0.82, 14, 12]} />
            <meshStandardMaterial color={idx % 2 === 0 ? "#14532d" : "#15803d"} roughness={0.76} />
          </mesh>
          <mesh position={[0.45, 1.98, 0.2]}>
            <sphereGeometry args={[0.52, 12, 10]} />
            <meshStandardMaterial color="#22c55e" roughness={0.75} />
          </mesh>
          <mesh position={[-0.42, 2.02, 0.14]}>
            <sphereGeometry args={[0.5, 12, 10]} />
            <meshStandardMaterial color="#16a34a" roughness={0.75} />
          </mesh>
        </group>
      ))}

      {/* Poolside Bushes & Small Stones */}
      {[
        [-2.55, 0.22, -2.05, 0.48, "#16a34a"],
        [2.65, 0.24, -2.1, 0.52, "#15803d"],
        [1.15, 0.16, -2.55, 0.34, "#64748b"],
        [-1.05, 0.15, -2.6, 0.32, "#64748b"],
      ].map(([bx, by, bz, br, col], i) => (
        <mesh key={`bush-${i}`} position={[bx as number, by as number, bz as number]} castShadow={shadowsEnabled}>
          <dodecahedronGeometry args={[br as number, 1]} />
          <meshStandardMaterial color={col as string} roughness={0.85} />
        </mesh>
      ))}

      {/* Open Wooden-Framed Jungle Learning Board at exact z=-1.52 (surface -1.475) — NO hut/kutiya! */}
      <group position={[0, 1.88, -1.52]}>
        {/* Two sturdy bamboo/timber stand posts grounded into the meadow */}
        {[-1.38, 1.38].map((px, i) => (
          <mesh key={`post-${i}`} position={[px, -1.36, -0.02]} castShadow={shadowsEnabled}>
            <cylinderGeometry args={[0.07, 0.085, 1.15, 8]} />
            <meshStandardMaterial color="#78350f" roughness={0.82} />
          </mesh>
        ))}
        <mesh castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <boxGeometry args={[3.5, 1.68, 0.08]} />
          <meshStandardMaterial color="#78350f" roughness={0.68} />
        </mesh>
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[3.28, 1.46]} />
          <meshStandardMaterial color="#14532d" roughness={0.88} />
        </mesh>
      </group>

      {/* Natural Tree Stump on Left + Warm Glow Lantern on Right */}
      <mesh position={[-1.48, 0.25, -0.55]} castShadow={shadowsEnabled}>
        <cylinderGeometry args={[0.36, 0.42, 0.5, 10]} />
        <meshStandardMaterial color="#78350f" roughness={0.84} />
      </mesh>
      <group position={[1.48, 0, -0.45]}>
        <mesh position={[0, 0.35, 0]}>
          <cylinderGeometry args={[0.06, 0.14, 0.7, 10]} />
          <meshStandardMaterial color="#b45309" metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.78, 0]}>
          <sphereGeometry args={[0.09, 10, 10]} />
          <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.45} />
        </mesh>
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
      {/* Gurukul Wooden-Framed Learning Board at exact z=-1.52 (surface -1.475) matching all other teachers */}
      <group position={[0, 1.88, -1.52]}>
        <mesh castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <boxGeometry args={[3.5, 1.68, 0.08]} />
          <meshStandardMaterial color="#92400e" roughness={0.68} />
        </mesh>
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[3.28, 1.46]} />
          <meshStandardMaterial color="#14532d" roughness={0.88} />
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

function RobotWorkshopProps({ shadowsEnabled }: { shadowsEnabled: boolean }) {
  const gearLRef = useRef<THREE.Mesh>(null);
  const gearRRef = useRef<THREE.Mesh>(null);
  const rocketRef = useRef<THREE.Group>(null);
  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (gearLRef.current) gearLRef.current.rotation.z = t * 0.55;
    if (gearRRef.current) gearRRef.current.rotation.z = -t * 0.75;
    if (rocketRef.current) rocketRef.current.position.y = 1.08 + Math.sin(t * 2.2) * 0.04;
  });
  return (
    <group>
      {/* Crisp Green Smart Teaching Board with Sky-Blue Frame */}
      <group position={[0, 1.88, -1.52]}>
        <mesh castShadow={shadowsEnabled} receiveShadow={shadowsEnabled}>
          <boxGeometry args={[3.5, 1.68, 0.08]} />
          <meshStandardMaterial color="#0284c7" roughness={0.35} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[3.28, 1.46]} />
          <meshStandardMaterial color="#065f46" roughness={0.82} />
        </mesh>
      </group>
      {/* Rotating Decorative Workshop Gears on Wall */}
      <mesh ref={gearLRef} position={[-2.22, 2.02, -1.48]}>
        <torusGeometry args={[0.32, 0.075, 10, 8]} />
        <meshStandardMaterial color="#facc15" roughness={0.32} metalness={0.55} />
      </mesh>
      <mesh ref={gearRRef} position={[-1.68, 1.62, -1.48]}>
        <torusGeometry args={[0.20, 0.055, 10, 8]} />
        <meshStandardMaterial color="#38bdf8" roughness={0.3} metalness={0.6} />
      </mesh>
      {/* Sleek Tech Desk with Glowing Bulb & Mini Toy Rocket */}
      <group position={[1.48, 0, -0.45]}>
        <mesh position={[0, 0.78, 0]} castShadow={shadowsEnabled}>
          <boxGeometry args={[0.96, 0.08, 0.56]} />
          <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.45} />
        </mesh>
        <mesh position={[0, 0.39, 0]}>
          <boxGeometry args={[0.84, 0.72, 0.46]} />
          <meshStandardMaterial color="#0ea5e9" roughness={0.45} />
        </mesh>
        {/* Glowing Idea Bulb */}
        <mesh position={[-0.22, 0.96, 0.06]}>
          <sphereGeometry args={[0.10, 14, 12]} />
          <meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={1.1} roughness={0.2} />
        </mesh>
        <mesh position={[-0.22, 0.85, 0.06]}>
          <cylinderGeometry args={[0.045, 0.05, 0.08, 12]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.3} />
        </mesh>
        {/* Floating Mini Toy Rocket */}
        <group ref={rocketRef} position={[0.20, 1.08, 0]}>
          <mesh>
            <cylinderGeometry args={[0.065, 0.085, 0.28, 14]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.20, 0]}>
            <coneGeometry args={[0.068, 0.14, 14]} />
            <meshStandardMaterial color="#ef4444" roughness={0.28} />
          </mesh>
          <mesh position={[0, -0.17, 0]}>
            <coneGeometry args={[0.055, 0.11, 10]} />
            <meshStandardMaterial color="#f97316" emissive="#f97316" emissiveIntensity={1.4} />
          </mesh>
        </group>
      </group>
      {/* Wall LED Panel */}
      <mesh position={[2.22, 1.98, -1.52]}>
        <boxGeometry args={[0.76, 0.98, 0.04]} />
        <meshStandardMaterial color="#bae6fd" roughness={0.35} />
      </mesh>
    </group>
  );
}

const boardLabelTextureCache = new Map<string, THREE.CanvasTexture>();

function getBoardLabelTexture(text: string, color: string, bg?: string): THREE.CanvasTexture {
  const key = `${text}|${color}|${bg ?? ""}`;
  const cached = boardLabelTextureCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 160, 160);
    if (bg) {
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(80, 80, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = "#86efac";
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.font = "900 84px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 80, 86);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  boardLabelTextureCache.set(key, tex);
  return tex;
}

/**
 * 3D Chalk Tally Sticks mounted directly on Meethi Madam's green classroom board.
 * Each stick glows & scales smoothly in exact sync with her arm-IK pointer and audio!
 */
function CountingBoard3D() {
  const tally = useGameStore((s) => s.tally);
  const characterId = useGameStore((s) => s.characterId);
  const pulseRingRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (pulseRingRef.current) {
      const s = 1 + Math.sin(state.clock.getElapsedTime() * 8) * 0.14;
      pulseRingRef.current.scale.set(s, s, 1);
    }
  });

  if (!tally.visible) return null;

  const items = computeTallyBoardLayout(tally);

  return (
    <group>
      {items.map((item) => {
        const isActive = tally.activeStickIndex === item.index;
        const baseColor = item.group === "a" ? "#fde047" : "#38bdf8";
        const labelTex = getBoardLabelTexture(
          String(item.index),
          isActive ? "#ffffff" : baseColor
        );
        return (
          <group key={item.index} position={[item.x, item.y, item.z]}>
            {/* Glowing 3D chalk tally rod */}
            <mesh scale={isActive ? [1.28, 1.18, 1.28] : [1, 1, 1]}>
              <capsuleGeometry args={[0.028, 0.24, 6, 12]} />
              <meshStandardMaterial
                color={isActive ? "#ffffff" : baseColor}
                emissive={baseColor}
                emissiveIntensity={isActive ? 1.8 : 0.45}
                roughness={0.35}
              />
            </mesh>
            {/* Active stick halo ring right where the pointer tip touches */}
            {isActive && (
              <mesh ref={pulseRingRef} position={[0, 0, 0.025]}>
                <ringGeometry args={[0.08, 0.125, 24]} />
                <meshBasicMaterial color="#fef08a" transparent opacity={0.92} side={THREE.DoubleSide} />
              </mesh>
            )}
            {/* Crisp number below each 3D stick */}
            <sprite position={[0, -0.22, 0.03]} scale={isActive ? [0.22, 0.22, 1] : [0.16, 0.16, 1]}>
              <spriteMaterial map={labelTex} transparent depthWrite={false} />
            </sprite>
          </group>
        );
      })}

      {/* 3D Plus sign (+) between Row A and Row B, clear of Meethi's head/ear */}
      {tally.showPlus && (
        <group position={[-0.04, ROW_B_Y, BOARD_STICK_Z + 0.01]}>
          <mesh>
            <boxGeometry args={[0.14, 0.038, 0.025]} />
            <meshStandardMaterial color="#ffffff" emissive="#fef08a" emissiveIntensity={0.6} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.038, 0.14, 0.025]} />
            <meshStandardMaterial color="#ffffff" emissive="#fef08a" emissiveIntensity={0.6} />
          </mesh>
        </group>
      )}

      {/* Glowing 3D Result Badge (= 8) cleanly to the right of all sticks (zero overlap even for 1+9=10!) */}
      {tally.showResult && (
        <sprite position={[1.36, 1.82, BOARD_STICK_Z + 0.04]} scale={[0.38, 0.38, 1]}>
          <spriteMaterial
            map={getBoardLabelTexture(`=${tally.answer}`, "#ffffff", "#059669")}
            transparent
            depthWrite={false}
          />
        </sprite>
      )}
    </group>
  );
}

/**
 * Deterministic Canvas2D green blackboard overlay for ALL non-tally questions
 * (Math Hard, English, Hindi, Science, Colors). Returns null when 3D counting sticks are active.
 */
function SmartBoard3D() {
  const tallyVisible = useGameStore((s) => s.tally.visible);
  const currentQ = useGameStore((s) => s.roundQuestions[s.currentIdx]);
  const phase = useGameStore((s) => s.phase);
  const lang = useGameStore((s) => s.lang);
  const started = useGameStore((s) => s.started);

  const board = useMemo(
    () => (currentQ ? buildBoardForQuestion(currentQ, lang) : null),
    [currentQ, lang]
  );

  if (!started || tallyVisible || !board) return null;

  const stage = phase === "solved" ? "reveal" : phase === "explaining" ? "explain" : "before";
  return <BoardView items={board[stage]} />;
}

function PlaceholderCharacter() {
  // No white capsule flash — let the gradient stage + loader pill show cleanly until GLB mounts.
  return null;
}

function CameraRig() {
  const { camera, size } = useThree();
  const screenShake = useGameStore((s) => s.screenShake);
  const clip = useGameStore((s) => s.clip);
  const characterId = useGameStore((s) => s.characterId);
  const tallyVisible = useGameStore((s) => s.tally.visible);
  const started = useGameStore((s) => s.started);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const isAngry = clip === "angry";
    const isMeethiCounting = tallyVisible;
    const showBoard = started || isMeethiCounting;
    // Frame full classroom, teacher on left, and ALL board text/sticks cleanly above bottom option cards
    const aspect = size.width / Math.max(1, size.height);
    const isNarrow = aspect < 0.75;
    const baseZ = showBoard
      ? isNarrow
        ? THREE.MathUtils.clamp(4.4 + (0.85 - aspect) * 6.8, 5.1, 7.9)
        : 4.1
      : aspect < 0.85
        ? THREE.MathUtils.clamp(4.55 + (0.85 - aspect) * 1.9, 4.55, 5.5)
        : 4.55;
    let cx = showBoard
      ? isNarrow ? 0.02 : 0.04
      : Math.sin(t * 0.45) * (isAngry ? 0.04 : 0.08);
    let cy = showBoard
      ? isNarrow ? 1.48 : 1.56
      : 1.46;

    if (screenShake) {
      cx += (Math.random() - 0.5) * 0.08;
      cy += (Math.random() - 0.5) * 0.06;
    }

    camera.position.x = THREE.MathUtils.lerp(camera.position.x, cx, 0.14);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, cy, 0.14);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, baseZ, 0.12);
    camera.lookAt(
      showBoard ? (isNarrow ? 0.02 : 0.04) : 0,
      showBoard ? (isNarrow ? 1.28 : 1.48) : 1.24,
      showBoard ? -0.95 : 0
    );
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

function LowTierFrameTicker({ active }: { active: boolean }) {
  const { invalidate } = useThree();
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      if (!document.hidden) invalidate();
    }, 33); // steady ~30 FPS on ₹10K Android phones
    return () => window.clearInterval(id);
  }, [active, invalidate]);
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
  const [pageHidden, setPageHidden] = useState(false);
  const pointerGazeRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const onVis = () => setPageHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // Global passive touch/pointer gaze listener so mobile taps & drags ANYWHERE (including over option buttons!)
  // visibly turn the teacher's Head bone toward the child's finger (zero cursor required).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const track = (clientX: number, clientY: number, holdMs: number) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const nx = THREE.MathUtils.clamp((clientX / w) * 2 - 1, -1, 1);
      const ny = THREE.MathUtils.clamp((clientY / h) * 2 - 1, -1, 1);
      pointerGazeRef.current.x = nx;
      pointerGazeRef.current.y = ny;
      behaviorController.setTeacher(characterId);
      behaviorController.onPointerTrack(nx, ny, holdMs);
    };
    const onDown = (e: PointerEvent) => track(e.clientX, e.clientY, 2400);
    const onMove = (e: PointerEvent) => {
      if (e.buttons > 0 || e.pointerType === "touch" || e.pointerType === "mouse") {
        track(e.clientX, e.clientY, e.pointerType === "touch" ? 2000 : 1200);
      }
    };
    const onTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (touch) track(touch.clientX, touch.clientY, 2400);
    };
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("touchstart", onTouchStart);
    };
  }, [characterId]);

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
  const isGappuRobot = characterId === "gappu_robot";
  const isGuddi = characterId === "guddi";
  const isSheru = characterId === "sheru";
  const isScientist = !isAryabhata && !isDandaSir && !isMeethiMadam && !isGappuRobot && !isGuddi && !isSheru;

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
          : isGuddi
            ? "#BDE8FF"
            : isSheru
              ? "#bae6fd"
              : isAryabhata
              ? "#bae6fd"
              : "#e0f2fe";
  const wallColor = isNight
    ? "#1e293b"
    : sceneEnvFx === "snow"
      ? "#e0f2fe"
      : isAngry
        ? "#fecdd3"
        : isGuddi
          ? "#dcfce7"
          : isSheru
            ? "#fef3c7"
            : isMeethiMadam
            ? "#fce7f3"
          : isGappuRobot
            ? "#dbeafe"
            : isDandaSir
              ? "#fef9c3"
              : "#fef3c7";
  const floorColor = sceneEnvFx === "snow" ? "#e2e8f0" : isGuddi ? "#7CC65A" : isSheru ? "#3ca34d" : isAryabhata ? "#4ade80" : "#92400e";

  return (
    <div
      onPointerDown={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const nx = THREE.MathUtils.clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
        const ny = THREE.MathUtils.clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
        pointerGazeRef.current.x = nx;
        pointerGazeRef.current.y = ny;
        behaviorController.setTeacher(characterId);
        behaviorController.onPointerTrack(nx, ny, 1400);
      }}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const nx = THREE.MathUtils.clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
        const ny = THREE.MathUtils.clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
        pointerGazeRef.current.x = nx;
        pointerGazeRef.current.y = ny;
        if (e.buttons > 0 || e.pointerType === "mouse") {
          behaviorController.setTeacher(characterId);
          behaviorController.onPointerTrack(nx, ny, 1100);
        }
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
        background: isGuddi
          ? "linear-gradient(180deg, #BDE8FF 0%, #8FD16A 64%, #7CC65A 100%)"
          : isSheru
            ? "linear-gradient(180deg, #bae6fd 0%, #67e8f9 52%, #22c55e 100%)"
            : isAryabhata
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
        frameloop={deviceProfile.tier === "low" || pageHidden ? "demand" : "always"}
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
            isAryabhata || isSheru ? "#22c55e" : "#d97706",
            isNight ? 0.72 : 1.28,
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
          color={isAngry ? "#ffe4dc" : "#e0f2fe"}
        />

        {/* Walls for Indoor Classrooms (hidden for Jungle/Gurukul outdoor rooms: Aryabhata & Sheru) */}
        {!isAryabhata && !isSheru && (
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
          <meshStandardMaterial color={floorColor} roughness={isAryabhata || isSheru ? 0.9 : 0.68} />
        </mesh>

        {/* Soft Lightweight Ground Shadow Disc (0 GPU shadow-map overhead on ₹10K phones!) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <circleGeometry args={[0.62, 24]} />
          <meshBasicMaterial color="#0f172a" transparent opacity={0.22} depthWrite={false} />
        </mesh>

        <ModelErrorBoundary fallback={<PlaceholderCharacter />}>
          <Suspense fallback={<PlaceholderCharacter />}>
            {isSheru ? (
              <JungleWaterfallProps shadowsEnabled={shadowsEnabled} />
            ) : isAryabhata ? (
              <ForestGurukulProps shadowsEnabled={shadowsEnabled} />
            ) : isMeethiMadam ? (
              <KindergartenClassroomProps shadowsEnabled={shadowsEnabled} />
            ) : isGappuRobot ? (
              <RobotWorkshopProps shadowsEnabled={shadowsEnabled} />
            ) : isDandaSir ? (
              <SchoolClassroomProps shadowsEnabled={shadowsEnabled} />
            ) : (
              <LabRoomProps shadowsEnabled={shadowsEnabled} />
            )}
            <DynamicSceneEffects />
            <CountingBoard3D />
            <SmartBoard3D />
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
        <LowTierFrameTicker active={deviceProfile.tier === "low" && !pageHidden} />
      </Canvas>
        </ModelErrorBoundary>
      )}

      {/* Smooth full-stage Loading Veil until 3D model is 100% loaded & zeroed (eliminates frame-0 glitch!) */}
      {!characterLoaded && hasWebGL && !webglLost && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-gradient-to-b from-sky-100 via-amber-50 to-amber-100 px-6 text-center">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-amber-500 border-t-transparent" />
          <p className="text-base font-extrabold text-slate-800">
            टीचर जी तैयार हो रहे हैं... {Math.max(10, loadProgress)}%
          </p>
        </div>
      )}
    </div>
  );
}
