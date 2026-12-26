import * as THREE from "three";
import type { BoneOffset, CanonicalBone, CharacterProfile } from "./types";

const _deltaEuler = new THREE.Euler(0, 0, 0, "XYZ");
const _deltaQuat = new THREE.Quaternion();
const _invQuat = new THREE.Quaternion();

interface LastBoneTransform {
  deltaQuat: THREE.Quaternion;
  finalQuat: THREE.Quaternion;
  deltaPos: THREE.Vector3;
  finalPos: THREE.Vector3;
}

/**
 * Config-driven bone resolver supporting legacy 7-bone rigs AND
 * full Humanoid / VRM / Mixamo rigs seamlessly with zero hardcoded names.
 */
export class BoneMapper {
  private resolved = new Map<CanonicalBone, THREE.Object3D>();
  private lastApplied = new Map<THREE.Object3D, LastBoneTransform>();
  private hasDedicatedChest = false;
  private hasDedicatedNeck = false;
  private hasDedicatedEyes = false;
  private hasDedicatedJaw = false;

  bind(root: THREE.Object3D, profile: CharacterProfile): void {
    this.resolved.clear();
    this.lastApplied.clear();
    const byName = new Map<string, THREE.Object3D>();
    root.traverse((obj) => {
      if (obj.name && !byName.has(obj.name)) {
        byName.set(obj.name, obj);
      }
    });

    (Object.keys(profile.boneMap) as CanonicalBone[]).forEach((canonical) => {
      const candidates = profile.boneMap[canonical] ?? [];
      for (const name of candidates) {
        const found = byName.get(name);
        if (found) {
          this.resolved.set(canonical, found);
          break;
        }
      }
    });

    this.hasDedicatedChest =
      Boolean(this.resolved.get("chest")) &&
      this.resolved.get("chest") !== this.resolved.get("spine");
    this.hasDedicatedNeck = Boolean(this.resolved.get("neck"));
    this.hasDedicatedEyes = Boolean(
      this.resolved.get("eyeL") && this.resolved.get("eyeR")
    );
    this.hasDedicatedJaw = Boolean(this.resolved.get("jaw"));
  }

  get(bone: CanonicalBone): THREE.Object3D | undefined {
    return this.resolved.get(bone);
  }

  getCapabilities() {
    return {
      boneCount: this.resolved.size,
      hasChest: this.hasDedicatedChest,
      hasNeck: this.hasDedicatedNeck,
      hasEyes: this.hasDedicatedEyes,
      hasJaw: this.hasDedicatedJaw,
    };
  }

  /**
   * Apply additive quaternion rotation & position offsets on top of the current
   * AnimationMixer pose with automatic zero-drift unwinding for unkeyed bones.
   */
  applyAdditiveOffsets(offsets: Partial<Record<CanonicalBone, BoneOffset>>): void {
    // 1. Unwind previous additive delta on any bone NOT overwritten by AnimationMixer
    this.lastApplied.forEach((rec, node) => {
      const dot = Math.abs(node.quaternion.dot(rec.finalQuat));
      if (dot > 0.99999) {
        _invQuat.copy(rec.deltaQuat).invert();
        node.quaternion.multiply(_invQuat);
      }
      if (node.position.distanceToSquared(rec.finalPos) < 1e-10) {
        node.position.sub(rec.deltaPos);
      }
      rec.deltaQuat.identity();
      rec.deltaPos.set(0, 0, 0);
      rec.finalQuat.copy(node.quaternion);
      rec.finalPos.copy(node.position);
    });

    // 2. Apply fresh additive deltas (deduplicated per physical Object3D)
    const touchedNodes = new Set<THREE.Object3D>();
    for (const key in offsets) {
      const canonical = key as CanonicalBone;
      const offset = offsets[canonical];
      if (!offset) continue;

      const node = this.resolved.get(canonical);
      if (!node) continue;

      // Avoid double-applying on shared fallback aliases (e.g. chest === spine)
      if (canonical === "chest" && !this.hasDedicatedChest) continue;
      if (canonical === "hips" && node === this.resolved.get("root")) continue;

      let rec = this.lastApplied.get(node);
      if (!rec) {
        rec = {
          deltaQuat: new THREE.Quaternion(),
          finalQuat: new THREE.Quaternion(),
          deltaPos: new THREE.Vector3(),
          finalPos: new THREE.Vector3(),
        };
        this.lastApplied.set(node, rec);
      }

      const hasRot =
        Math.abs(offset.rx ?? 0) > 1e-5 ||
        Math.abs(offset.ry ?? 0) > 1e-5 ||
        Math.abs(offset.rz ?? 0) > 1e-5;
      if (hasRot) {
        _deltaEuler.set(offset.rx ?? 0, offset.ry ?? 0, offset.rz ?? 0, "XYZ");
        _deltaQuat.setFromEuler(_deltaEuler);
        node.quaternion.multiply(_deltaQuat);
        rec.deltaQuat.multiply(_deltaQuat);
        touchedNodes.add(node);
      }

      const px = offset.px ?? 0;
      const py = offset.py ?? 0;
      const pz = offset.pz ?? 0;
      if (Math.abs(px) > 1e-6 || Math.abs(py) > 1e-6 || Math.abs(pz) > 1e-6) {
        node.position.x += px;
        node.position.y += py;
        node.position.z += pz;
        rec.deltaPos.x += px;
        rec.deltaPos.y += py;
        rec.deltaPos.z += pz;
        touchedNodes.add(node);
      }
    }

    // 3. Record post-additive transforms for next frame's drift guard
    touchedNodes.forEach((node) => {
      const rec = this.lastApplied.get(node)!;
      rec.finalQuat.copy(node.quaternion);
      rec.finalPos.copy(node.position);
    });
  }
}
