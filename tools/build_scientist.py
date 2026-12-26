"""
Headless Blender Pipeline for Smooth Pixar-Styled "वैज्ञानिक अंकल" (scientist.glb) & 3D Lab (lab.glb).

Usage:
    D:/Blender/blender.exe --background --python tools/build_scientist.py
"""

import json
import math
import struct
from pathlib import Path

import bpy
from mathutils import Euler, Vector

ROOT = Path(__file__).resolve().parent.parent
MODELS_DIR = ROOT / "public" / "models"
SCIENTIST_GLB = MODELS_DIR / "scientist.glb"
LAB_GLB = MODELS_DIR / "lab.glb"

REQUIRED_SHAPE_KEYS = [
    "A",
    "B",
    "C",
    "D",
    "E",
    "F",
    "G",
    "H",
    "X",
    "blink",
    "look_left",
    "look_right",
    "look_up",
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


def make_mat(name, rgba, roughness=0.45, metallic=0.0, coat=0.0, emission=None):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if coat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emission:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = 0.75
    return mat


def add_smooth_mesh(
    prim_fn,
    name,
    loc=(0, 0, 0),
    rot=(0, 0, 0),
    scale=(1, 1, 1),
    mat=None,
    subsurf=1,
    **kwargs,
):
    prim_fn(location=loc, rotation=rot, **kwargs)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if subsurf > 0:
        mod = obj.modifiers.new(name="Subsurf", type="SUBSURF")
        mod.levels = subsurf
        mod.render_levels = subsurf
        bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.shade_smooth()
    if mat:
        obj.data.materials.append(mat)
    return obj


def build_scientist():
    clear_scene()
    MODELS_DIR.mkdir(parents=True, exist_ok=True)

    # Rich Pixar-inspired PBR Materials
    m_skin = make_mat("Skin", (0.97, 0.75, 0.59, 1.0), roughness=0.38, coat=0.08)
    m_cheek = make_mat("Cheek", (0.96, 0.58, 0.52, 1.0), roughness=0.45)
    m_hair = make_mat("WhiteHair", (0.96, 0.97, 0.99, 1.0), roughness=0.62)
    m_coat = make_mat("LabCoat", (0.97, 0.98, 1.0, 1.0), roughness=0.52)
    m_vest = make_mat("Vest", (0.14, 0.34, 0.68, 1.0), roughness=0.55)
    m_tie = make_mat("BowTie", (0.92, 0.16, 0.24, 1.0), roughness=0.32, coat=0.2)
    m_pants = make_mat("Pants", (0.16, 0.19, 0.27, 1.0), roughness=0.65)
    m_shoe = make_mat("Shoe", (0.12, 0.07, 0.05, 1.0), roughness=0.25, coat=0.35)
    m_glass_frame = make_mat("GlassFrame", (0.08, 0.08, 0.11, 1.0), roughness=0.18, metallic=0.65)
    m_eye_white = make_mat("EyeWhite", (1.0, 1.0, 1.0, 1.0), roughness=0.08, coat=0.6)
    m_iris = make_mat("Iris", (0.28, 0.16, 0.08, 1.0), roughness=0.12, coat=0.7)
    m_pupil = make_mat("Pupil", (0.02, 0.02, 0.04, 1.0), roughness=0.05, coat=0.8)
    m_catchlight = make_mat("Catchlight", (1.0, 1.0, 1.0, 1.0), roughness=0.0, emission=(1, 1, 1, 1))
    m_mouth = make_mat("MouthCavity", (0.22, 0.03, 0.06, 1.0), roughness=0.4)
    m_lip = make_mat("Lips", (0.86, 0.36, 0.38, 1.0), roughness=0.25, coat=0.35)
    m_teeth = make_mat("Teeth", (0.99, 0.99, 1.0, 1.0), roughness=0.12, coat=0.5)
    m_tongue = make_mat("Tongue", (0.95, 0.38, 0.48, 1.0), roughness=0.28, coat=0.4)
    m_wood = make_mat("PointerWood", (0.62, 0.34, 0.12, 1.0), roughness=0.42)
    m_button = make_mat("Button", (0.2, 0.22, 0.28, 1.0), roughness=0.3)

    parts = []

    # Smooth Rounded Legs & Chunky Pixar Shoes
    part_bones = []
    def reg(obj, bone_name):
        parts.append(obj)
        part_bones.append((obj, bone_name))
        return obj

    for side, sx in [("L", -0.13), ("R", 0.13)]:
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_cylinder_add, f"Leg_{side}", loc=(sx, 0, 0.39), scale=(0.082, 0.082, 0.35), mat=m_pants, subsurf=1, vertices=16), f"Leg_{side}")
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Shoe_{side}", loc=(sx, -0.055, 0.07), scale=(0.095, 0.155, 0.07), mat=m_shoe, subsurf=1, segments=16, ring_count=10), f"Leg_{side}")

    # Tailored Smooth Torso + Lab Coat + Lapels + Vest + Bowtie
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "TorsoCoat", loc=(0, 0, 1.06), scale=(0.28, 0.22, 0.42), mat=m_coat, subsurf=1, segments=20, ring_count=14), "Spine")
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_cylinder_add, "CoatSkirt", loc=(0, 0.01, 0.72), scale=(0.28, 0.21, 0.18), mat=m_coat, subsurf=1, vertices=20), "Root")
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "InnerVest", loc=(0, -0.17, 1.12), scale=(0.12, 0.08, 0.25), mat=m_vest, subsurf=1, segments=16, ring_count=10), "Spine")
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Bow_L", loc=(-0.06, -0.23, 1.38), rot=(0, 0.2, 0), scale=(0.065, 0.028, 0.042), mat=m_tie, subsurf=1, segments=12, ring_count=8), "Spine")
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Bow_R", loc=(0.06, -0.23, 1.38), rot=(0, -0.2, 0), scale=(0.065, 0.028, 0.042), mat=m_tie, subsurf=1, segments=12, ring_count=8), "Spine")
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Bow_C", loc=(0, -0.24, 1.38), scale=(0.032, 0.03, 0.032), mat=m_tie, subsurf=1, segments=10, ring_count=8), "Spine")
    for bz in [1.14, 0.98]:
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Btn_{bz}", loc=(0.08, -0.22, bz), scale=(0.022, 0.015, 0.022), mat=m_button, subsurf=0, segments=10, ring_count=8), "Spine")

    # Rounded Shoulders (ball joints overlap sleeves cleanly -> zero tearing!), Smooth Sleeves, Hands & Pointer
    for side, sx, rot_y in [("L", -0.32, 0.22), ("R", 0.32, -0.22)]:
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Shoulder_{side}", loc=(sx * 0.85, 0, 1.34), scale=(0.11, 0.11, 0.11), mat=m_coat, subsurf=1, segments=14, ring_count=10), f"Arm_{side}")
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_cylinder_add, f"Arm_{side}", loc=(sx * 1.05, 0, 1.11), rot=(0, rot_y, 0), scale=(0.072, 0.072, 0.26), mat=m_coat, subsurf=1, vertices=14), f"Arm_{side}")
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Hand_{side}", loc=(sx * 1.24, 0, 0.83), scale=(0.078, 0.078, 0.078), mat=m_skin, subsurf=1, segments=14, ring_count=10), f"Arm_{side}")

    reg(add_smooth_mesh(bpy.ops.mesh.primitive_cylinder_add, "Pointer", loc=(0.56, -0.15, 0.78), rot=(0.4, -1.1, 0), scale=(0.014, 0.014, 0.35), mat=m_wood, subsurf=0, vertices=10), "Arm_R")

    # Smooth Neck
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_cylinder_add, "Neck", loc=(0, 0, 1.48), scale=(0.095, 0.095, 0.10), mat=m_skin, subsurf=1, vertices=16), "Spine")

    # Smooth Pixar-proportioned Head + Soft Cheeks + Cute Nose + Ears
    head = reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Head", loc=(0, 0, 1.79), scale=(0.31, 0.29, 0.33), mat=m_skin, subsurf=1, segments=24, ring_count=16), "Head")
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Nose", loc=(0, -0.305, 1.76), scale=(0.056, 0.062, 0.052), mat=m_skin, subsurf=1, segments=14, ring_count=10), "Head")
    for side, sx in [("L", -0.18), ("R", 0.18)]:
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Cheek_{side}", loc=(sx, -0.225, 1.72), scale=(0.068, 0.035, 0.052), mat=m_cheek, subsurf=1, segments=12, ring_count=8), "Head")
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Ear_L", loc=(-0.305, 0, 1.78), scale=(0.062, 0.05, 0.082), mat=m_skin, subsurf=1, segments=12, ring_count=8), "Head")
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Ear_R", loc=(0.305, 0, 1.78), scale=(0.062, 0.05, 0.082), mat=m_skin, subsurf=1, segments=12, ring_count=8), "Head")

    # Fluffy Smooth Pixar Cloud-Like White Hair Curls
    hair_curls = [
        (-0.31, 0.02, 1.94, 0.145), (0.31, 0.02, 1.94, 0.145),
        (-0.25, 0.07, 2.08, 0.145), (0.25, 0.07, 2.08, 0.145),
        (0.0, 0.09, 2.15, 0.155), (-0.13, 0.05, 2.13, 0.135), (0.13, 0.05, 2.13, 0.135),
        (-0.35, 0.03, 1.82, 0.115), (0.35, 0.03, 1.82, 0.115),
        (0.0, 0.22, 1.88, 0.21), (-0.18, 0.18, 1.96, 0.16), (0.18, 0.18, 1.96, 0.16),
    ]
    for idx, (hx, hy, hz, hs) in enumerate(hair_curls):
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Hair_{idx}", loc=(hx, hy, hz), scale=(hs, hs * 0.92, hs * 1.06), mat=m_hair, subsurf=1, segments=14, ring_count=10), "Head")

    # Fluffy Curved Bushy White Mustache
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Mustache_L", loc=(-0.095, -0.285, 1.675), rot=(0, 0.22, 0.12), scale=(0.115, 0.055, 0.056), mat=m_hair, subsurf=1, segments=14, ring_count=10), "Head")
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Mustache_R", loc=(0.095, -0.285, 1.675), rot=(0, -0.22, -0.12), scale=(0.115, 0.055, 0.056), mat=m_hair, subsurf=1, segments=14, ring_count=10), "Head")

    # Expressive Pixar Layered Eyes + Real 3D Eyelids + Glasses + Soft Brows
    iris_objs = []
    eyelid_objs = []
    brow_objs = []
    cheek_objs = []
    for side, ex in [("L", -0.105), ("R", 0.105)]:
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Eye_{side}", loc=(ex, -0.245, 1.84), scale=(0.068, 0.044, 0.072), mat=m_eye_white, subsurf=1, segments=16, ring_count=12), "Head")
        iris_objs.append(reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Iris_{side}", loc=(ex, -0.278, 1.84), scale=(0.042, 0.022, 0.044), mat=m_iris, subsurf=1, segments=14, ring_count=10), "Head"))
        iris_objs.append(reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Pupil_{side}", loc=(ex, -0.292, 1.84), scale=(0.024, 0.015, 0.026), mat=m_pupil, subsurf=0, segments=12, ring_count=8), "Head"))
        iris_objs.append(reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Sparkle_{side}", loc=(ex + 0.016, -0.302, 1.858), scale=(0.011, 0.008, 0.011), mat=m_catchlight, subsurf=0, segments=8, ring_count=6), "Head"))
        # Real 3D Skin-Colored Upper Eyelid tucked just above eye in Basis (slides down to close eye on blink!)
        eyelid_objs.append(reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Eyelid_{side}", loc=(ex, -0.272, 1.912), scale=(0.072, 0.048, 0.014), mat=m_skin, subsurf=1, segments=14, ring_count=8), "Head"))
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_torus_add, f"Glass_{side}", loc=(ex, -0.30, 1.84), rot=(math.pi / 2, 0, 0), scale=(0.088, 0.088, 0.088), mat=m_glass_frame, subsurf=0, major_segments=28, minor_segments=12, major_radius=1.0, minor_radius=0.14), "Head")
        brow_objs.append(reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Brow_{side}", loc=(ex, -0.28, 1.955), scale=(0.082, 0.028, 0.026), mat=m_hair, subsurf=1, segments=12, ring_count=8), "Head"))
    for o in iris_objs:
        vg = o.vertex_groups.new(name="_tag_Iris"); vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
    for o in eyelid_objs:
        vg = o.vertex_groups.new(name="_tag_Eyelid"); vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
    for o in brow_objs:
        vg = o.vertex_groups.new(name="_tag_Brow"); vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")

    reg(add_smooth_mesh(bpy.ops.mesh.primitive_cylinder_add, "GlassBridge", loc=(0, -0.305, 1.84), rot=(0, math.pi / 2, 0), scale=(0.014, 0.014, 0.035), mat=m_glass_frame, subsurf=0, vertices=10), "Head")

    def sculpt_realistic_lip(obj, is_upper=True):
        for v in obj.data.vertices:
            x = v.co.x
            ax = abs(x)
            v.co.y += (x * x) * 2.4
            taper = max(0.32, 1.0 - (ax / 0.095) ** 2)
            if is_upper:
                bow = -0.004 * math.exp(-((x / 0.016) ** 2)) + 0.005 * math.exp(-(((ax - 0.025) / 0.018) ** 2))
                v.co.z = v.co.z * taper + bow
            else:
                fullness = 0.004 * math.exp(-((x / 0.042) ** 2))
                v.co.z = v.co.z * taper - fullness

    u_lip = reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "UpperLip", loc=(0, -0.304, 1.601), scale=(0.084, 0.018, 0.013), mat=m_lip, subsurf=1, segments=20, ring_count=10), "Head")
    l_lip = reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "LowerLip", loc=(0, -0.304, 1.589), scale=(0.080, 0.020, 0.014), mat=m_lip, subsurf=1, segments=20, ring_count=10), "Head")
    sculpt_realistic_lip(u_lip, True)
    sculpt_realistic_lip(l_lip, False)

    # Real 3D Layered Cartoon Mouth: BASIS = COMPLETELY CLOSED MOUTH!
    # Cavity, Teeth & Tongue are tucked cleanly behind closed lips in Basis (visible ONLY when opening!)
    mouth_parts = [
        ("MouthCavity", reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "MouthCavity", loc=(0, -0.245, 1.595), scale=(0.072, 0.025, 0.008), mat=m_mouth, subsurf=1, segments=16, ring_count=10), "Head")),
        ("UpperTeeth", reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "UpperTeeth", loc=(0, -0.252, 1.600), scale=(0.062, 0.018, 0.014), mat=m_teeth, subsurf=1, segments=14, ring_count=8), "Head")),
        ("Tongue", reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Tongue", loc=(0, -0.252, 1.588), scale=(0.052, 0.022, 0.012), mat=m_tongue, subsurf=1, segments=14, ring_count=8), "Head")),
        ("UpperLip", u_lip),
        ("LowerLip", l_lip),
    ]
    for tag, m_obj in mouth_parts:
        tvg = m_obj.vertex_groups.new(name=f"_tag_{tag}")
        tvg.add(list(range(len(m_obj.data.vertices))), 1.0, "REPLACE")

    # Assign exact clean bone vertex group to each part BEFORE joining -> prevents ALL mesh tearing!
    for obj, bone_name in part_bones:
        vg = obj.vertex_groups.new(name=bone_name)
        vg.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")

    # Join all body parts into one smooth mesh
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = head
    bpy.ops.object.join()
    scientist_mesh = bpy.context.active_object
    scientist_mesh.name = "VaigyanikUncle"
    bpy.ops.object.shade_smooth()

    def get_tag_set(tag_name):
        vg = scientist_mesh.vertex_groups.get(f"_tag_{tag_name}")
        if not vg:
            return set()
        idx = vg.index
        return {v.index for v in scientist_mesh.data.vertices if any(g.group == idx and g.weight > 0.5 for g in v.groups)}

    v_ulip = get_tag_set("UpperLip")
    v_llip = get_tag_set("LowerLip")
    v_cav = get_tag_set("MouthCavity")
    v_teeth = get_tag_set("UpperTeeth")
    v_tongue = get_tag_set("Tongue")
    v_iris = get_tag_set("Iris")
    v_eyelid = get_tag_set("Eyelid")
    v_brow = get_tag_set("Brow")

    # Remove helper tag groups so GLB skinning stays 100% clean
    for tag in ["MouthCavity", "UpperTeeth", "Tongue", "UpperLip", "LowerLip", "Iris", "Eyelid", "Brow"]:
        vg = scientist_mesh.vertex_groups.get(f"_tag_{tag}")
        if vg:
            scientist_mesh.vertex_groups.remove(vg)

    # Add Rhubarb Shape Keys (A, B, C, D, E, F, G, H, X) + Moods (NO mood touches mouth!)
    scientist_mesh.shape_key_add(name="Basis", from_mix=False)
    for sk_name in REQUIRED_SHAPE_KEYS:
        sk = scientist_mesh.shape_key_add(name=sk_name, from_mix=False)
        for v_idx, v in enumerate(scientist_mesh.data.vertices):
            co = v.co.copy()
            in_eye = co.y < -0.20 and 1.77 < co.z < 1.91 and 0.03 < abs(co.x) < 0.18
            in_brow = co.y < -0.22 and 1.91 < co.z < 2.00 and abs(co.x) < 0.20
            in_hair = co.z > 1.96

            if sk_name == "X":
                # Rest / Silent: completely closed (identical to Basis)
                pass
            elif sk_name == "A":
                # P, B, M: lips pressed firmly together & slightly inward
                if v_idx in v_ulip:
                    co.z -= 0.006
                    co.y += 0.008
                elif v_idx in v_llip:
                    co.z += 0.006
                    co.y += 0.008
            elif sk_name == "B":
                # K, S, T, I: slightly open, white teeth visible
                if v_idx in v_ulip:
                    co.z += 0.017
                    co.x *= 1.18
                elif v_idx in v_llip:
                    co.z -= 0.017
                    co.x *= 1.18
                elif v_idx in v_teeth:
                    co.y -= 0.044
                    co.z += 0.004
                elif v_idx in v_cav:
                    co.y -= 0.042
                    co.z = 1.595 + (co.z - 1.595) * 2.8
            elif sk_name == "C":
                # E, A: medium open
                if v_idx in v_ulip:
                    co.z += 0.024
                    co.x *= 1.12
                elif v_idx in v_llip:
                    co.z -= 0.036
                    co.x *= 1.12
                elif v_idx in v_teeth:
                    co.y -= 0.044
                    co.z += 0.012
                elif v_idx in v_cav:
                    co.y -= 0.045
                    co.z = 1.590 + (co.z - 1.595) * 4.5
                elif v_idx in v_tongue:
                    co.y -= 0.040
                    co.z -= 0.016
            elif sk_name == "D":
                # AA: wide open jaw drop, teeth + pink tongue clearly visible
                if v_idx in v_ulip:
                    co.z += 0.030
                    co.x *= 1.14
                elif v_idx in v_llip:
                    co.z -= 0.062
                    co.x *= 1.14
                elif v_idx in v_teeth:
                    co.y -= 0.046
                    co.z += 0.018
                elif v_idx in v_cav:
                    co.y -= 0.048
                    co.z = 1.582 + (co.z - 1.595) * 6.8
                    co.x *= 1.12
                elif v_idx in v_tongue:
                    co.y -= 0.046
                    co.z -= 0.028
            elif sk_name == "E":
                # O: rounded medium opening
                if v_idx in v_ulip:
                    co.z += 0.022
                    co.x *= 0.68
                    co.y -= 0.018
                elif v_idx in v_llip:
                    co.z -= 0.040
                    co.x *= 0.68
                    co.y -= 0.018
                elif v_idx in v_cav:
                    co.y -= 0.050
                    co.x *= 0.72
                    co.z = 1.588 + (co.z - 1.595) * 4.8
            elif sk_name == "F":
                # U, OO, W: tight puckered rounded lips
                if v_idx in v_ulip:
                    co.z += 0.012
                    co.x *= 0.50
                    co.y -= 0.030
                elif v_idx in v_llip:
                    co.z -= 0.018
                    co.x *= 0.50
                    co.y -= 0.030
                elif v_idx in v_cav:
                    co.y -= 0.052
                    co.x *= 0.48
                    co.z = 1.592 + (co.z - 1.595) * 2.5
            elif sk_name == "G":
                # F, V: upper teeth resting on lower lip
                if v_idx in v_ulip:
                    co.z += 0.022
                elif v_idx in v_teeth:
                    co.y -= 0.052
                    co.z -= 0.002
                elif v_idx in v_llip:
                    co.y += 0.012
                    co.z += 0.004
                elif v_idx in v_cav:
                    co.y -= 0.036
                    co.z = 1.596 + (co.z - 1.595) * 2.2
            elif sk_name == "H":
                # L: tongue raised up behind upper teeth
                if v_idx in v_ulip:
                    co.z += 0.022
                elif v_idx in v_llip:
                    co.z -= 0.032
                elif v_idx in v_cav:
                    co.y -= 0.044
                    co.z = 1.590 + (co.z - 1.595) * 4.2
                elif v_idx in v_tongue:
                    co.y -= 0.050
                    co.z += 0.012
            elif sk_name == "blink":
                # Real 3D Eyelid sweeps DOWN & expands to completely cover the eyeball!
                if v_idx in v_eyelid:
                    co.z = 1.842 + (co.z - 1.912) * 5.2
                    co.y -= 0.018
            elif sk_name == "look_left" and v_idx in v_iris:
                co.x -= 0.028
            elif sk_name == "look_right" and v_idx in v_iris:
                co.x += 0.028
            elif sk_name == "look_up" and v_idx in v_iris:
                co.z += 0.024
            elif sk_name == "angry":
                if v_idx in v_brow:
                    # Sharp V-furrowed angry eyebrows!
                    co.z -= 0.058 * max(0.2, 1.0 - abs(co.x) * 4.5)
                    co.y -= 0.012
                if v_idx in v_eyelid:
                    # Fierce angry squint!
                    co.z = 1.882 + (co.z - 1.912) * 2.5
                    co.y -= 0.012
                if in_hair:
                    co.z += 0.08
                    co.x *= 1.12
            elif sk_name == "happy":
                if v_idx in v_brow:
                    co.z += 0.042
            elif sk_name == "surprised":
                if v_idx in v_brow:
                    co.z += 0.078
                if v_idx in v_eyelid:
                    co.z += 0.018

            sk.data[v_idx].co = co

    # Build Armature
    bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0))
    arm_obj = bpy.context.active_object
    arm_obj.name = "ScientistRig"
    arm = arm_obj.data
    eb = arm.edit_bones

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

    # Parent mesh to armature using our exact pre-assigned bone vertex groups (zero tearing!)
    bpy.ops.object.select_all(action="DESELECT")
    scientist_mesh.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.parent_set(type="ARMATURE")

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
        pose_bone("Spine", (0, 0, -6))
        pose_bone("Head", (-8, -10, 0))
        pose_bone("Arm_R", (-38, 0, -42))
        pose_bone("Arm_L", (-12, 0, 12))
        key_all(10)
        pose_bone("Head", (-12, -14, 0))
        pose_bone("Arm_R", (-54, 0, -56))
        key_all(20)
        pose_bone("Head", (-8, -10, 0))
        pose_bone("Arm_R", (-38, 0, -42))
        key_all(30)

    def anim_facepalm():
        key_all(1)
        pose_bone("Head", (14, 0, 0))
        pose_bone("Arm_L", (-95, 0, -12))
        pose_bone("Spine", (6, 0, 0))
        key_all(14)
        pose_bone("Head", (16, -6, 0))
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


