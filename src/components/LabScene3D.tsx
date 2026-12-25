"use client";

import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, useAnimations, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { audioEngine } from "@/lib/audioEngine";
import { useGameStore } from "@/store/gameStore";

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
  const { scene, animations } = useGLTF(modelUrl);
  const { actions } = useAnimations(animations, groupRef);

  const clip = useGameStore((s) => s.clip);
  const faceMood = useGameStore((s) => s.faceMood);
  const rareEvent = useGameStore((s) => s.rareEvent);
  const tally = useGameStore((s) => s.tally);
  const triggerNoseTap = useGameStore((s) => s.triggerNoseTap);
  const setCharacterLoaded = useGameStore((s) => s.setCharacterLoaded);

  useEffect(() => {
    setCharacterLoaded(true);
    return () => setCharacterLoaded(false);
  }, [setCharacterLoaded, modelUrl]);

  const morphMeshesRef = useRef<(THREE.SkinnedMesh | THREE.Mesh)[]>([]);
  const skinMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const baseSkinColor = useMemo(
    () =>
      modelUrl.includes("aryabhata")
        ? new THREE.Color(0.86, 0.62, 0.44)
        : new THREE.Color(0.97, 0.75, 0.59),
    [modelUrl]
  );
  const angrySkinColor = useMemo(() => new THREE.Color(0.96, 0.36, 0.34), []);
  const blinkTimerRef = useRef(2.8);

  useEffect(() => {
    const collectedMorphMeshes: (THREE.SkinnedMesh | THREE.Mesh)[] = [];
    scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
          collectedMorphMeshes.push(mesh);
        }
        const mats = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        for (const m of mats) {
          if (m && m.name === "Skin" && m instanceof THREE.MeshStandardMaterial) {
            skinMatRef.current = m;
          }
        }
      }
    });
    morphMeshesRef.current = collectedMorphMeshes;
  }, [scene]);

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
      const targetX = clip === "counting" ? -0.55 + countProgress * 0.55 : 0;
      const targetRotY = clip === "counting" ? 0.25 - countProgress * 0.45 : 0;
      const targetRotZ =
        rareEvent === "chair_tip" ? Math.sin(t * 14) * 0.28 : 0;

      groupRef.current.position.z = THREE.MathUtils.lerp(
        groupRef.current.position.z,
        targetZ,
        Math.min(delta * 5, 1)
      );
      groupRef.current.position.x = THREE.MathUtils.lerp(
        groupRef.current.position.x,
        targetX,
        Math.min(delta * 5, 1)
      );
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        targetRotY,
        Math.min(delta * 6, 1)
      );
      groupRef.current.rotation.z = THREE.MathUtils.lerp(
        groupRef.current.rotation.z,
        targetRotZ,
        Math.min(delta * 8, 1)
      );
    }

    // Angry red face tint
    if (skinMatRef.current) {
      skinMatRef.current.color.lerp(
        faceMood === "angry" ? angrySkinColor : baseSkinColor,
        Math.min(delta * 6, 1)
      );
    }

    // Shape Keys: Apply to ALL morph-target primitives (Mouth, Eyes, Brows, Hair, Head!)
    const morphMeshes = morphMeshesRef.current;
    if (morphMeshes.length > 0) {
      const setKey = (name: string, targetVal: number, speed = 16) => {
        for (const mesh of morphMeshes) {
          const dict = mesh.morphTargetDictionary;
          const inf = mesh.morphTargetInfluences;
          if (!dict || !inf) continue;
          const idx = dict[name];
          if (idx !== undefined) {
            inf[idx] = THREE.MathUtils.lerp(
              inf[idx],
              targetVal,
              Math.min(delta * speed, 1)
            );
          }
        }
      };

      // Lip-Sync: prefers offline Rhubarb JSON visemes if present, else Web Audio AnalyserNode
      const viseme = audioEngine.getActiveRhubarbViseme();
      if (viseme) {
        setKey("mouth_closed", viseme === "X" || viseme === "A" ? 0.9 : 0, 22);
        setKey("mouth_m", viseme === "A" ? 0.9 : 0, 22);
        setKey("mouth_aa", viseme === "D" || viseme === "C" ? 1.0 : 0, 22);
        setKey("mouth_ee", viseme === "B" || viseme === "G" ? 0.9 : 0, 22);
        setKey("mouth_oo", viseme === "E" ? 1.0 : 0, 22);
        setKey("mouth_uu", viseme === "F" || viseme === "H" ? 0.9 : 0, 22);
      } else {
        const amp = audioEngine.getMouthAmplitude();
        if (amp > 0.05) {
          const openAmt = Math.min(1, amp * 1.9);
          const wave = Math.sin(t * 20);
          setKey("mouth_closed", Math.max(0, 1 - openAmt * 1.4), 32);
          setKey("mouth_aa", openAmt * (wave > 0 ? 1.1 : 0.35), 32);
          setKey("mouth_oo", openAmt * (wave <= 0 ? 1.0 : 0.25), 32);
          setKey("mouth_ee", openAmt * Math.abs(Math.cos(t * 14)) * 0.5, 28);
          setKey("mouth_uu", openAmt * 0.2, 24);
          setKey("mouth_m", 0, 32);
        } else {
          // Completely close lips (1.0) whenever silent or between words!
          setKey("mouth_closed", 1.0, 28);
          setKey("mouth_aa", 0, 28);
          setKey("mouth_oo", 0, 28);
          setKey("mouth_ee", 0, 28);
          setKey("mouth_uu", 0, 28);
          setKey("mouth_m", 0.3, 24);
        }
      }

      // Crisp, clearly visible natural blinking every 2.2 - 3.5 seconds!
      blinkTimerRef.current -= delta;
      if (blinkTimerRef.current <= -0.22) {
        blinkTimerRef.current = 2.2 + Math.random() * 1.3;
      }
      const isBlinking = blinkTimerRef.current < 0;
      setKey("blink", isBlinking ? 1.0 : 0.0, isBlinking ? 48 : 34);

      // Facial mood shape keys (Angry brows + hair, Happy smile, Surprised wide eyes/mouth)
      setKey("angry", faceMood === "angry" ? 1.15 : 0, 12);
      setKey("happy", faceMood === "happy" ? 1.1 : 0, 12);
      setKey("surprised", faceMood === "surprised" ? 1.1 : 0, 12);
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

function PlaceholderCharacter() {
  return (
    <mesh position={[0, 1.2, 0]} castShadow>
      <capsuleGeometry args={[0.3, 0.9, 12, 24]} />
      <meshStandardMaterial color="#f8fafc" />
    </mesh>
  );
}

export function LabScene3D() {
  const faceMood = useGameStore((s) => s.faceMood);
  const characterId = useGameStore((s) => s.characterId);
  const isAngry = faceMood === "angry";
  const isAryabhata = characterId === "aryabhata";
  const modelUrl = isAryabhata
    ? "/models/aryabhata.glb"
    : "/models/scientist.glb";

  const bgColor = isAngry
    ? "#fde2e4"
    : isAryabhata
      ? "#bae6fd"
      : "#e0f2fe";
  const wallColor = isAngry ? "#fecdd3" : "#fef3c7";
  const floorColor = isAryabhata ? "#4ade80" : "#92400e";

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

        {/* Bright Warm Pixar-style Studio Lighting + Environment Reflections */}
        <Environment preset={isAryabhata ? "park" : "apartment"} environmentIntensity={0.85} />
        <hemisphereLight args={["#ffffff", isAryabhata ? "#22c55e" : "#f59e0b", 1.2]} />
        <directionalLight
          position={[2.8, 5.5, 4.5]}
          intensity={1.65}
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        <pointLight
          position={[-2.4, 2.8, 2.2]}
          intensity={1.1}
          color="#fef08a"
          distance={8}
        />
        {!isAryabhata && (
          <pointLight
            position={[1.4, 1.4, 0.6]}
            intensity={1.4}
            color="#4ade80"
            distance={4.5}
          />
        )}
        {isAngry && (
          <pointLight
            position={[0, 2.1, 2.2]}
            intensity={4.2}
            color="#ef4444"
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

        <ModelErrorBoundary fallback={<PlaceholderCharacter />}>
          <Suspense fallback={<PlaceholderCharacter />}>
            {isAryabhata ? <ForestGurukulProps /> : <LabRoomProps />}
            <CharacterGLB key={modelUrl} modelUrl={modelUrl} />
          </Suspense>
        </ModelErrorBoundary>

        <ContactShadows
          position={[0, 0.01, 0]}
          opacity={0.55}
          scale={7}
          blur={2.2}
          far={3.5}
        />
        <CameraRig />
      </Canvas>
    </div>
  );
}

useGLTF.preload("/models/scientist.glb");
useGLTF.preload("/models/aryabhata.glb");
useGLTF.preload("/models/lab.glb");
