"use client";

import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, useAnimations, useGLTF } from "@react-three/drei";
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
function ScientistGLB() {
  const groupRef = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF("/models/scientist.glb");
  const { actions } = useAnimations(animations, groupRef);

  const clip = useGameStore((s) => s.clip);
  const faceMood = useGameStore((s) => s.faceMood);
  const rareEvent = useGameStore((s) => s.rareEvent);
  const triggerNoseTap = useGameStore((s) => s.triggerNoseTap);

  const morphMeshRef = useRef<THREE.SkinnedMesh | THREE.Mesh | null>(null);
  const skinMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const baseSkinColor = useMemo(() => new THREE.Color(0.98, 0.78, 0.62), []);
  const angrySkinColor = useMemo(() => new THREE.Color(0.96, 0.36, 0.34), []);
  const blinkTimerRef = useRef(2.8);

  useEffect(() => {
    scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
          morphMeshRef.current = mesh;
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
  }, [scene]);

  // Switch active Blender animation clip smoothly
  useEffect(() => {
    if (!actions) return;
    const target = actions[clip] || actions["idle"];
    Object.values(actions).forEach((a) => {
      if (a && a !== target) a.fadeOut(0.18);
    });
    if (target) {
      target.reset().fadeIn(0.18).play();
    }
  }, [actions, clip]);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();

    // Subtle chair-tip rare gag rotation + step closer when angry
    if (groupRef.current) {
      const targetZ = clip === "angry" ? 0.65 : clip === "counting" ? -0.1 : 0.0;
      const targetX = clip === "counting" ? -0.45 : 0;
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

    // Shape Keys: Lip-Sync from Web Audio AnalyserNode + Blink + Mood
    const mesh = morphMeshRef.current;
    if (mesh?.morphTargetDictionary && mesh.morphTargetInfluences) {
      const dict = mesh.morphTargetDictionary;
      const inf = mesh.morphTargetInfluences;

      const setKey = (name: string, targetVal: number, speed = 14) => {
        const idx = dict[name];
        if (idx !== undefined) {
          inf[idx] = THREE.MathUtils.lerp(
            inf[idx],
            targetVal,
            Math.min(delta * speed, 1)
          );
        }
      };

      // Lip-Sync: prefers offline Rhubarb JSON visemes if present, else Web Audio AnalyserNode
      const viseme = audioEngine.getActiveRhubarbViseme();
      if (viseme) {
        setKey("mouth_closed", viseme === "X" || viseme === "A" ? 0.9 : 0, 22);
        setKey("mouth_m", viseme === "A" ? 0.9 : 0, 22);
        setKey("mouth_aa", viseme === "D" || viseme === "C" ? 0.95 : 0, 22);
        setKey("mouth_ee", viseme === "B" || viseme === "G" ? 0.85 : 0, 22);
        setKey("mouth_oo", viseme === "E" ? 0.9 : 0, 22);
        setKey("mouth_uu", viseme === "F" || viseme === "H" ? 0.85 : 0, 22);
      } else {
        const amp = audioEngine.getMouthAmplitude();
        if (amp > 0.06) {
          const wave = Math.sin(t * 15);
          setKey("mouth_closed", 0, 18);
          setKey("mouth_aa", amp * (wave > 0 ? 0.95 : 0.35), 20);
          setKey("mouth_oo", amp * (wave <= 0 ? 0.85 : 0.25), 20);
          setKey("mouth_ee", amp * Math.abs(Math.cos(t * 11)) * 0.5, 18);
          setKey("mouth_uu", amp * 0.25, 16);
          setKey("mouth_m", 0, 18);
        } else {
          setKey("mouth_closed", 0.6, 14);
          setKey("mouth_aa", 0, 16);
          setKey("mouth_oo", 0, 16);
          setKey("mouth_ee", 0, 16);
          setKey("mouth_uu", 0, 16);
          setKey("mouth_m", 0, 16);
        }
      }

      // Natural blinking
      blinkTimerRef.current -= delta;
      if (blinkTimerRef.current <= -0.14) {
        blinkTimerRef.current = 2.5 + Math.random() * 2.5;
      }
      setKey("blink", blinkTimerRef.current < 0 ? 1 : 0, 26);

      // Facial mood shape keys
      setKey("angry", faceMood === "angry" ? 1 : 0, 10);
      setKey("happy", faceMood === "happy" ? 1 : 0, 10);
      setKey("surprised", faceMood === "surprised" ? 1 : 0, 10);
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
  const clockMinRef = useRef<THREE.Mesh>(null);
  const clockHourRef = useRef<THREE.Mesh>(null);
  const bubblesRef = useRef<THREE.Group>(null);

  useEffect(() => {
    scene.traverse((obj) => {
      if (obj.name === "GlobeSphere") {
        globeRef.current = obj;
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

    // Moving Wall Clock Hands
    if (clockMinRef.current) {
      clockMinRef.current.rotation.z = -t * 0.8;
    }
    if (clockHourRef.current) {
      clockHourRef.current.rotation.z = -t * 0.12;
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

      {/* Wall Clock Moving Hands */}
      <group position={[-1.65, 2.35, -1.16]}>
        <mesh ref={clockHourRef} position={[0, 0, 0.01]}>
          <boxGeometry args={[0.024, 0.13, 0.01]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh ref={clockMinRef} position={[0, 0, 0.02]}>
          <boxGeometry args={[0.018, 0.19, 0.01]} />
          <meshStandardMaterial color="#dc2626" />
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
    const baseZ = clip === "angry" ? 3.55 : 3.95;
    let cx = Math.sin(t * 0.45) * 0.14;
    let cy = 1.62 + Math.sin(t * 0.7) * 0.04;

    if (screenShake) {
      cx += (Math.random() - 0.5) * 0.22;
      cy += (Math.random() - 0.5) * 0.18;
    }

    camera.position.x = THREE.MathUtils.lerp(camera.position.x, cx, 0.12);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, cy, 0.12);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, baseZ, 0.08);
    camera.lookAt(0, 1.42, 0);
  });

  return null;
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
  const isAngry = faceMood === "angry";

  return (
    <div className="relative h-full w-full overflow-hidden">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 1.62, 3.95], fov: 44 }}
      >
        <color attach="background" args={[isAngry ? "#2d1216" : "#1b263b"]} />
        <fog attach="fog" args={[isAngry ? "#2d1216" : "#1b263b", 6, 15]} />

        {/* Warm Cartoon Lab Lighting */}
        <hemisphereLight args={["#fef9c3", "#334155", 1.15]} />
        <directionalLight
          position={[2.5, 5.2, 4.2]}
          intensity={1.55}
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        <pointLight
          position={[1.4, 1.4, 0.6]}
          intensity={1.4}
          color="#4ade80"
          distance={4.5}
        />
        {isAngry && (
          <pointLight
            position={[0, 2.1, 2.2]}
            intensity={4.2}
            color="#ef4444"
            distance={6}
          />
        )}

        {/* Lab Back Wall & Wooden Floor */}
        <mesh position={[0, 2.2, -1.65]} receiveShadow>
          <planeGeometry args={[14, 7]} />
          <meshStandardMaterial
            color={isAngry ? "#451a1f" : "#25344f"}
            roughness={0.85}
          />
        </mesh>
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[14, 12]} />
          <meshStandardMaterial color="#784421" roughness={0.72} />
        </mesh>

        <ModelErrorBoundary fallback={<PlaceholderCharacter />}>
          <Suspense fallback={<PlaceholderCharacter />}>
            <LabRoomProps />
            <ScientistGLB />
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
useGLTF.preload("/models/lab.glb");
