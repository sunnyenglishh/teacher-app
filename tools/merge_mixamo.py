"""
Mixamo FBX -> Single Baked GLB Merger for "वैज्ञानिक अंकल" (scientist.glb)

How to use:
1. Download your rigged character + smooth animations from https://www.mixamo.com
   as FBX Binary (.fbx) files (With Skin for idle.fbx; Without Skin for the rest).
2. Put them in D:/teacher-app/tools/mixamo/ named:
      idle.fbx
      talking.fbx
      happy_jump.fbx
      angry.fbx
      counting.fbx
      facepalm.fbx
      celebrate.fbx
      sneeze.fbx
3. Run:
      D:/Blender/blender.exe --background --python D:/teacher-app/tools/merge_mixamo.py

Output:
   D:/teacher-app/public/models/scientist.glb (30 fps baked NLA tracks, ready for LabScene3D)
"""

import os
from pathlib import Path
import bpy

ROOT = Path(__file__).resolve().parent.parent
MIXAMO_DIR = ROOT / "tools" / "mixamo"
OUT_GLB = ROOT / "public" / "models" / "scientist.glb"

CLIP_NAMES = [
    "idle",
    "talking",
    "happy_jump",
    "angry",
    "counting",
    "facepalm",
    "celebrate",
    "sneeze",
]


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30
    bpy.context.scene.render.fps_base = 1.0


def find_armature(objs):
    for obj in objs:
        if obj.type == "ARMATURE":
            return obj
    return None


def main():
    MIXAMO_DIR.mkdir(parents=True, exist_ok=True)
    fbx_files = {name: MIXAMO_DIR / f"{name}.fbx" for name in CLIP_NAMES if (MIXAMO_DIR / f"{name}.fbx").exists()}

    if not fbx_files:
        raise SystemExit(
            f"No Mixamo .fbx files found in {MIXAMO_DIR}.\n"
            f"Drop at least idle.fbx (With Skin) and any of {CLIP_NAMES} into {MIXAMO_DIR} and re-run."
        )

    clear_scene()

    # Import base character + first clip (prefer idle.fbx)
    base_name = "idle" if "idle" in fbx_files else next(iter(fbx_files))
    print(f"Importing base Mixamo character from {fbx_files[base_name].name} ...")
    bpy.ops.import_scene.fbx(filepath=str(fbx_files[base_name]), automatic_bone_orientation=True)

    base_arm = find_armature(bpy.context.scene.objects)
    if not base_arm:
        raise RuntimeError(f"No Armature found inside {fbx_files[base_name].name}")

    base_arm.animation_data_create()
    if base_arm.animation_data.action:
        act = base_arm.animation_data.action
        act.name = base_name
        track = base_arm.animation_data.nla_tracks.new()
        track.name = base_name
        track.strips.new(base_name, int(act.frame_range[0]), act)
        base_arm.animation_data.action = None
        print(f"  Attached base clip: {base_name}")

    # Import remaining Mixamo animation FBX files and transfer their Actions to base_arm
    for clip_name, fbx_path in fbx_files.items():
        if clip_name == base_name:
            continue

        before = set(bpy.data.objects)
        before_actions = set(bpy.data.actions)

        bpy.ops.import_scene.fbx(filepath=str(fbx_path), automatic_bone_orientation=True)

        new_objs = set(bpy.data.objects) - before
        new_actions = list(set(bpy.data.actions) - before_actions)

        if new_actions:
            act = new_actions[0]
            act.name = clip_name
            track = base_arm.animation_data.nla_tracks.new()
            track.name = clip_name
            track.strips.new(clip_name, int(act.frame_range[0]), act)
            print(f"  Merged clip: {clip_name} (frames {int(act.frame_range[0])}..{int(act.frame_range[1])})")

        # Remove imported temporary rig/meshes
        for obj in new_objs:
            bpy.data.objects.remove(obj, do_unlink=True)

    OUT_GLB.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format="GLB",
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_bake_animation=True,
        export_morph=True,
        export_skins=True,
    )
    size_mb = OUT_GLB.stat().st_size / (1024 * 1024)
    print(f"SUCCESS: Exported {OUT_GLB} ({size_mb:.2f} MB) with {len(fbx_files)} Mixamo clips!")


if __name__ == "__main__":
    main()
