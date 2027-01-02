"use client";
import { useThree } from "@react-three/fiber";
import { useEffect } from "react";

/** Put inside the SAME <Suspense> as the teacher model, as its sibling. */
export function SceneReady({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let alive = true;
    // Compile shaders now, not while the teacher is starting to talk.
    gl.compileAsync(scene, camera).then(() =>
      requestAnimationFrame(() => alive && onReady()),
    );
    return () => { alive = false; };
  }, [gl, scene, camera, onReady]);
  return null;
}
