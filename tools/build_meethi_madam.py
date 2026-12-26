"""
Headless Blender Pipeline for "मीठी मैडम" (meethi_madam.glb) — Cute Warm Pixar Redesign:
- Soft warm peach Pixar skin, rosy blended cheeks, big expressive eyes with curved eyelashes,
  thin gently arched friendly eyebrows, cute button nose, warm upturned smiling closed-mouth Basis!
- Silky smooth side-parted hair with soft forehead bangs + back hair bun (जूड़ा) + jasmine gajra buds!
- Seamless flared A-line Magenta Silk Saree + fitted Golden Blouse + draped Pallu + snug choker & bangles!
- Exact 9 Rhubarb keys (A..H, X) + real 3D eyelids (blink) + eye gaze (look_left/right/up) + moods
- All 8 NLA animation clips (30fps)

Usage:
    D:/Blender/blender.exe --background --python tools/build_meethi_madam.py
"""

import math
from pathlib import Path
import bpy
from mathutils import Euler, Vector

ROOT = Path(__file__).resolve().parent.parent
MODELS_DIR = ROOT / "public" / "models"
MEETHI_GLB = MODELS_DIR / "meethi_madam.glb"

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


def make_mat(name, rgba, roughness=0.48, metallic=0.0, coat=0.0, emission=None):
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


