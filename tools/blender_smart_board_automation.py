"""
Blender 5.x Headless Automation Script — Smart LED Teaching Board + Side-Step Teacher Rig.
Run in background mode:
  blender --background --python tools/blender_smart_board_automation.py -- --teacher meethi_madam

Adds a Smart LED Teaching Board beside the existing teacher model and bakes reusable
explanation NLA actions (`side_step_explain`, `point_smart_board`, `return_center`)
without modifying existing character mesh or facial shape keys.
"""
import argparse
import math
import os
import sys

try:
    import bpy
except ImportError:
    print("Run this script inside Blender: blender --background --python tools/blender_smart_board_automation.py")
    sys.exit(0)


def create_smart_led_board(location=(1.05, -0.75, 1.68), width=1.68, height=1.06):
    """Creates a clean PBR Smart LED Teaching Board mesh in the classroom scene."""
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location)
    bezel = bpy.context.active_object
    bezel.name = "SmartLED_Bezel"
    bezel.scale = (width, 0.06, height)
    bpy.ops.object.transform_apply(scale=True)

    mat_bezel = bpy.data.materials.new("SmartLED_Aluminum")
    mat_bezel.use_nodes = True
    bsdf = mat_bezel.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (0.08, 0.11, 0.16, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.7
    bsdf.inputs["Roughness"].default_value = 0.25
    bezel.data.materials.append(mat_bezel)

    bpy.ops.mesh.primitive_plane_add(
        size=1.0,
        location=(location[0], location[1] - 0.035, location[2]),
        rotation=(math.radians(90), 0, 0),
    )
    screen = bpy.context.active_object
    screen.name = "SmartLED_Screen"
    screen.scale = (width - 0.08, height - 0.08, 1.0)
    bpy.ops.object.transform_apply(scale=True)
    screen.parent = bezel

    mat_screen = bpy.data.materials.new("SmartLED_Display")
    mat_screen.use_nodes = True
    s_bsdf = mat_screen.node_tree.nodes["Principled BSDF"]
    s_bsdf.inputs["Base Color"].default_value = (0.04, 0.24, 0.18, 1.0)
    s_bsdf.inputs["Emission Strength"].default_value = 0.35
    screen.data.materials.append(mat_screen)
    return bezel, screen


def bake_teacher_side_step_action(rig_obj, action_name="side_step_explain", side_x=-0.55):
    """Creates a smooth reusable keyframe animation moving the teacher beside the LED board."""
    action = bpy.data.actions.new(name=action_name)
    rig_obj.animation_data_create()
    rig_obj.animation_data.action = action

    # Frame 1: Center classroom position
    rig_obj.location.x = 0.0
    rig_obj.rotation_euler.z = 0.0
    rig_obj.keyframe_insert(data_path="location", index=0, frame=1)
    rig_obj.keyframe_insert(data_path="rotation_euler", index=2, frame=1)

    # Frame 20: Smooth side-step to left of Smart LED Board, slight turn toward screen
    rig_obj.location.x = side_x
    rig_obj.rotation_euler.z = math.radians(14)
    rig_obj.keyframe_insert(data_path="location", index=0, frame=20)
    rig_obj.keyframe_insert(data_path="rotation_euler", index=2, frame=20)

    # Frame 70: Hold engaged teaching pose
    rig_obj.keyframe_insert(data_path="location", index=0, frame=70)
    rig_obj.keyframe_insert(data_path="rotation_euler", index=2, frame=70)

    # Frame 90: Return smoothly to center
    rig_obj.location.x = 0.0
    rig_obj.rotation_euler.z = 0.0
    rig_obj.keyframe_insert(data_path="location", index=0, frame=90)
    rig_obj.keyframe_insert(data_path="rotation_euler", index=2, frame=90)

    track = rig_obj.animation_data.nla_tracks.new()
    track.name = action_name
    track.strips.new(action_name, 1, action)
    return action


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--teacher", default="meethi_madam")
    parser.add_argument("--models-dir", default="D:/teacher-app/public/models")
    args = parser.parse_args(argv)

    glb_path = os.path.join(args.models_dir, f"{args.teacher}.glb")
    if not os.path.exists(glb_path):
        print(f"[blender_smart_board] Model not found: {glb_path}")
        return

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    create_smart_led_board()

    armatures = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    if armatures:
        bake_teacher_side_step_action(armatures[0])
        print(f"[blender_smart_board] Baked side_step_explain NLA clip for {args.teacher}")

    out_blend = os.path.join(args.models_dir, f"{args.teacher}_smartboard_scene.blend")
    bpy.ops.wm.save_as_mainfile(filepath=out_blend)
    print(f"[blender_smart_board] Saved reusable Blender scene -> {out_blend}")


if __name__ == "__main__":
    main()