def verify_glb(glb_path: Path):
    if not glb_path.exists():
        raise RuntimeError(f"GLB not found: {glb_path}")
    size_mb = glb_path.stat().st_size / (1024 * 1024)
    if size_mb >= 5.0:
        raise RuntimeError(f"GLB too large ({size_mb:.2f} MB >= 5 MB limit)")

    raw = glb_path.read_bytes()
    magic, _, _ = struct.unpack_from("<4sII", raw, 0)
    if magic != b"glTF":
        raise RuntimeError("Invalid GLB magic header")
    chunk_len, _ = struct.unpack_from("<I4s", raw, 12)
    gltf = json.loads(raw[20 : 20 + chunk_len].decode("utf-8"))

    anim_names = {a.get("name") for a in gltf.get("animations", [])}
    missing_anims = [c for c in REQUIRED_CLIPS if c not in anim_names]
    if missing_anims:
        raise RuntimeError(f"Missing clips: {missing_anims}")

    target_names = set()
    for mesh in gltf.get("meshes", []):
        for tn in mesh.get("extras", {}).get("targetNames", []):
            target_names.add(tn)
    missing_keys = [k for k in REQUIRED_SHAPE_KEYS if k not in target_names]
    if missing_keys:
        raise RuntimeError(f"Missing shape keys: {missing_keys}")

    print(
        f"VERIFIED SMOOTH {glb_path.name}: {size_mb:.2f} MB | "
        f"{len(anim_names)} clips | {len(target_names)} shape keys"
    )


if __name__ == "__main__":
    build_scientist()
    verify_glb(SCIENTIST_GLB)
