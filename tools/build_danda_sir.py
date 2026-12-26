"""
Headless Blender Pipeline for "डंडा सर" (danda_sir.glb):
- Big round belly, round glasses, thick dark mustache, kurta + Nehru jacket, wooden pointer stick (for board only!)
- Basis = COMPLETELY CLOSED MOUTH
- Exact 9 Rhubarb Shape Keys: A, B, C, D, E, F, G, H, X + blink, angry, happy, surprised (moods NEVER touch mouth!)
- All 8 NLA animation clips (30fps)

Usage:
    D:/Blender/blender.exe --background --python tools/build_danda_sir.py
"""

import math
from pathlib import Path
import bpy
from mathutils import Euler, Vector

ROOT = Path(__file__).resolve().parent.parent
MODELS_DIR = ROOT / "public" / "models"
DANDA_GLB = MODELS_DIR / "danda_sir.glb"

REQUIRED_SHAPE_KEYS = [
    "A", "B", "C", "D", "E", "F", "G", "H", "X",
    "blink", "look_left", "look_right", "look_up",
    "angry", "happy", "surprised",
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


def add_smooth_mesh(prim_fn, name, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), mat=None, subsurf=1, **kwargs):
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


def build_danda_sir():
    clear_scene()
    MODELS_DIR.mkdir(parents=True, exist_ok=True)

    m_skin = make_mat("Skin", (0.90, 0.66, 0.48, 1.0), roughness=0.38, coat=0.08)
    m_cheek = make_mat("Cheek", (0.90, 0.50, 0.44, 1.0), roughness=0.45)
    m_hair = make_mat("DarkHair", (0.10, 0.09, 0.11, 1.0), roughness=0.58)
    m_kurta = make_mat("Kurta", (0.96, 0.92, 0.80, 1.0), roughness=0.55)
    m_jacket = make_mat("NehruJacket", (0.48, 0.18, 0.12, 1.0), roughness=0.52)
    m_pants = make_mat("Pants", (0.20, 0.22, 0.28, 1.0), roughness=0.65)
    m_shoe = make_mat("Shoe", (0.14, 0.08, 0.05, 1.0), roughness=0.25, coat=0.35)
    m_glass = make_mat("GlassFrame", (0.85, 0.65, 0.18, 1.0), roughness=0.2, metallic=0.8)
    m_eye_white = make_mat("EyeWhite", (1.0, 1.0, 1.0, 1.0), roughness=0.08, coat=0.6)
    m_iris = make_mat("Iris", (0.22, 0.12, 0.06, 1.0), roughness=0.12, coat=0.7)
    m_pupil = make_mat("Pupil", (0.02, 0.02, 0.04, 1.0), roughness=0.05, coat=0.8)
    m_catch = make_mat("Catchlight", (1.0, 1.0, 1.0, 1.0), roughness=0.0, emission=(1, 1, 1, 1))
    m_mouth = make_mat("MouthCavity", (0.22, 0.03, 0.06, 1.0), roughness=0.4)
    m_lip = make_mat("Lips", (0.80, 0.34, 0.36, 1.0), roughness=0.25, coat=0.35)
    m_teeth = make_mat("Teeth", (0.99, 0.99, 1.0, 1.0), roughness=0.12, coat=0.5)
    m_tongue = make_mat("Tongue", (0.95, 0.38, 0.48, 1.0), roughness=0.28, coat=0.4)
    m_wood = make_mat("PointerWood", (0.58, 0.32, 0.12, 1.0), roughness=0.42)
    m_button = make_mat("Button", (0.92, 0.78, 0.30, 1.0), roughness=0.25, metallic=0.6)

    parts = []
    part_bones = []
    def reg(obj, bone_name):
        parts.append(obj)
        part_bones.append((obj, bone_name))
        return obj

    # Legs & Shoes
    for side, sx in [("L", -0.14), ("R", 0.14)]:
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_cylinder_add, f"Leg_{side}", loc=(sx, 0, 0.39), scale=(0.088, 0.088, 0.35), mat=m_pants, subsurf=1, vertices=16), f"Leg_{side}")
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Shoe_{side}", loc=(sx, -0.055, 0.07), scale=(0.098, 0.155, 0.07), mat=m_shoe, subsurf=1, segments=16, ring_count=10), f"Leg_{side}")

    # Iconic Big Round Belly + Maroon Nehru Jacket + Cream Kurta!
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "TorsoBelly", loc=(0, -0.06, 1.02), scale=(0.35, 0.32, 0.44), mat=m_jacket, subsurf=1, segments=22, ring_count=16), "Spine")
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_cylinder_add, "KurtaSkirt", loc=(0, 0.0, 0.70), scale=(0.32, 0.27, 0.18), mat=m_kurta, subsurf=1, vertices=20), "Root")
    for bz in [1.22, 1.08, 0.94]:
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Btn_{bz}", loc=(0.0, -0.365, bz), scale=(0.024, 0.016, 0.024), mat=m_button, subsurf=0, segments=10, ring_count=8), "Spine")

    # Arms + Hands + Board Pointer Stick
    for side, sx, rot_y in [("L", -0.36, 0.22), ("R", 0.36, -0.22)]:
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Shoulder_{side}", loc=(sx * 0.88, 0, 1.34), scale=(0.115, 0.115, 0.115), mat=m_kurta, subsurf=1, segments=14, ring_count=10), f"Arm_{side}")
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_cylinder_add, f"Arm_{side}", loc=(sx * 1.06, 0, 1.11), rot=(0, rot_y, 0), scale=(0.075, 0.075, 0.26), mat=m_kurta, subsurf=1, vertices=14), f"Arm_{side}")
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Hand_{side}", loc=(sx * 1.24, 0, 0.83), scale=(0.08, 0.08, 0.08), mat=m_skin, subsurf=1, segments=14, ring_count=10), f"Arm_{side}")

    # Board pointer stick anchored tightly inside Right Hand (0.446, 0, 0.83) pointing forward-up!
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_cylinder_add, "Pointer", loc=(0.48, -0.17, 0.90), rot=(0.95, 0.18, 0.0), scale=(0.015, 0.015, 0.34), mat=m_wood, subsurf=0, vertices=10), "Arm_R")

    # Neck & Expressive Round Head
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_cylinder_add, "Neck", loc=(0, 0, 1.48), scale=(0.105, 0.105, 0.10), mat=m_skin, subsurf=1, vertices=16), "Spine")
    head = reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Head", loc=(0, 0, 1.79), scale=(0.32, 0.30, 0.33), mat=m_skin, subsurf=1, segments=24, ring_count=16), "Head")
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Nose", loc=(0, -0.312, 1.76), scale=(0.058, 0.064, 0.054), mat=m_skin, subsurf=1, segments=14, ring_count=10), "Head")
    for side, sx in [("L", -0.19), ("R", 0.19)]:
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Cheek_{side}", loc=(sx, -0.23, 1.72), scale=(0.068, 0.035, 0.052), mat=m_cheek, subsurf=1, segments=12, ring_count=8), "Head")
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Ear_{side}", loc=(sx * 1.64, 0, 1.78), scale=(0.062, 0.05, 0.082), mat=m_skin, subsurf=1, segments=12, ring_count=8), "Head")

    # Classic Schoolmaster Side-Parted Hair (slightly balding top, fluffy sides!)
    for idx, (hx, hy, hz, hs) in enumerate([
        (-0.31, 0.02, 1.88, 0.11), (0.31, 0.02, 1.88, 0.11),
        (-0.27, 0.12, 1.98, 0.12), (0.27, 0.12, 1.98, 0.12),
        (0.0, 0.22, 1.90, 0.21), (-0.16, 0.19, 1.94, 0.15), (0.16, 0.19, 1.94, 0.15),
    ]):
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Hair_{idx}", loc=(hx, hy, hz), scale=(hs, hs * 0.9, hs * 1.0), mat=m_hair, subsurf=1, segments=14, ring_count=10), "Head")

    # BIG Iconic Thick Mustache!
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Mustache_L", loc=(-0.105, -0.295, 1.672), rot=(0, 0.25, 0.15), scale=(0.135, 0.058, 0.058), mat=m_hair, subsurf=1, segments=14, ring_count=10), "Head")
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Mustache_R", loc=(0.105, -0.295, 1.672), rot=(0, -0.25, -0.15), scale=(0.135, 0.058, 0.058), mat=m_hair, subsurf=1, segments=14, ring_count=10), "Head")

    # Expressive Eyes + Real 3D Eyelids + Gold Round Glasses + Thick Brows
    iris_objs = []
    eyelid_objs = []
    brow_objs = []
    for side, ex in [("L", -0.105), ("R", 0.105)]:
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Eye_{side}", loc=(ex, -0.252, 1.84), scale=(0.068, 0.044, 0.072), mat=m_eye_white, subsurf=1, segments=16, ring_count=12), "Head")
        iris_objs.append(reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Iris_{side}", loc=(ex, -0.285, 1.84), scale=(0.042, 0.022, 0.044), mat=m_iris, subsurf=1, segments=14, ring_count=10), "Head"))
        iris_objs.append(reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Pupil_{side}", loc=(ex, -0.299, 1.84), scale=(0.024, 0.015, 0.026), mat=m_pupil, subsurf=0, segments=12, ring_count=8), "Head"))
        iris_objs.append(reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Sparkle_{side}", loc=(ex + 0.016, -0.309, 1.858), scale=(0.011, 0.008, 0.011), mat=m_catch, subsurf=0, segments=8, ring_count=6), "Head"))
        eyelid_objs.append(reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Eyelid_{side}", loc=(ex, -0.278, 1.912), scale=(0.072, 0.048, 0.014), mat=m_skin, subsurf=1, segments=14, ring_count=8), "Head"))
        reg(add_smooth_mesh(bpy.ops.mesh.primitive_torus_add, f"Glass_{side}", loc=(ex, -0.31, 1.84), rot=(math.pi / 2, 0, 0), scale=(0.092, 0.092, 0.092), mat=m_glass, subsurf=0, major_segments=28, minor_segments=12, major_radius=1.0, minor_radius=0.13), "Head")
        brow_objs.append(reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, f"Brow_{side}", loc=(ex, -0.288, 1.955), scale=(0.09, 0.032, 0.03), mat=m_hair, subsurf=1, segments=12, ring_count=8), "Head"))
    for o in iris_objs:
        vg = o.vertex_groups.new(name="_tag_Iris"); vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
    for o in eyelid_objs:
        vg = o.vertex_groups.new(name="_tag_Eyelid"); vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
    for o in brow_objs:
        vg = o.vertex_groups.new(name="_tag_Brow"); vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
    reg(add_smooth_mesh(bpy.ops.mesh.primitive_cylinder_add, "GlassBridge", loc=(0, -0.315, 1.84), rot=(0, math.pi / 2, 0), scale=(0.014, 0.014, 0.035), mat=m_glass, subsurf=0, vertices=10), "Head")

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

    u_lip = reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "UpperLip", loc=(0, -0.310, 1.601), scale=(0.084, 0.018, 0.013), mat=m_lip, subsurf=1, segments=20, ring_count=10), "Head")
    l_lip = reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "LowerLip", loc=(0, -0.310, 1.589), scale=(0.080, 0.020, 0.014), mat=m_lip, subsurf=1, segments=20, ring_count=10), "Head")
    sculpt_realistic_lip(u_lip, True)
    sculpt_realistic_lip(l_lip, False)

    # BASIS = COMPLETELY CLOSED MOUTH (Rhubarb A-H, X)
    mouth_parts = [
        ("MouthCavity", reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "MouthCavity", loc=(0, -0.252, 1.595), scale=(0.072, 0.025, 0.008), mat=m_mouth, subsurf=1, segments=16, ring_count=10), "Head")),
        ("UpperTeeth", reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "UpperTeeth", loc=(0, -0.258, 1.600), scale=(0.062, 0.018, 0.014), mat=m_teeth, subsurf=1, segments=14, ring_count=8), "Head")),
        ("Tongue", reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Tongue", loc=(0, -0.258, 1.588), scale=(0.052, 0.022, 0.012), mat=m_tongue, subsurf=1, segments=14, ring_count=8), "Head")),
        ("UpperLip", u_lip),
        ("LowerLip", l_lip),
    ]
    for tag, m_obj in mouth_parts:
        tvg = m_obj.vertex_groups.new(name=f"_tag_{tag}")
        tvg.add(list(range(len(m_obj.data.vertices))), 1.0, "REPLACE")

    for obj, bone_name in part_bones:
        vg = obj.vertex_groups.new(name=bone_name)
        vg.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")

    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = head
    bpy.ops.object.join()
    mesh_obj = bpy.context.active_object
    mesh_obj.name = "DandaSir"
    bpy.ops.object.shade_smooth()

    def get_tag_set(tag_name):
        vg = mesh_obj.vertex_groups.get(f"_tag_{tag_name}")
        if not vg:
            return set()
        idx = vg.index
        return {v.index for v in mesh_obj.data.vertices if any(g.group == idx and g.weight > 0.5 for g in v.groups)}

    v_ulip = get_tag_set("UpperLip")
    v_llip = get_tag_set("LowerLip")
    v_cav = get_tag_set("MouthCavity")
    v_teeth = get_tag_set("UpperTeeth")
    v_tongue = get_tag_set("Tongue")
    v_iris = get_tag_set("Iris")
    v_eyelid = get_tag_set("Eyelid")
    v_brow = get_tag_set("Brow")

    for tag in ["MouthCavity", "UpperTeeth", "Tongue", "UpperLip", "LowerLip", "Iris", "Eyelid", "Brow"]:
        vg = mesh_obj.vertex_groups.get(f"_tag_{tag}")
        if vg:
            mesh_obj.vertex_groups.remove(vg)

    mesh_obj.shape_key_add(name="Basis", from_mix=False)
    for sk_name in REQUIRED_SHAPE_KEYS:
        sk = mesh_obj.shape_key_add(name=sk_name, from_mix=False)
        for v_idx, v in enumerate(mesh_obj.data.vertices):
            co = v.co.copy()
            in_eye = co.y < -0.20 and 1.77 < co.z < 1.91 and 0.03 < abs(co.x) < 0.18
            in_brow = co.y < -0.22 and 1.91 < co.z < 2.00 and abs(co.x) < 0.21

            if sk_name == "X":
                pass
            elif sk_name == "A":
                if v_idx in v_ulip:
                    co.z -= 0.006; co.y += 0.008
                elif v_idx in v_llip:
                    co.z += 0.006; co.y += 0.008
            elif sk_name == "B":
                if v_idx in v_ulip:
                    co.z += 0.017; co.x *= 1.18
                elif v_idx in v_llip:
                    co.z -= 0.017; co.x *= 1.18
                elif v_idx in v_teeth:
                    co.y -= 0.044; co.z += 0.004
                elif v_idx in v_cav:
                    co.y -= 0.042; co.z = 1.595 + (co.z - 1.595) * 2.8
            elif sk_name == "C":
                if v_idx in v_ulip:
                    co.z += 0.024; co.x *= 1.12
                elif v_idx in v_llip:
                    co.z -= 0.036; co.x *= 1.12
                elif v_idx in v_teeth:
                    co.y -= 0.044; co.z += 0.012
                elif v_idx in v_cav:
                    co.y -= 0.045; co.z = 1.590 + (co.z - 1.595) * 4.5
                elif v_idx in v_tongue:
                    co.y -= 0.040; co.z -= 0.016
            elif sk_name == "D":
                if v_idx in v_ulip:
                    co.z += 0.030; co.x *= 1.14
                elif v_idx in v_llip:
                    co.z -= 0.062; co.x *= 1.14
                elif v_idx in v_teeth:
                    co.y -= 0.046; co.z += 0.018
                elif v_idx in v_cav:
                    co.y -= 0.048; co.z = 1.582 + (co.z - 1.595) * 6.8; co.x *= 1.12
                elif v_idx in v_tongue:
                    co.y -= 0.046; co.z -= 0.028
            elif sk_name == "E":
                if v_idx in v_ulip:
                    co.z += 0.022; co.x *= 0.68; co.y -= 0.018
                elif v_idx in v_llip:
                    co.z -= 0.040; co.x *= 0.68; co.y -= 0.018
                elif v_idx in v_cav:
                    co.y -= 0.050; co.x *= 0.72; co.z = 1.588 + (co.z - 1.595) * 4.8
            elif sk_name == "F":
                if v_idx in v_ulip:
                    co.z += 0.012; co.x *= 0.50; co.y -= 0.030
                elif v_idx in v_llip:
                    co.z -= 0.018; co.x *= 0.50; co.y -= 0.030
                elif v_idx in v_cav:
                    co.y -= 0.052; co.x *= 0.48; co.z = 1.592 + (co.z - 1.595) * 2.5
            elif sk_name == "G":
                if v_idx in v_ulip:
                    co.z += 0.022
                elif v_idx in v_teeth:
                    co.y -= 0.052; co.z -= 0.002
                elif v_idx in v_llip:
                    co.y += 0.012; co.z += 0.004
                elif v_idx in v_cav:
                    co.y -= 0.036; co.z = 1.596 + (co.z - 1.595) * 2.2
            elif sk_name == "H":
                if v_idx in v_ulip:
                    co.z += 0.022
                elif v_idx in v_llip:
                    co.z -= 0.032
                elif v_idx in v_cav:
                    co.y -= 0.044; co.z = 1.590 + (co.z - 1.595) * 4.2
                elif v_idx in v_tongue:
                    co.y -= 0.050; co.z += 0.012
            elif sk_name == "blink":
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
                    co.z -= 0.062 * max(0.2, 1.0 - abs(co.x) * 4.5)
                    co.y -= 0.012
                if v_idx in v_eyelid:
                    co.z = 1.882 + (co.z - 1.912) * 2.5
                    co.y -= 0.012
            elif sk_name == "happy" and v_idx in v_brow:
                co.z += 0.042
            elif sk_name == "surprised":
                if v_idx in v_brow:
                    co.z += 0.080
                if v_idx in v_eyelid:
                    co.z += 0.018

            sk.data[v_idx].co = co

    # Build Armature
    bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0))
    arm_obj = bpy.context.active_object
    arm_obj.name = "DandaRig"
    eb = arm_obj.data.edit_bones

    root = eb[0]; root.name = "Root"; root.head = (0, 0, 0.75); root.tail = (0, 0, 1.05)
    spine = eb.new("Spine"); spine.head = (0, 0, 1.05); spine.tail = (0, 0, 1.48); spine.parent = root
    head_b = eb.new("Head"); head_b.head = (0, 0, 1.48); head_b.tail = (0, 0, 2.05); head_b.parent = spine
    arm_l = eb.new("Arm_L"); arm_l.head = (-0.32, 0, 1.38); arm_l.tail = (-0.46, 0, 0.84); arm_l.parent = spine
    arm_r = eb.new("Arm_R"); arm_r.head = (0.32, 0, 1.38); arm_r.tail = (0.46, 0, 0.84); arm_r.parent = spine
    leg_l = eb.new("Leg_L"); leg_l.head = (-0.14, 0, 0.75); leg_l.tail = (-0.14, 0, 0.06); leg_l.parent = root
    leg_r = eb.new("Leg_R"); leg_r.head = (0.14, 0, 0.75); leg_r.tail = (0.14, 0, 0.06); leg_r.parent = root
    bpy.ops.object.mode_set(mode="OBJECT")

    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.parent_set(type="ARMATURE")

    def add_action(name, keyframes):
        act = bpy.data.actions.new(name=name)
        arm_obj.animation_data_create()
        arm_obj.animation_data.action = act
        bpy.ops.object.mode_set(mode="POSE")
        for pb in arm_obj.pose.bones:
            pb.rotation_mode = "XYZ"
        for frame, bone_map in keyframes:
            bpy.context.scene.frame_set(frame)
            for pb in arm_obj.pose.bones:
                pb.location = Vector((0, 0, 0))
                pb.rotation_euler = Euler((0, 0, 0), "XYZ")
            for bname, vals in bone_map.items():
                pb = arm_obj.pose.bones[bname]
                if "loc" in vals:
                    pb.location = Vector(vals["loc"])
                if "rot" in vals:
                    pb.rotation_euler = Euler(tuple(math.radians(a) for a in vals["rot"]), "XYZ")
            for pb in arm_obj.pose.bones:
                pb.keyframe_insert(data_path="location", frame=frame)
                pb.keyframe_insert(data_path="rotation_euler", frame=frame)
        bpy.ops.object.mode_set(mode="OBJECT")
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = name
        track.strips.new(name, 1, act)
        arm_obj.animation_data.action = None

    add_action("idle", [
        (1, {"Spine": {"rot": (0, 0, 0)}, "Head": {"rot": (0, 0, 0)}}),
        (30, {"Spine": {"rot": (2, 0, 2)}, "Head": {"rot": (-2, 0, -4)}, "Arm_R": {"rot": (-6, 0, -4)}}),
        (60, {"Spine": {"rot": (0, 0, 0)}, "Head": {"rot": (0, 0, 0)}}),
    ])
    add_action("talking", [
        (1, {"Head": {"rot": (0, 0, 0)}, "Arm_L": {"rot": (-18, 0, 12)}, "Arm_R": {"rot": (-14, 0, -8)}}),
        (15, {"Head": {"rot": (5, 0, 7)}, "Arm_L": {"rot": (-44, 0, 20)}, "Arm_R": {"rot": (-32, 0, -16)}}),
        (30, {"Head": {"rot": (-4, 0, -7)}, "Arm_L": {"rot": (-22, 0, 10)}, "Arm_R": {"rot": (-18, 0, -8)}}),
        (45, {"Head": {"rot": (0, 0, 0)}, "Arm_L": {"rot": (-18, 0, 12)}, "Arm_R": {"rot": (-14, 0, -8)}}),
    ])
    add_action("happy_jump", [
        (1, {"Root": {"loc": (0, 0, 0)}}),
        (10, {"Root": {"loc": (0, 0, 0.34)}, "Arm_L": {"rot": (-120, 0, 24)}, "Arm_R": {"rot": (-120, 0, -24)}}),
        (20, {"Root": {"loc": (0, 0, 0)}}),
        (30, {"Root": {"loc": (0, 0, 0.28)}, "Arm_L": {"rot": (-108, 0, 18)}, "Arm_R": {"rot": (-108, 0, -18)}}),
        (42, {"Root": {"loc": (0, 0, 0)}}),
    ])
    add_action("angry", [
        (1, {"Spine": {"rot": (10, 0, 0)}, "Head": {"rot": (-6, 0, 12)}, "Arm_L": {"rot": (-42, 0, 34)}, "Arm_R": {"rot": (-42, 0, -34)}}),
        (10, {"Spine": {"rot": (16, 0, -4)}, "Head": {"rot": (-10, 0, -14)}, "Arm_L": {"rot": (-64, 0, 44)}, "Arm_R": {"rot": (-64, 0, -44)}}),
        (20, {"Spine": {"rot": (12, 0, 4)}, "Head": {"rot": (-6, 0, 14)}, "Arm_L": {"rot": (-48, 0, 34)}, "Arm_R": {"rot": (-48, 0, -34)}}),
        (32, {"Spine": {"rot": (10, 0, 0)}, "Head": {"rot": (-6, 0, 12)}}),
    ])
    add_action("counting", [
        (1, {"Arm_R": {"rot": (-38, 0, -42)}, "Head": {"rot": (4, 0, -6)}}),
        (15, {"Arm_R": {"rot": (-54, 0, -56)}, "Head": {"rot": (-4, 0, -12)}}),
        (30, {"Arm_R": {"rot": (-38, 0, -42)}, "Head": {"rot": (4, 0, -6)}}),
    ])
    add_action("facepalm", [
        (1, {"Head": {"rot": (0, 0, 0)}, "Arm_L": {"rot": (0, 0, 0)}}),
        (14, {"Spine": {"rot": (10, 0, 0)}, "Head": {"rot": (18, 0, 6)}, "Arm_L": {"rot": (-118, 0, -28)}}),
        (36, {"Spine": {"rot": (10, 0, 0)}, "Head": {"rot": (18, 0, -6)}, "Arm_L": {"rot": (-118, 0, -28)}}),
        (50, {"Head": {"rot": (0, 0, 0)}, "Arm_L": {"rot": (0, 0, 0)}}),
    ])
    add_action("celebrate", [
        (1, {"Root": {"loc": (0, 0, 0)}, "Arm_L": {"rot": (-128, 0, 26)}, "Arm_R": {"rot": (-128, 0, -26)}}),
        (12, {"Root": {"loc": (0, 0, 0.24)}, "Spine": {"rot": (0, 0, 16)}, "Arm_L": {"rot": (-145, 0, 35)}, "Arm_R": {"rot": (-110, 0, -18)}}),
        (24, {"Root": {"loc": (0, 0, 0.06)}, "Spine": {"rot": (0, 0, -16)}, "Arm_L": {"rot": (-110, 0, 18)}, "Arm_R": {"rot": (-145, 0, -35)}}),
        (36, {"Root": {"loc": (0, 0, 0)}, "Arm_L": {"rot": (-128, 0, 26)}, "Arm_R": {"rot": (-128, 0, -26)}}),
    ])
    add_action("sneeze", [
        (1, {"Head": {"rot": (0, 0, 0)}}),
        (10, {"Spine": {"rot": (-14, 0, 0)}, "Head": {"rot": (-22, 0, 0)}}),
        (16, {"Spine": {"rot": (24, 0, 0)}, "Head": {"rot": (28, 0, 0)}, "Arm_L": {"rot": (-80, 0, 32)}, "Arm_R": {"rot": (-80, 0, -32)}}),
        (34, {"Head": {"rot": (0, 0, 0)}}),
    ])

    bpy.ops.export_scene.gltf(
        filepath=str(DANDA_GLB),
        export_format="GLB",
        export_animations=True,
        export_morph=True,
        export_skins=True,
        export_materials="EXPORT",
    )
    print(f"Exported {DANDA_GLB} ({DANDA_GLB.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    build_danda_sir()
