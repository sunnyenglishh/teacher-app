#!/usr/bin/env python3
"""
Offline Blender 4.x / 5.x non-destructive enhancement pipeline for the 3 cartoon teachers.

Reads original read-only GLBs from:
    public/models/scientist.glb
    public/models/aryabhata.glb
    public/models/danda_sir.glb

Writes enhanced GLBs (preserving cartoon identity, all 7 bones, 16 morph targets/shape keys,
and all 8 animation clips) to:
    public/models/enhanced/scientist_v2.glb
    public/models/enhanced/aryabhata_v2.glb
    public/models/enhanced/danda_sir_v2.glb

Run from repo root:
    blender --background --python tools/blender/enhance_teachers.py
Optional filter:
    blender --background --python tools/blender/enhance_teachers.py -- --only danda_sir
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

try:
    import bpy  # type: ignore
except ImportError:
    print("ERROR: Run this script inside Blender: blender --background --python tools/blender/enhance_teachers.py")
    sys.exit(1)


ROOT = Path(__file__).resolve().parents[2]
SRC_DIR = ROOT / "public" / "models"
OUT_DIR = SRC_DIR / "enhanced"

TEACHER_PRESETS = {
    "scientist": {
        "skin_roughness": 0.50,
        "skin_subsurface": 0.14,
        "fabric_roughness": 0.78,
        "fabric_sheen": 0.25,
        "hair_roughness": 0.52,
        "hair_coat": 0.18,
        "glass_metalness": 0.88,
        "glass_roughness": 0.12,
        "metal_luster": 0.65,
    },
    "aryabhata": {
        "skin_roughness": 0.53,
        "skin_subsurface": 0.16,
        "fabric_roughness": 0.86,
        "fabric_sheen": 0.35,
        "hair_roughness": 0.50,
        "hair_coat": 0.14,
        "glass_metalness": 0.78,
        "glass_roughness": 0.18,
        "metal_luster": 0.82,
    },
    "danda_sir": {
        "skin_roughness": 0.51,
        "skin_subsurface": 0.14,
        "fabric_roughness": 0.82,
        "fabric_sheen": 0.30,
        "hair_roughness": 0.48,
        "hair_coat": 0.20,
        "glass_metalness": 0.90,
        "glass_roughness": 0.13,
        "metal_luster": 0.78,
    },
}


def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_bsdf_input(bsdf, names: list[str], value) -> None:
    for name in names:
        sock = bsdf.inputs.get(name)
        if sock is not None:
            sock.default_value = value
            return


def polish_materials(teacher_id: str) -> int:
    preset = TEACHER_PRESETS[teacher_id]
    touched = 0

    for mat in bpy.data.materials:
        if not mat.use_nodes or not mat.node_tree:
            continue
        bsdf = next(
            (n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"),
            None,
        )
        if bsdf is None:
            continue

        name = mat.name
        if name in ("Skin", "Cheek"):
            set_bsdf_input(bsdf, ["Roughness"], preset["skin_roughness"])
            set_bsdf_input(bsdf, ["Metallic"], 0.0)
            set_bsdf_input(bsdf, ["Specular IOR Level", "Specular"], 0.42)
            # Keep glTF export clean; Blender Principled subsurface preview for offline renders
            set_bsdf_input(bsdf, ["Subsurface Weight", "Subsurface"], preset["skin_subsurface"])
        elif name in ("EyeWhite", "Iris", "Pupil"):
            rough = 0.06 if name == "EyeWhite" else (0.08 if name == "Iris" else 0.04)
            set_bsdf_input(bsdf, ["Roughness"], rough)
            set_bsdf_input(bsdf, ["Metallic"], 0.0)
            set_bsdf_input(bsdf, ["Coat Weight", "Clearcoat"], 1.0)
            set_bsdf_input(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.025)
        elif name in ("Lips", "Tongue", "Teeth"):
            set_bsdf_input(bsdf, ["Roughness"], 0.13 if name == "Teeth" else 0.25)
            set_bsdf_input(bsdf, ["Coat Weight", "Clearcoat"], 0.58 if name == "Teeth" else 0.44)
            set_bsdf_input(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.16)
        elif name == "MouthCavity":
            set_bsdf_input(bsdf, ["Roughness"], 0.96)
            set_bsdf_input(bsdf, ["Metallic"], 0.0)
        elif name in ("GlassFrame", "GoldTrim", "Button"):
            if name == "GlassFrame":
                set_bsdf_input(bsdf, ["Metallic"], preset["glass_metalness"])
                set_bsdf_input(bsdf, ["Roughness"], preset["glass_roughness"])
            else:
                set_bsdf_input(bsdf, ["Metallic"], preset["metal_luster"])
                set_bsdf_input(bsdf, ["Roughness"], 0.20)
        elif name == "PointerWood":
            set_bsdf_input(bsdf, ["Roughness"], 0.36)
            set_bsdf_input(bsdf, ["Coat Weight", "Clearcoat"], 0.38)
            set_bsdf_input(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.24)
        elif name == "BowTie":
            set_bsdf_input(bsdf, ["Roughness"], 0.34)
            set_bsdf_input(bsdf, ["Coat Weight", "Clearcoat"], 0.28)
            set_bsdf_input(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.30)
        elif name in ("ScholarHair", "DarkHair", "WhiteHair"):
            set_bsdf_input(bsdf, ["Roughness"], preset["hair_roughness"])
            set_bsdf_input(bsdf, ["Coat Weight", "Clearcoat"], preset["hair_coat"])
            set_bsdf_input(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.38)
        elif name in ("Shoe", "Sandal"):
            set_bsdf_input(bsdf, ["Roughness"], 0.22 if name == "Shoe" else 0.52)
            set_bsdf_input(bsdf, ["Coat Weight", "Clearcoat"], 0.55 if name == "Shoe" else 0.08)
        else:
            set_bsdf_input(bsdf, ["Roughness"], preset["fabric_roughness"])
            set_bsdf_input(bsdf, ["Sheen Weight", "Sheen"], preset["fabric_sheen"])

        touched += 1

    return touched


def apply_safe_shading() -> tuple[int, int]:
    """
    Sets smooth shading while keeping shape keys (morph targets) and armature weights intact.
    Avoids destructive modifier application so all 16 facial morphs survive export.
    """
    mesh_count = 0
    shape_key_total = 0

    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        mesh_count += 1
        mesh = obj.data
        has_shape_keys = bool(mesh.shape_keys and len(mesh.shape_keys.key_blocks) > 1)
        if has_shape_keys:
            shape_key_total += len(mesh.shape_keys.key_blocks) - 1

        # Smooth polygon normals non-destructively (keeps cartoon silhouette & morphs clean)
        for poly in mesh.polygons:
            poly.use_smooth = True

        # Only add WeightedNormal modifier when mesh has NO shape keys (glTF exporter skips/warns otherwise)
        if not has_shape_keys and "WeightedNormal" not in obj.modifiers:
            mod = obj.modifiers.new(name="WeightedNormal", type="WEIGHTED_NORMAL")
            mod.keep_sharp = True

    return mesh_count, shape_key_total


def process_teacher(teacher_id: str) -> None:
    src_path = SRC_DIR / f"{teacher_id}.glb"
    out_path = OUT_DIR / f"{teacher_id}_v2.glb"

    if not src_path.exists():
        raise FileNotFoundError(f"Source GLB not found: {src_path}")

    clear_scene()
    bpy.ops.import_scene.gltf(filepath=str(src_path))

    armatures = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    bone_count = sum(len(a.data.bones) for a in armatures)
    action_count = len(bpy.data.actions)

    mesh_count, morph_count = apply_safe_shading()
    mat_count = polish_materials(teacher_id)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    export_kwargs = {
        "filepath": str(out_path),
        "export_format": "GLB",
        "export_yup": True,
        "export_apply": False,  # CRITICAL: keep shape keys (morph targets) & armature modifiers intact
        "export_morph": True,
        "export_morph_normal": True,
        "export_skins": True,
        "export_animations": True,
        "export_materials": "EXPORT",
    }
    bpy.ops.export_scene.gltf(**export_kwargs)

    size_mb = os.path.getsize(out_path) / (1024 * 1024)
    print(
        f"[OK] {teacher_id}: saved {out_path.relative_to(ROOT)} ({size_mb:.2f} MB) | "
        f"meshes={mesh_count} | mats={mat_count} | bones={bone_count} | "
        f"morph_keys={morph_count} | actions={action_count}"
    )


def parse_args() -> argparse.Namespace:
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    else:
        argv = []
    parser = argparse.ArgumentParser(description="Enhance cartoon teacher GLB assets non-destructively.")
    parser.add_argument(
        "--only",
        choices=list(TEACHER_PRESETS.keys()),
        help="Enhance a single teacher instead of all three.",
    )
    return parser.parse_args(argv)


def main() -> None:
    args = parse_args()
    targets = [args.only] if args.only else list(TEACHER_PRESETS.keys())
    for teacher_id in targets:
        process_teacher(teacher_id)


if __name__ == "__main__":
    main()