def build_meethi_madam():
    clear_scene()
    MODELS_DIR.mkdir(parents=True, exist_ok=True)

    # Soft, Bright, Cute Pixar Indian Schoolteacher Palette
    m_skin = make_mat("Skin", (0.99, 0.80, 0.67, 1.0), roughness=0.54, coat=0.03)
    m_cheek = make_mat("Cheek", (0.99, 0.62, 0.62, 1.0), roughness=0.60)
    m_hair = make_mat("BlackHair", (0.045, 0.035, 0.055, 1.0), roughness=0.40, coat=0.22)
    m_lash = make_mat("Eyelash", (0.02, 0.02, 0.03, 1.0), roughness=0.35)
    m_saree = make_mat("SareeSilk", (0.90, 0.16, 0.48, 1.0), roughness=0.42, coat=0.16)
    m_blouse = make_mat("Blouse", (0.98, 0.74, 0.24, 1.0), roughness=0.46, coat=0.10)
    m_gold = make_mat("GoldBorder", (0.98, 0.80, 0.28, 1.0), roughness=0.24, metallic=0.72)
    m_pearl = make_mat("Pearl", (0.99, 0.97, 0.93, 1.0), roughness=0.18, coat=0.5)
    m_bindi = make_mat("BindiRed", (0.92, 0.08, 0.16, 1.0), roughness=0.22, emission=(0.35, 0.02, 0.04, 1.0))
    m_gajra = make_mat("GajraWhite", (0.99, 0.98, 0.95, 1.0), roughness=0.45)
    m_sandal = make_mat("Sandal", (0.62, 0.34, 0.18, 1.0), roughness=0.45)
    m_eye_white = make_mat("EyeWhite", (0.99, 0.99, 1.0, 1.0), roughness=0.08, coat=0.65)
    m_iris = make_mat("Iris", (0.28, 0.16, 0.08, 1.0), roughness=0.10, coat=0.75)
    m_pupil = make_mat("Pupil", (0.02, 0.02, 0.03, 1.0), roughness=0.05, coat=0.85)
    m_catch = make_mat("Catchlight", (1.0, 1.0, 1.0, 1.0), roughness=0.0, emission=(1, 1, 1, 1))
    m_mouth = make_mat("MouthCavity", (0.26, 0.04, 0.08, 1.0), roughness=0.45)
    m_lip = make_mat("Lips", (0.94, 0.34, 0.44, 1.0), roughness=0.28, coat=0.35)
    m_teeth = make_mat("Teeth", (0.99, 0.99, 1.0, 1.0), roughness=0.12, coat=0.5)
    m_tongue = make_mat("Tongue", (0.96, 0.40, 0.50, 1.0), roughness=0.30, coat=0.35)

    parts = []
    part_bones = []
    def reg(obj, bone_name):
        parts.append(obj)
        part_bones.append((obj, bone_name))
        return obj

    # === 1. SEAMLESS A-LINE FLARED SAREE SKIRT + GOLDEN HEM (ZERO PINCHED WAIST!) ===
    # Smooth high-segment flared saree skirt (subsurf=0 so top/bottom never shrink or pinch!)
    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_cone_add, "SareeSkirt",
        loc=(0, 0, 0.56), scale=(1.0, 0.86, 1.0), mat=m_saree, subsurf=0,
        vertices=48, radius1=0.33, radius2=0.205, depth=0.98
    ), "Root")
    # Smooth golden hem border flush at bottom of saree
    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_torus_add, "SareeHemGold",
        loc=(0, 0, 0.085), scale=(0.325, 0.280, 0.16), mat=m_gold, subsurf=0,
        major_segments=48, minor_segments=14, major_radius=1.0, minor_radius=0.08
    ), "Root")
    for side, sx in [("L", -0.105), ("R", 0.105)]:
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Shoe_{side}",
            loc=(sx, -0.05, 0.05), scale=(0.070, 0.115, 0.044), mat=m_sandal, subsurf=0, segments=24, ring_count=16
        ), f"Leg_{side}")

    # === 2. SEAMLESS GOLDEN BLOUSE TORSO + DRAPED SAREE PALLU + SNUG PEARL NECKLACE ===
    # Smooth tapered blouse torso overlapping seamlessly into top of saree skirt (z=1.00 .. 1.44)
    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_cone_add, "TorsoBlouse",
        loc=(0, 0, 1.21), scale=(1.0, 0.84, 1.0), mat=m_blouse, subsurf=0,
        vertices=48, radius1=0.205, radius2=0.175, depth=0.44
    ), "Spine")
    # Smooth rounded upper chest/shoulder yoke
    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_uv_sphere_add, "TorsoUpper",
        loc=(0, 0, 1.38), scale=(0.205, 0.155, 0.105), mat=m_blouse, subsurf=0, segments=32, ring_count=20
    ), "Spine")
    # Graceful Magenta Saree Pallu draped flush diagonally across chest to left shoulder
    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_cylinder_add, "SareePallu",
        loc=(-0.032, -0.145, 1.21), rot=(0.08, 0.56, 0), scale=(0.095, 0.026, 0.25),
        mat=m_saree, subsurf=0, vertices=32
    ), "Spine")
    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_cylinder_add, "PalluGoldTrim",
        loc=(-0.032, -0.168, 1.21), rot=(0.08, 0.56, 0), scale=(0.015, 0.010, 0.245),
        mat=m_gold, subsurf=0, vertices=20
    ), "Spine")
    # Delicate snug pearl choker necklace resting on collarbone
    for i in range(12):
        ang = math.radians(-110 + i * 20)
        px = 0.088 * math.sin(ang)
        py = -0.082 * math.cos(ang) - 0.01
        pz = 1.445 - 0.012 * math.cos(ang)
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Pearl_{i}",
            loc=(px, py, pz), scale=(0.014, 0.014, 0.014), mat=m_pearl, subsurf=0, segments=12, ring_count=8
        ), "Spine")

    # === 3. SMOOTH BLOUSE SLEEVES + TAPERED ARMS + SNUG GOLD BANGLES + CUTE HANDS ===
    for side, sx, rot_y in [("L", -0.22, 0.18), ("R", 0.22, -0.18)]:
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Sleeve_{side}",
            loc=(sx * 0.94, 0, 1.35), scale=(0.084, 0.078, 0.092), mat=m_blouse, subsurf=0, segments=28, ring_count=18
        ), f"Arm_{side}")
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_cone_add, f"Arm_{side}",
            loc=(sx * 1.16, 0, 1.11), rot=(0, rot_y, 0), scale=(1.0, 1.0, 1.0),
            mat=m_skin, subsurf=0, vertices=32, radius1=0.042, radius2=0.052, depth=0.44
        ), f"Arm_{side}")
        for bi, bz in enumerate([0.920, 0.938]):
            reg(add_smooth_mesh(
                bpy.ops.mesh.primitive_torus_add, f"Bangle_{side}_{bi}",
                loc=(sx * 1.28, 0, bz), rot=(0, rot_y, 0), scale=(0.047, 0.047, 0.047),
                mat=m_gold, subsurf=0, major_segments=28, minor_segments=12, major_radius=1.0, minor_radius=0.14
            ), f"Arm_{side}")
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Hand_{side}",
            loc=(sx * 1.32, 0, 0.865), scale=(0.054, 0.048, 0.056), mat=m_skin, subsurf=0, segments=24, ring_count=16
        ), f"Arm_{side}")

    # === 4. SLENDER NECK & CUTE PIXAR HEAD + SOFT BLUSH + BINDI + DELICATE JHUMKAS ===
    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_cylinder_add, "Neck",
        loc=(0, 0, 1.49), scale=(0.068, 0.068, 0.11), mat=m_skin, subsurf=0, vertices=32
    ), "Spine")
    head = reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_uv_sphere_add, "Head",
        loc=(0, 0, 1.79), scale=(0.285, 0.270, 0.300), mat=m_skin, subsurf=0, segments=48, ring_count=32
    ), "Head")
    # Cute small button nose
    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_uv_sphere_add, "Nose",
        loc=(0, -0.276, 1.755), scale=(0.030, 0.032, 0.026), mat=m_skin, subsurf=1, segments=16, ring_count=12
    ), "Head")
    # Sweet neat red bindi
    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_uv_sphere_add, "Bindi",
        loc=(0, -0.264, 1.902), scale=(0.018, 0.008, 0.018), mat=m_bindi, subsurf=0, segments=16, ring_count=10
    ), "Head")
    # Soft flush rosy cheeks (subtle, blended into cheek curve — not popping out!)
    for side, sx in [("L", -0.145), ("R", 0.145)]:
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Cheek_{side}",
            loc=(sx, -0.222, 1.715), scale=(0.054, 0.016, 0.036), mat=m_cheek, subsurf=1, segments=16, ring_count=10
        ), "Head")
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Ear_{side}",
            loc=(sx * 1.92, 0.01, 1.78), scale=(0.044, 0.038, 0.062), mat=m_skin, subsurf=1, segments=16, ring_count=10
        ), "Head")
        # Delicate gold jhumka bell + tiny pearl drop
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_cone_add, f"Jhumka_{side}",
            loc=(sx * 1.98, 0.0, 1.715), scale=(0.024, 0.024, 0.036), mat=m_gold, subsurf=1, vertices=16
        ), "Head")
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"JhumkaPearl_{side}",
            loc=(sx * 1.98, 0.0, 1.690), scale=(0.011, 0.011, 0.011), mat=m_pearl, subsurf=0, segments=10, ring_count=8
        ), "Head")

    # === 5. SLEEK PRETTY INDIAN TEACHER HAIR + BACK BUN (जूड़ा) + JASMINE GAJRA ===
    # Smooth sleek hair dome hugging the head cleanly (NO horn-like bumps on top!)
    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_uv_sphere_add, "HairCap",
        loc=(0, 0.032, 1.885), scale=(0.304, 0.288, 0.276), mat=m_hair, subsurf=0, segments=48, ring_count=32
    ), "Head")
    # Soft flush side-parted forehead bangs curving smoothly across the brow line
    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_uv_sphere_add, "HairBangL",
        loc=(-0.105, -0.145, 1.970), rot=(0.32, 0.35, -0.18), scale=(0.150, 0.088, 0.052),
        mat=m_hair, subsurf=0, segments=32, ring_count=20
    ), "Head")
    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_uv_sphere_add, "HairBangR",
        loc=(0.105, -0.145, 1.970), rot=(0.32, -0.35, 0.18), scale=(0.150, 0.088, 0.052),
        mat=m_hair, subsurf=0, segments=32, ring_count=20
    ), "Head")
    # Soft side locks framing cheeks gently
    for side, sx in [("L", -0.235), ("R", 0.235)]:
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"HairLock_{side}",
            loc=(sx, -0.045, 1.84), scale=(0.082, 0.115, 0.160), mat=m_hair, subsurf=0, segments=24, ring_count=16
        ), "Head")
    # Traditional back hair bun (जूड़ा) + ring of cute white jasmine flower buds (गजरा)
    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_uv_sphere_add, "HairBun",
        loc=(0, 0.295, 1.815), scale=(0.125, 0.110, 0.125), mat=m_hair, subsurf=0, segments=28, ring_count=18
    ), "Head")
    for i in range(14):
        ang = (2 * math.pi * i) / 14
        gx = 0.115 * math.cos(ang)
        gz = 1.815 + 0.115 * math.sin(ang)
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"GajraBud_{i}",
            loc=(gx, 0.245, gz), scale=(0.024, 0.022, 0.024), mat=m_gajra, subsurf=0, segments=10, ring_count=8
        ), "Head")

    # === 6. CUTE WARM PIXAR EYES + CURVED EYELASHES + THIN ARCHED FRIENDLY EYEBROWS ===
    iris_objs, eyelid_objs, brow_objs = [], [], []
    for side, ex, sign in [("L", -0.098, -1.0), ("R", 0.098, 1.0)]:
        # Slightly softer cute eye size (not wide-staring!)
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Eye_{side}",
            loc=(ex, -0.234, 1.825), scale=(0.062, 0.038, 0.066), mat=m_eye_white, subsurf=1, segments=20, ring_count=14
        ), "Head")
        # Big warm honey-brown iris + crisp pupil + double Disney/Pixar catchlights!
        iris_objs.append(reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Iris_{side}",
            loc=(ex, -0.264, 1.823), scale=(0.042, 0.018, 0.045), mat=m_iris, subsurf=1, segments=18, ring_count=12
        ), "Head"))
        iris_objs.append(reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Pupil_{side}",
            loc=(ex, -0.276, 1.823), scale=(0.023, 0.012, 0.025), mat=m_pupil, subsurf=0, segments=14, ring_count=10
        ), "Head"))
        iris_objs.append(reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"SparkleBig_{side}",
            loc=(ex + 0.014, -0.284, 1.840), scale=(0.011, 0.007, 0.011), mat=m_catch, subsurf=0, segments=10, ring_count=8
        ), "Head"))
        iris_objs.append(reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"SparkleTiny_{side}",
            loc=(ex - 0.011, -0.283, 1.812), scale=(0.0055, 0.004, 0.0055), mat=m_catch, subsurf=0, segments=8, ring_count=6
        ), "Head"))

        # Curved soft upper eyelid resting gently at top of eye
        lid = reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Eyelid_{side}",
            loc=(ex, -0.258, 1.886), scale=(0.066, 0.042, 0.014), mat=m_skin, subsurf=1, segments=18, ring_count=10
        ), "Head")
        eyelid_objs.append(lid)

        # Delicate curved black upper eyelash arch (makes her look unmistakably cute & female!)
        lash = reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Eyelash_{side}",
            loc=(ex + sign * 0.004, -0.268, 1.874), rot=(0, sign * -0.14, 0),
            scale=(0.066, 0.014, 0.010), mat=m_lash, subsurf=1, segments=16, ring_count=8
        ), "Head")
        for v in lash.data.vertices:
            v.co.z -= (v.co.x ** 2) * 3.8  # gentle downward arch around upper eye curve
        eyelid_objs.append(lash)

        # Thin, gracefully arched friendly eyebrow placed HIGHER above eye (warm, kind look!)
        brow = reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Brow_{side}",
            loc=(ex, -0.258, 1.928), rot=(0, sign * -0.10, 0),
            scale=(0.058, 0.012, 0.009), mat=m_hair, subsurf=1, segments=16, ring_count=8
        ), "Head")
        for v in brow.data.vertices:
            v.co.z -= (v.co.x ** 2) * 3.6  # graceful soft arch!
        brow_objs.append(brow)

    for o in iris_objs:
        vg = o.vertex_groups.new(name="_tag_Iris"); vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
    for o in eyelid_objs:
        vg = o.vertex_groups.new(name="_tag_Eyelid"); vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
    for o in brow_objs:
        vg = o.vertex_groups.new(name="_tag_Brow"); vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")

    # === 7. WARM SMILING CUPID'S BOW CLOSED-MOUTH BASIS + RHUBARB A..H, X ===
    def sculpt_smiling_lip(obj, is_upper=True):
        for v in obj.data.vertices:
            x = v.co.x
            ax = abs(x)
            # Wrap gently around face curvature
            v.co.y += (x * x) * 2.8
            taper = max(0.30, 1.0 - (ax / 0.082) ** 2)
            # Warm gentle upturned smile at corners!
            smile_lift = 0.014 * ((x / 0.066) ** 2)
            if is_upper:
                bow = -0.003 * math.exp(-((x / 0.014) ** 2)) + 0.004 * math.exp(-(((ax - 0.020) / 0.015) ** 2))
                v.co.z = v.co.z * taper + bow + smile_lift
            else:
                fullness = 0.0035 * math.exp(-((x / 0.036) ** 2))
                v.co.z = v.co.z * taper - fullness + smile_lift

    u_lip = reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_uv_sphere_add, "UpperLip",
        loc=(0, -0.276, 1.635), scale=(0.066, 0.014, 0.010), mat=m_lip, subsurf=1, segments=24, ring_count=12
    ), "Head")
    l_lip = reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_uv_sphere_add, "LowerLip",
        loc=(0, -0.276, 1.625), scale=(0.062, 0.016, 0.011), mat=m_lip, subsurf=1, segments=24, ring_count=12
    ), "Head")
    sculpt_smiling_lip(u_lip, True)
    sculpt_smiling_lip(l_lip, False)

    mouth_parts = [
        ("MouthCavity", reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "MouthCavity", loc=(0, -0.228, 1.630), scale=(0.058, 0.022, 0.007), mat=m_mouth, subsurf=1, segments=18, ring_count=10), "Head")),
        ("UpperTeeth", reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "UpperTeeth", loc=(0, -0.234, 1.634), scale=(0.050, 0.016, 0.011), mat=m_teeth, subsurf=1, segments=16, ring_count=8), "Head")),
        ("Tongue", reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Tongue", loc=(0, -0.234, 1.624), scale=(0.042, 0.018, 0.010), mat=m_tongue, subsurf=1, segments=16, ring_count=8), "Head")),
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
    mesh_obj.name = "MeethiMadam"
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
            if sk_name == "X":
                pass
            elif sk_name == "A":
                if v_idx in v_ulip: co.z -= 0.004; co.y += 0.006
                elif v_idx in v_llip: co.z += 0.004; co.y += 0.006
            elif sk_name == "B":
                if v_idx in v_ulip: co.z += 0.013; co.x *= 1.14
                elif v_idx in v_llip: co.z -= 0.013; co.x *= 1.14
                elif v_idx in v_teeth: co.y -= 0.038; co.z += 0.003
                elif v_idx in v_cav: co.y -= 0.036; co.z = 1.630 + (co.z - 1.630) * 2.5
            elif sk_name == "C":
                if v_idx in v_ulip: co.z += 0.018; co.x *= 1.10
                elif v_idx in v_llip: co.z -= 0.028; co.x *= 1.10
                elif v_idx in v_teeth: co.y -= 0.038; co.z += 0.008
                elif v_idx in v_cav: co.y -= 0.040; co.z = 1.626 + (co.z - 1.630) * 4.0
                elif v_idx in v_tongue: co.y -= 0.034; co.z -= 0.012
            elif sk_name == "D":
                if v_idx in v_ulip: co.z += 0.022; co.x *= 1.12
                elif v_idx in v_llip: co.z -= 0.048; co.x *= 1.12
                elif v_idx in v_teeth: co.y -= 0.040; co.z += 0.014
                elif v_idx in v_cav: co.y -= 0.042; co.z = 1.620 + (co.z - 1.630) * 5.8; co.x *= 1.08
                elif v_idx in v_tongue: co.y -= 0.040; co.z -= 0.020
            elif sk_name == "E":
                if v_idx in v_ulip: co.z += 0.016; co.x *= 0.68; co.y -= 0.014
                elif v_idx in v_llip: co.z -= 0.030; co.x *= 0.68; co.y -= 0.014
                elif v_idx in v_cav: co.y -= 0.044; co.x *= 0.72; co.z = 1.625 + (co.z - 1.630) * 4.0
            elif sk_name == "F":
                if v_idx in v_ulip: co.z += 0.008; co.x *= 0.52; co.y -= 0.024
                elif v_idx in v_llip: co.z -= 0.014; co.x *= 0.52; co.y -= 0.024
                elif v_idx in v_cav: co.y -= 0.046; co.x *= 0.48; co.z = 1.628 + (co.z - 1.630) * 2.2
            elif sk_name == "G":
                if v_idx in v_ulip: co.z += 0.016
                elif v_idx in v_teeth: co.y -= 0.044; co.z -= 0.002
                elif v_idx in v_llip: co.y += 0.008; co.z += 0.004
                elif v_idx in v_cav: co.y -= 0.032; co.z = 1.630 + (co.z - 1.630) * 2.0
            elif sk_name == "H":
                if v_idx in v_ulip: co.z += 0.016
                elif v_idx in v_llip: co.z -= 0.024
                elif v_idx in v_cav: co.y -= 0.038; co.z = 1.626 + (co.z - 1.630) * 3.8
                elif v_idx in v_tongue: co.y -= 0.042; co.z += 0.010
            elif sk_name == "blink":
                if v_idx in v_eyelid:
                    co.z = 1.825 + (co.z - 1.886) * 4.4
                    co.y -= 0.014
            elif sk_name == "look_left" and v_idx in v_iris:
                co.x -= 0.022
            elif sk_name == "look_right" and v_idx in v_iris:
                co.x += 0.022
            elif sk_name == "look_up" and v_idx in v_iris:
                co.z += 0.018
            elif sk_name == "angry":
                if v_idx in v_brow:
                    co.z -= 0.032 * max(0.2, 1.0 - abs(co.x) * 4.5)
                    co.y -= 0.008
                if v_idx in v_eyelid:
                    co.z = 1.868 + (co.z - 1.886) * 1.8
            elif sk_name == "happy" and v_idx in v_brow:
                co.z += 0.026
            elif sk_name == "surprised":
                if v_idx in v_brow: co.z += 0.048
                if v_idx in v_eyelid: co.z += 0.014
            sk.data[v_idx].co = co

    # Armature
    bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0))
    arm_obj = bpy.context.active_object
    arm_obj.name = "MeethiRig"
    eb = arm_obj.data.edit_bones
    root = eb[0]; root.name = "Root"; root.head = (0, 0, 0.75); root.tail = (0, 0, 1.05)
    spine = eb.new("Spine"); spine.head = (0, 0, 1.05); spine.tail = (0, 0, 1.48); spine.parent = root
    head_b = eb.new("Head"); head_b.head = (0, 0, 1.48); head_b.tail = (0, 0, 2.05); head_b.parent = spine
    arm_l = eb.new("Arm_L"); arm_l.head = (-0.22, 0, 1.35); arm_l.tail = (-0.34, 0, 0.85); arm_l.parent = spine
    arm_r = eb.new("Arm_R"); arm_r.head = (0.22, 0, 1.35); arm_r.tail = (0.34, 0, 0.85); arm_r.parent = spine
    leg_l = eb.new("Leg_L"); leg_l.head = (-0.105, 0, 0.75); leg_l.tail = (-0.105, 0, 0.05); leg_l.parent = root
    leg_r = eb.new("Leg_R"); leg_r.head = (0.105, 0, 0.75); leg_r.tail = (0.105, 0, 0.05); leg_r.parent = root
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
                if "loc" in vals: pb.location = Vector(vals["loc"])
                if "rot" in vals: pb.rotation_euler = Euler(tuple(math.radians(a) for a in vals["rot"]), "XYZ")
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
        (30, {"Spine": {"rot": (2, 0, 2)}, "Head": {"rot": (3, 0, -5)}, "Arm_R": {"rot": (-8, 0, -6)}}),
        (60, {"Spine": {"rot": (0, 0, 0)}, "Head": {"rot": (0, 0, 0)}}),
    ])
    add_action("talking", [
        (1, {"Head": {"rot": (2, 0, 4)}, "Arm_L": {"rot": (-20, 0, 12)}, "Arm_R": {"rot": (-16, 0, -10)}}),
        (15, {"Head": {"rot": (-3, 0, -6)}, "Arm_L": {"rot": (-38, 0, 20)}, "Arm_R": {"rot": (-30, 0, -16)}}),
        (30, {"Head": {"rot": (3, 0, 5)}, "Arm_L": {"rot": (-22, 0, 12)}, "Arm_R": {"rot": (-18, 0, -10)}}),
        (45, {"Head": {"rot": (0, 0, 0)}, "Arm_L": {"rot": (-20, 0, 12)}, "Arm_R": {"rot": (-16, 0, -10)}}),
    ])
    add_action("happy_jump", [
        (1, {"Root": {"loc": (0, 0, 0)}}),
        (10, {"Root": {"loc": (0, 0, 0.28)}, "Arm_L": {"rot": (-110, 0, 20)}, "Arm_R": {"rot": (-110, 0, -20)}}),
        (20, {"Root": {"loc": (0, 0, 0)}}),
        (30, {"Root": {"loc": (0, 0, 0.22)}, "Arm_L": {"rot": (-98, 0, 16)}, "Arm_R": {"rot": (-98, 0, -16)}}),
        (42, {"Root": {"loc": (0, 0, 0)}}),
    ])
    add_action("angry", [
        (1, {"Spine": {"rot": (5, 0, 0)}, "Head": {"rot": (3, 0, 6)}, "Arm_L": {"rot": (-30, 0, 20)}, "Arm_R": {"rot": (-30, 0, -20)}}),
        (12, {"Spine": {"rot": (7, 0, -2)}, "Head": {"rot": (3, 0, -6)}, "Arm_L": {"rot": (-42, 0, 26)}, "Arm_R": {"rot": (-42, 0, -26)}}),
        (24, {"Spine": {"rot": (5, 0, 0)}, "Head": {"rot": (3, 0, 6)}, "Arm_L": {"rot": (-30, 0, 20)}, "Arm_R": {"rot": (-30, 0, -20)}}),
    ])
    add_action("sad", [
        (1, {"Spine": {"rot": (12, 0, 0)}, "Head": {"rot": (16, 0, -6)}, "Arm_L": {"rot": (10, 0, 8)}, "Arm_R": {"rot": (10, 0, -8)}}),
        (30, {"Spine": {"rot": (16, 0, 0)}, "Head": {"rot": (20, 0, 6)}, "Arm_L": {"rot": (12, 0, 10)}, "Arm_R": {"rot": (12, 0, -10)}}),
        (60, {"Spine": {"rot": (12, 0, 0)}, "Head": {"rot": (16, 0, -6)}, "Arm_L": {"rot": (10, 0, 8)}, "Arm_R": {"rot": (10, 0, -8)}}),
    ])
    add_action("thinking", [
        (1, {"Head": {"rot": (-6, 0, 10)}, "Arm_R": {"rot": (-85, 0, 22)}}),
        (25, {"Head": {"rot": (-10, 0, 14)}, "Arm_R": {"rot": (-92, 0, 26)}}),
        (50, {"Head": {"rot": (-6, 0, 10)}, "Arm_R": {"rot": (-85, 0, 22)}}),
    ])
    add_action("wave", [
        (1, {"Arm_R": {"rot": (-120, 0, -18)}, "Head": {"rot": (0, 0, -8)}}),
        (10, {"Arm_R": {"rot": (-120, 0, -45)}, "Head": {"rot": (0, 0, 8)}}),
        (20, {"Arm_R": {"rot": (-120, 0, -15)}, "Head": {"rot": (0, 0, -8)}}),
        (30, {"Arm_R": {"rot": (-120, 0, -45)}, "Head": {"rot": (0, 0, 8)}}),
        (40, {"Arm_R": {"rot": (0, 0, 0)}, "Head": {"rot": (0, 0, 0)}}),
    ])
    add_action("walk", [
        (1, {"Leg_L": {"rot": (22, 0, 0)}, "Leg_R": {"rot": (-22, 0, 0)}, "Arm_L": {"rot": (-18, 0, 0)}, "Arm_R": {"rot": (18, 0, 0)}}),
        (15, {"Leg_L": {"rot": (-22, 0, 0)}, "Leg_R": {"rot": (22, 0, 0)}, "Arm_L": {"rot": (18, 0, 0)}, "Arm_R": {"rot": (-18, 0, 0)}}),
        (30, {"Leg_L": {"rot": (22, 0, 0)}, "Leg_R": {"rot": (-22, 0, 0)}, "Arm_L": {"rot": (-18, 0, 0)}, "Arm_R": {"rot": (18, 0, 0)}}),
    ])

    bpy.ops.export_scene.gltf(
        filepath=str(MEETHI_GLB),
        export_format="GLB",
        export_animations=True,
        export_nla_strips=True,
        export_morph=True,
        export_morph_normal=False,
        export_apply=False,
    )
    print(f"Exported cute redesigned {MEETHI_GLB} ({MEETHI_GLB.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    build_meethi_madam()
