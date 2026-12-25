"""
Headless Blender Pipeline for "वैज्ञानिक अंकल" (scientist.glb) & 3D Lab (lab.glb).

Usage:
    blender --background --python tools/build_scientist.py
"""

import json
import math
import os
import struct
from pathlib import Path

import bpy
from mathutils import Euler, Vector

ROOT = Path(__file__).resolve().parent.parent
MODELS_DIR = ROOT / "public" / "models"
SCIENTIST_GLB = MODELS_DIR / "scientist.glb"
LAB_GLB = MODELS_DIR / "lab.glb"

REQUIRED_SHAPE_KEYS = [
    "mouth_closed",
    "mouth_aa",
    "mouth_ee",
    "mouth_oo",
    "mouth_uu",
    "mouth_m",
    "blink",
    "angry",
    "happy",
    "surprised",
]

REQUIRED_CLIPS = [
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
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.render.fps_base = 1.0


def make_mat(name, rgba, roughness=0.55, metallic=0.0, emission=None):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = 0.6
    return mat


def add_mesh(prim_fn, name, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), mat=None, **kwargs):
    prim_fn(location=loc, rotation=rot, **kwargs)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if mat:
        obj.data.materials.append(mat)
    return obj


def build_scientist():
    clear_scene()
    MODELS_DIR.mkdir(parents=True, exist_ok=True)

    # Materials
    m_skin = make_mat("Skin", (0.98, 0.78, 0.62, 1.0), roughness=0.45)
    m_hair = make_mat("WhiteHair", (0.95, 0.96, 0.98, 1.0), roughness=0.75)
    m_coat = make_mat("LabCoat", (0.97, 0.98, 1.0, 1.0), roughness=0.6)
    m_vest = make_mat("Vest", (0.16, 0.32, 0.58, 1.0), roughness=0.65)
    m_tie = make_mat("BowTie", (0.92, 0.18, 0.22, 1.0), roughness=0.4)
    m_pants = make_mat("Pants", (0.2, 0.22, 0.28, 1.0), roughness=0.7)
    m_shoe = make_mat("Shoe", (0.12, 0.08, 0.06, 1.0), roughness=0.35)
    m_glass_frame = make_mat("GlassFrame", (0.06, 0.06, 0.08, 1.0), roughness=0.25, metallic=0.4)
    m_eye_white = make_mat("EyeWhite", (1.0, 1.0, 1.0, 1.0), roughness=0.15)
    m_pupil = make_mat("Pupil", (0.04, 0.04, 0.06, 1.0), roughness=0.1)
    m_mouth = make_mat("Mouth", (0.72, 0.12, 0.22, 1.0), roughness=0.35)
    m_wood = make_mat("PointerWood", (0.65, 0.35, 0.12, 1.0), roughness=0.5)

    parts = []

    # Legs & Shoes
    for side, sx in [("L", -0.13), ("R", 0.13)]:
        parts.append(add_mesh(bpy.ops.mesh.primitive_cylinder_add, f"Leg_{side}", loc=(sx, 0, 0.38), scale=(0.085, 0.085, 0.36), mat=m_pants, vertices=14))
        parts.append(add_mesh(bpy.ops.mesh.primitive_cube_add, f"Shoe_{side}", loc=(sx, -0.05, 0.06), scale=(0.09, 0.14, 0.06), mat=m_shoe))

    # Torso (Vest + Lab Coat + Bowtie)
    parts.append(add_mesh(bpy.ops.mesh.primitive_cylinder_add, "TorsoCoat", loc=(0, 0, 1.06), scale=(0.27, 0.21, 0.38), mat=m_coat, vertices=18))
    parts.append(add_mesh(bpy.ops.mesh.primitive_cylinder_add, "CoatSkirt", loc=(0, 0.02, 0.72), scale=(0.29, 0.22, 0.18), mat=m_coat, vertices=18))
    parts.append(add_mesh(bpy.ops.mesh.primitive_cube_add, "InnerVest", loc=(0, -0.17, 1.12), scale=(0.11, 0.06, 0.24), mat=m_vest))
    parts.append(add_mesh(bpy.ops.mesh.primitive_cube_add, "BowTie", loc=(0, -0.23, 1.37), scale=(0.09, 0.03, 0.04), mat=m_tie))

    # Arms, Hands & Pointer Stick
    parts.append(add_mesh(bpy.ops.mesh.primitive_cylinder_add, "Arm_L", loc=(-0.34, 0, 1.12), rot=(0, 0.2, 0), scale=(0.07, 0.07, 0.26), mat=m_coat, vertices=12))
    parts.append(add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Hand_L", loc=(-0.40, 0, 0.84), scale=(0.075, 0.075, 0.075), mat=m_skin, segments=12, ring_count=8))

    parts.append(add_mesh(bpy.ops.mesh.primitive_cylinder_add, "Arm_R", loc=(0.34, 0, 1.12), rot=(0, -0.2, 0), scale=(0.07, 0.07, 0.26), mat=m_coat, vertices=12))
    parts.append(add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Hand_R", loc=(0.40, 0, 0.84), scale=(0.075, 0.075, 0.075), mat=m_skin, segments=12, ring_count=8))
    parts.append(add_mesh(bpy.ops.mesh.primitive_cylinder_add, "Pointer", loc=(0.56, -0.15, 0.78), rot=(0.4, -1.1, 0), scale=(0.015, 0.015, 0.34), mat=m_wood, vertices=8))

    # Neck
    parts.append(add_mesh(bpy.ops.mesh.primitive_cylinder_add, "Neck", loc=(0, 0, 1.48), scale=(0.09, 0.09, 0.08), mat=m_skin, vertices=12))

    # Head + Expressive Face (we'll add shape keys to the combined character mesh)
    head = add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Head", loc=(0, 0, 1.78), scale=(0.30, 0.29, 0.32), mat=m_skin, segments=24, ring_count=16)
    parts.append(head)

    # Nose (tap target!)
    parts.append(add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Nose", loc=(0, -0.30, 1.76), scale=(0.055, 0.06, 0.05), mat=m_skin, segments=12, ring_count=8))

    # Ears
    parts.append(add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Ear_L", loc=(-0.30, 0, 1.78), scale=(0.06, 0.05, 0.08), mat=m_skin, segments=10, ring_count=8))
    parts.append(add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Ear_R", loc=(0.30, 0, 1.78), scale=(0.06, 0.05, 0.08), mat=m_skin, segments=10, ring_count=8))

    # Wild Einstein-inspired White Hair Tufts
    hair_positions = [
        (-0.30, 0.02, 1.94, 0.14), (0.30, 0.02, 1.94, 0.14),
        (-0.24, 0.08, 2.07, 0.14), (0.24, 0.08, 2.07, 0.14),
        (0.0, 0.10, 2.13, 0.15), (-0.13, 0.06, 2.11, 0.13), (0.13, 0.06, 2.11, 0.13),
        (-0.34, 0.04, 1.82, 0.11), (0.34, 0.04, 1.82, 0.11),
        (0.0, 0.24, 1.86, 0.18),
    ]
    for idx, (hx, hy, hz, hs) in enumerate(hair_positions):
        parts.append(add_mesh(bpy.ops.mesh.primitive_ico_sphere_add, f"Hair_{idx}", loc=(hx, hy, hz), scale=(hs, hs * 0.9, hs * 1.1), mat=m_hair, subdivisions=2))

    # Big Bushy White Mustache
    parts.append(add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Mustache_L", loc=(-0.09, -0.28, 1.67), rot=(0, 0.25, 0), scale=(0.11, 0.05, 0.055), mat=m_hair, segments=12, ring_count=8))
    parts.append(add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Mustache_R", loc=(0.09, -0.28, 1.67), rot=(0, -0.25, 0), scale=(0.11, 0.05, 0.055), mat=m_hair, segments=12, ring_count=8))

    # Expressive Eyes + Thick Glasses + Eyebrows
    for side, ex in [("L", -0.105), ("R", 0.105)]:
        parts.append(add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Eye_{side}", loc=(ex, -0.245, 1.84), scale=(0.065, 0.04, 0.065), mat=m_eye_white, segments=14, ring_count=10))
        parts.append(add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Pupil_{side}", loc=(ex, -0.282, 1.84), scale=(0.03, 0.02, 0.03), mat=m_pupil, segments=10, ring_count=8))
        parts.append(add_mesh(bpy.ops.mesh.primitive_torus_add, f"Glass_{side}", loc=(ex, -0.29, 1.84), rot=(math.pi / 2, 0, 0), scale=(0.085, 0.085, 0.085), mat=m_glass_frame, major_segments=20, minor_segments=8, major_radius=1.0, minor_radius=0.16))
        parts.append(add_mesh(bpy.ops.mesh.primitive_cube_add, f"Brow_{side}", loc=(ex, -0.275, 1.95), scale=(0.075, 0.025, 0.022), mat=m_hair))
    parts.append(add_mesh(bpy.ops.mesh.primitive_cube_add, "GlassBridge", loc=(0, -0.295, 1.84), scale=(0.03, 0.015, 0.015), mat=m_glass_frame))

    # Mouth Mesh (deformed by shape keys!)
    parts.append(add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Mouth", loc=(0, -0.265, 1.59), scale=(0.075, 0.035, 0.03), mat=m_mouth, segments=14, ring_count=10))

    # Join all body parts into one clean low-poly mesh
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = head
    bpy.ops.object.join()
    scientist_mesh = bpy.context.active_object
    scientist_mesh.name = "VaigyanikUncle"

    # Add Shape Keys on the mesh
    scientist_mesh.shape_key_add(name="Basis", from_mix=False)
    for sk_name in REQUIRED_SHAPE_KEYS:
        sk = scientist_mesh.shape_key_add(name=sk_name, from_mix=False)
        for v_idx, v in enumerate(scientist_mesh.data.vertices):
            co = v.co.copy()
            # Mouth region: y < -0.20, 1.53 < z < 1.66, |x| < 0.13
            in_mouth = co.y < -0.20 and 1.53 < co.z < 1.66 and abs(co.x) < 0.13
            # Eye region: y < -0.20, 1.77 < z < 1.91, 0.03 < |x| < 0.18
            in_eye = co.y < -0.20 and 1.77 < co.z < 1.91 and 0.03 < abs(co.x) < 0.18
            # Brow region: y < -0.22, 1.91 < z < 2.00, |x| < 0.20
            in_brow = co.y < -0.22 and 1.91 < co.z < 2.00 and abs(co.x) < 0.20
            # Hair region: z > 1.96
            in_hair = co.z > 1.96

            if sk_name == "mouth_closed" and in_mouth:
                co.z = 1.59 + (co.z - 1.59) * 0.25
            elif sk_name == "mouth_aa" and in_mouth:
                co.z = 1.58 + (co.z - 1.59) * 2.4
                co.x *= 1.15
            elif sk_name == "mouth_ee" and in_mouth:
                co.x *= 1.45
                co.z = 1.59 + (co.z - 1.59) * 0.85
            elif sk_name == "mouth_oo" and in_mouth:
                co.x *= 0.65
                co.z = 1.58 + (co.z - 1.59) * 2.1
                co.y -= 0.025
            elif sk_name == "mouth_uu" and in_mouth:
                co.x *= 0.55
                co.z = 1.59 + (co.z - 1.59) * 1.45
                co.y -= 0.035
            elif sk_name == "mouth_m" and in_mouth:
                co.z = 1.595 + (co.z - 1.59) * 0.2
                co.y += 0.015
            elif sk_name == "blink" and in_eye:
                co.z = 1.84 + (co.z - 1.84) * 0.12
            elif sk_name == "angry":
                if in_brow:
                    co.z -= 0.045 * (1.0 - abs(co.x) * 4.0)
                if in_hair:
                    co.z += 0.08
                    co.x *= 1.12
                if in_mouth:
                    co.z -= 0.02
            elif sk_name == "happy":
                if in_brow:
                    co.z += 0.035
                if in_mouth:
                    co.x *= 1.35
                    co.z += 0.025 * abs(co.x) * 6.0
            elif sk_name == "surprised":
                if in_brow:
                    co.z += 0.06
                if in_mouth:
                    co.z = 1.58 + (co.z - 1.59) * 2.3
                    co.x *= 0.7

            sk.data[v_idx].co = co

    # Build Armature
    bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0))
    arm_obj = bpy.context.active_object
    arm_obj.name = "ScientistRig"
    arm = arm_obj.data
    eb = arm.edit_bones

    # Root / Spine / Head / Arms / Legs
    root = eb[0]
    root.name = "Root"
    root.head = (0, 0, 0.75)
    root.tail = (0, 0, 1.05)

    spine = eb.new("Spine")
    spine.head = (0, 0, 1.05)
    spine.tail = (0, 0, 1.48)
    spine.parent = root

    head_b = eb.new("Head")
    head_b.head = (0, 0, 1.48)
    head_b.tail = (0, 0, 2.05)
    head_b.parent = spine

    arm_l = eb.new("Arm_L")
    arm_l.head = (-0.28, 0, 1.38)
    arm_l.tail = (-0.42, 0, 0.84)
    arm_l.parent = spine

    arm_r = eb.new("Arm_R")
    arm_r.head = (0.28, 0, 1.38)
    arm_r.tail = (0.42, 0, 0.84)
    arm_r.parent = spine

    leg_l = eb.new("Leg_L")
    leg_l.head = (-0.13, 0, 0.75)
    leg_l.tail = (-0.13, 0, 0.06)
    leg_l.parent = root

    leg_r = eb.new("Leg_R")
    leg_r.head = (0.13, 0, 0.75)
    leg_r.tail = (0.13, 0, 0.06)
    leg_r.parent = root

    bpy.ops.object.mode_set(mode="OBJECT")

    # Parent mesh to armature with automatic weights
    bpy.ops.object.select_all(action="DESELECT")
    scientist_mesh.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")

    # Create Animation Clips as Actions + NLA Tracks (30 fps)
    arm_obj.animation_data_create()

    def pose_bone(name, rot_deg=(0, 0, 0), loc=(0, 0, 0)):
        pb = arm_obj.pose.bones[name]
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = Euler([math.radians(a) for a in rot_deg], "XYZ")
        pb.location = Vector(loc)

    def key_all(frame):
        for pb in arm_obj.pose.bones:
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)
            pb.keyframe_insert(data_path="location", frame=frame)

    def reset_pose():
        for pb in arm_obj.pose.bones:
            pb.rotation_mode = "XYZ"
            pb.rotation_euler = (0, 0, 0)
            pb.location = (0, 0, 0)

    def build_action(clip_name, keyframes_fn):
        act = bpy.data.actions.new(name=clip_name)
        arm_obj.animation_data.action = act
        reset_pose()
        keyframes_fn()
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = clip_name
        strip = track.strips.new(clip_name, 1, act)
        strip.name = clip_name
        arm_obj.animation_data.action = None

    def anim_idle():
        key_all(1)
        pose_bone("Spine", (2, 0, 0), (0, 0, 0.02))
        pose_bone("Head", (-2, 4, 0))
        key_all(30)
        reset_pose()
        key_all(60)

    def anim_talking():
        key_all(1)
        pose_bone("Head", (4, -6, 2))
        pose_bone("Arm_R", (-35, 0, -18))
        pose_bone("Arm_L", (-15, 0, 10))
        key_all(12)
        pose_bone("Head", (-3, 7, -2))
        pose_bone("Arm_R", (-55, 0, -25))
        pose_bone("Arm_L", (-25, 0, 15))
        key_all(24)
        reset_pose()
        key_all(36)

    def anim_happy_jump():
        key_all(1)
        pose_bone("Root", (0, 0, 0), (0, 0, -0.06))
        key_all(8)
        pose_bone("Root", (0, 0, 0), (0, 0, 0.34))
        pose_bone("Arm_L", (-130, 0, 35))
        pose_bone("Arm_R", (-130, 0, -35))
        pose_bone("Head", (-12, 0, 0))
        key_all(18)
        reset_pose()
        key_all(30)

    def anim_angry():
        key_all(1)
        pose_bone("Spine", (14, 0, 0))
        pose_bone("Head", (8, -18, 0))
        pose_bone("Arm_L", (-50, 0, 40))
        pose_bone("Arm_R", (-50, 0, -40))
        pose_bone("Leg_R", (-25, 0, 0))
        key_all(8)
        pose_bone("Spine", (16, 0, 0))
        pose_bone("Head", (10, 18, 0))
        pose_bone("Leg_R", (0, 0, 0))
        pose_bone("Leg_L", (-25, 0, 0))
        key_all(16)
        pose_bone("Head", (8, -14, 0))
        pose_bone("Leg_L", (0, 0, 0))
        key_all(24)
        reset_pose()
        key_all(34)

    def anim_counting():
        key_all(1)
        pose_bone("Spine", (0, 0, 16))
        pose_bone("Head", (-6, 18, 0))
        pose_bone("Arm_R", (-95, 0, -30))
        key_all(10)
        pose_bone("Arm_R", (-115, 0, -10))
        key_all(20)
        pose_bone("Arm_R", (-95, 0, -30))
        key_all(30)

    def anim_facepalm():
        key_all(1)
        pose_bone("Head", (18, 0, 0))
        pose_bone("Arm_L", (-125, 0, -28))
        pose_bone("Spine", (8, 0, 0))
        key_all(14)
        pose_bone("Head", (22, -8, 0))
        key_all(28)
        reset_pose()
        key_all(42)

    def anim_celebrate():
        key_all(1)
        pose_bone("Root", (0, 0, 0), (0, 0, 0.25))
        pose_bone("Arm_L", (-145, 0, 25))
        pose_bone("Arm_R", (-145, 0, -25))
        pose_bone("Head", (-10, 12, 0))
        key_all(12)
        pose_bone("Root", (0, 0, 0), (0, 0, 0.05))
        pose_bone("Head", (-10, -12, 0))
        key_all(24)
        pose_bone("Root", (0, 0, 0), (0, 0, 0.28))
        key_all(36)
        reset_pose()
        key_all(48)

    def anim_sneeze():
        key_all(1)
        pose_bone("Head", (-22, 0, 0))
        pose_bone("Spine", (-10, 0, 0))
        key_all(10)
        pose_bone("Head", (34, 0, 0))
        pose_bone("Spine", (18, 0, 0))
        pose_bone("Arm_L", (-60, 0, 25))
        pose_bone("Arm_R", (-60, 0, -25))
        key_all(16)
        reset_pose()
        key_all(32)

    build_action("idle", anim_idle)
    build_action("talking", anim_talking)
    build_action("happy_jump", anim_happy_jump)
    build_action("angry", anim_angry)
    build_action("counting", anim_counting)
    build_action("facepalm", anim_facepalm)
    build_action("celebrate", anim_celebrate)
    build_action("sneeze", anim_sneeze)

    bpy.ops.export_scene.gltf(
        filepath=str(SCIENTIST_GLB),
        export_format="GLB",
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_bake_animation=True,
        export_morph=True,
        export_morph_normal=True,
        export_skins=True,
    )


def build_lab():
    clear_scene()
    m_wood = make_mat("LabWood", (0.52, 0.31, 0.14, 1.0), roughness=0.65)
    m_board = make_mat("BlackboardGreen", (0.06, 0.22, 0.14, 1.0), roughness=0.85)
    m_glass = make_mat("FlaskGlass", (0.75, 0.92, 1.0, 1.0), roughness=0.1, metallic=0.1)
    m_chem_g = make_mat("ChemGreen", (0.1, 0.95, 0.45, 1.0), roughness=0.2, emission=(0.1, 0.95, 0.45, 1.0))
    m_chem_p = make_mat("ChemPurple", (0.72, 0.2, 0.98, 1.0), roughness=0.2, emission=(0.72, 0.2, 0.98, 1.0))
    m_globe = make_mat("GlobeBlue", (0.14, 0.48, 0.88, 1.0), roughness=0.35)
    m_brass = make_mat("Brass", (0.85, 0.65, 0.2, 1.0), roughness=0.3, metallic=0.7)
    m_clock = make_mat("ClockFace", (0.98, 0.97, 0.92, 1.0), roughness=0.4)

    # Lab Table
    add_mesh(bpy.ops.mesh.primitive_cube_add, "LabDeskTop", loc=(1.55, -0.35, 0.72), scale=(0.65, 0.35, 0.05), mat=m_wood)
    for lx, ly in [(1.0, -0.62), (2.1, -0.62), (1.0, -0.08), (2.1, -0.08)]:
        add_mesh(bpy.ops.mesh.primitive_cylinder_add, f"DeskLeg_{lx}_{ly}", loc=(lx, ly, 0.35), scale=(0.04, 0.04, 0.35), mat=m_wood, vertices=8)

    # Bubbling Flasks on Desk
    add_mesh(bpy.ops.mesh.primitive_cone_add, "FlaskGreenBody", loc=(1.25, -0.35, 0.92), scale=(0.14, 0.14, 0.16), mat=m_chem_g, vertices=16)
    add_mesh(bpy.ops.mesh.primitive_cylinder_add, "FlaskGreenNeck", loc=(1.25, -0.35, 1.12), scale=(0.045, 0.045, 0.08), mat=m_glass, vertices=12)

    add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "FlaskPurpleBody", loc=(1.68, -0.32, 0.90), scale=(0.13, 0.13, 0.13), mat=m_chem_p, segments=14, ring_count=10)
    add_mesh(bpy.ops.mesh.primitive_cylinder_add, "FlaskPurpleNeck", loc=(1.68, -0.32, 1.08), scale=(0.04, 0.04, 0.08), mat=m_glass, vertices=12)

    # Rotating Globe Stand on Left Shelf
    add_mesh(bpy.ops.mesh.primitive_cube_add, "LeftDesk", loc=(-1.55, -0.35, 0.72), scale=(0.48, 0.32, 0.05), mat=m_wood)
    add_mesh(bpy.ops.mesh.primitive_cylinder_add, "GlobeBase", loc=(-1.55, -0.35, 0.80), scale=(0.12, 0.12, 0.04), mat=m_brass, vertices=12)
    add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "GlobeSphere", loc=(-1.55, -0.35, 1.05), scale=(0.19, 0.19, 0.19), mat=m_globe, segments=18, ring_count=12)

    # Wall Clock Frame
    add_mesh(bpy.ops.mesh.primitive_cylinder_add, "WallClock", loc=(-1.65, 1.25, 2.35), rot=(math.pi / 2, 0, 0), scale=(0.26, 0.26, 0.04), mat=m_clock, vertices=20)
    add_mesh(bpy.ops.mesh.primitive_torus_add, "WallClockRim", loc=(-1.65, 1.21, 2.35), rot=(math.pi / 2, 0, 0), scale=(0.27, 0.27, 0.27), mat=m_brass, major_segments=20, minor_segments=8, major_radius=1.0, minor_radius=0.1)

    # Blackboard Frame
    add_mesh(bpy.ops.mesh.primitive_cube_add, "BlackboardFrame", loc=(0, 1.35, 1.65), scale=(1.55, 0.05, 0.88), mat=m_wood)
    add_mesh(bpy.ops.mesh.primitive_cube_add, "BlackboardSurface", loc=(0, 1.29, 1.65), scale=(1.44, 0.02, 0.78), mat=m_board)

    bpy.ops.export_scene.gltf(
        filepath=str(LAB_GLB),
        export_format="GLB",
    )


def verify_glb(glb_path: Path):
    if not glb_path.exists():
        raise RuntimeError(f"GLB not found: {glb_path}")
    size_mb = glb_path.stat().st_size / (1024 * 1024)
    if size_mb >= 5.0:
        raise RuntimeError(f"GLB too large ({size_mb:.2f} MB >= 5 MB limit)")

    raw = glb_path.read_bytes()
    magic, version, length = struct.unpack_from("<4sII", raw, 0)
    if magic != b"glTF":
        raise RuntimeError("Invalid GLB magic header")
    chunk_len, chunk_type = struct.unpack_from("<I4s", raw, 12)
    gltf = json.loads(raw[20 : 20 + chunk_len].decode("utf-8"))

    anim_names = {a.get("name") for a in gltf.get("animations", [])}
    missing_anims = [c for c in REQUIRED_CLIPS if c not in anim_names]
    if missing_anims:
        raise RuntimeError(f"Missing required animation clips in GLB: {missing_anims} (found: {sorted(anim_names)})")

    target_names = set()
    for mesh in gltf.get("meshes", []):
        extras = mesh.get("extras", {})
        for tn in extras.get("targetNames", []):
            target_names.add(tn)
    missing_keys = [k for k in REQUIRED_SHAPE_KEYS if k not in target_names]
    if missing_keys:
        raise RuntimeError(f"Missing required shape keys in GLB: {missing_keys} (found: {sorted(target_names)})")

    print(
        f"VERIFIED {glb_path.name}: {size_mb:.2f} MB | "
        f"{len(anim_names)} clips | {len(target_names)} shape keys"
    )


if __name__ == "__main__":
    build_scientist()
    verify_glb(SCIENTIST_GLB)
    build_lab()
    print(f"VERIFIED {LAB_GLB.name}: {LAB_GLB.stat().st_size / 1024:.1f} KB")
