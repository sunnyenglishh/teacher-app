"""
Pixar/Disney-Style 3D Character Artist Pipeline for "मीठी मैडम / Sweet Madam" (meethi_madam.glb):
- Softly sculpted oval Pixar face (Subsurf L2, subtle cheeks, soft chin, gentle forehead curvature)
- Vertex-color soft-gradient rosy cheek blush (ZERO opaque pink sticker ovals!)
- Sleek, soft side-parted wavy black hair framing both cheeks gracefully + neat low back bun
  decorated with a lush ring of 18 tiny white jasmine flowers (gajra) — ZERO horn bumps!
- Warm almond-shaped Pixar eyes, rich dark-brown iris, double white catchlights, soft curved
  eyeliner/eyelashes, thin gracefully arched dark-brown eyebrows, centered red bindi
- Single soft, natural closed smiling mouth in Basis (teeth/tongue cleanly hidden inside)
  with all 9 Rhubarb phonetic shape keys (A..H, X) + blink + look_left/right/up + happy/angry/surprised
- Smoothly tapered soft arms, slender wrists, sculpted Pixar mitten-hands with thumbs & snug gold bangles
- Properly curved 3D draped pleated magenta silk saree & shoulder-wrapping pallu with thin gold zari border,
  warm gold puffed-sleeve blouse, delicate pearl choker (soft silk/velvet sheen roughness 0.48)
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


def make_mat(name, rgba, roughness=0.48, metallic=0.0, coat=0.0, sheen=0.0, emission=None, use_vcol=False):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if use_vcol:
        vcol = nt.nodes.new(type="ShaderNodeVertexColor")
        vcol.layer_name = "Col"
        nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if coat > 0 and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if sheen > 0 and "Sheen Weight" in bsdf.inputs:
        bsdf.inputs["Sheen Weight"].default_value = sheen
    if emission:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = 0.72
    return mat


def add_smooth_mesh(prim_fn, name, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), mat=None, subsurf=0, **kwargs):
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

    # Warm Pixar/Disney Indian Kindergarten Teacher PBR Palette
    SKIN_RGB = (0.985, 0.795, 0.665)
    BLUSH_RGB = (0.985, 0.565, 0.585)

    m_face = make_mat("FaceSkin", (*SKIN_RGB, 1.0), roughness=0.52, coat=0.04, sheen=0.12, use_vcol=True)
    m_skin = make_mat("Skin", (*SKIN_RGB, 1.0), roughness=0.52, coat=0.04, sheen=0.10)
    m_hair = make_mat("BlackHair", (0.042, 0.032, 0.052, 1.0), roughness=0.36, coat=0.28, sheen=0.18)
    m_brow = make_mat("DarkBrownBrow", (0.085, 0.055, 0.042, 1.0), roughness=0.45)
    m_lash = make_mat("Eyelash", (0.02, 0.015, 0.025, 1.0), roughness=0.30)
    m_saree = make_mat("SareeSilk", (0.86, 0.14, 0.44, 1.0), roughness=0.48, coat=0.12, sheen=0.45)
    m_blouse = make_mat("BlouseGold", (0.97, 0.73, 0.24, 1.0), roughness=0.46, coat=0.10, sheen=0.30)
    m_gold = make_mat("GoldZari", (0.98, 0.80, 0.28, 1.0), roughness=0.22, metallic=0.78)
    m_pearl = make_mat("Pearl", (0.99, 0.97, 0.93, 1.0), roughness=0.16, coat=0.55)
    m_bindi = make_mat("BindiRed", (0.92, 0.07, 0.15, 1.0), roughness=0.22, emission=(0.32, 0.02, 0.04, 1.0))
    m_gajra = make_mat("GajraWhite", (0.99, 0.98, 0.94, 1.0), roughness=0.44, sheen=0.20)
    m_leaf = make_mat("GajraLeaf", (0.14, 0.48, 0.22, 1.0), roughness=0.50)
    m_sandal = make_mat("Sandal", (0.58, 0.30, 0.16, 1.0), roughness=0.42)
    m_eye_white = make_mat("EyeWhite", (0.99, 0.99, 1.0, 1.0), roughness=0.06, coat=0.70)
    m_iris = make_mat("Iris", (0.20, 0.10, 0.045, 1.0), roughness=0.08, coat=0.80)
    m_pupil = make_mat("Pupil", (0.015, 0.015, 0.025, 1.0), roughness=0.04, coat=0.90)
    m_catch = make_mat("Catchlight", (1.0, 1.0, 1.0, 1.0), roughness=0.0, emission=(1, 1, 1, 1))
    m_mouth = make_mat("MouthCavity", (0.26, 0.04, 0.08, 1.0), roughness=0.45)
    m_lip = make_mat("Lips", (0.90, 0.33, 0.42, 1.0), roughness=0.30, coat=0.32)
    m_teeth = make_mat("Teeth", (0.99, 0.99, 1.0, 1.0), roughness=0.12, coat=0.50)
    m_tongue = make_mat("Tongue", (0.95, 0.38, 0.48, 1.0), roughness=0.30, coat=0.35)

    parts = []
    part_bones = []
    def reg(obj, bone_name):
        parts.append(obj)
        part_bones.append((obj, bone_name))
        return obj

    # === 1. PLEATED FLARED MAGENTA SILK SAREE SKIRT + GOLD ZARI HEM BORDER ===
    # Sculpt subtle graceful vertical pleats into a flared A-line skirt (zero rigid cylinder look!)
    skirt = reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_cone_add, "SareeSkirt",
        loc=(0, 0, 0.55), scale=(1.0, 0.86, 1.0), mat=m_saree, subsurf=1,
        vertices=48, radius1=0.34, radius2=0.185, depth=0.96
    ), "Root")
    for v in skirt.data.vertices:
        # Gentle front saree pleats around -Y (front center)
        ang = math.atan2(v.co.x, -v.co.y)
        if abs(ang) < 0.65:
            pleat = 0.008 * math.cos(ang * 14.0) * (1.0 - abs(ang) / 0.65)
            v.co.y -= pleat
        # Smooth organic flare curve toward hem
        t = (0.48 - v.co.z) / 0.96
        flare = 1.0 + 0.06 * (t * t)
        v.co.x *= flare
        v.co.y *= flare

    # Thin ornate gold zari hem border flush with skirt bottom
    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_torus_add, "SareeHemZari",
        loc=(0, 0, 0.088), scale=(0.348, 0.300, 0.14), mat=m_gold, subsurf=0,
        major_segments=48, minor_segments=12, major_radius=1.0, minor_radius=0.055
    ), "Root")
    for side, sx in [("L", -0.105), ("R", 0.105)]:
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Shoe_{side}",
            loc=(sx, -0.05, 0.048), scale=(0.068, 0.112, 0.042), mat=m_sandal, subsurf=0, segments=22, ring_count=14
        ), f"Leg_{side}")

    # === 2. WARM GOLD PUFFED-SLEEVE BLOUSE + CURVED 3D DRAPED PLEATED PALLU ===
    # Natural fitted blouse torso overlapping cleanly into saree waist (z=0.98..1.44)
    blouse = reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_cone_add, "TorsoBlouse",
        loc=(0, 0, 1.20), scale=(1.0, 0.84, 1.0), mat=m_blouse, subsurf=1,
        vertices=36, radius1=0.190, radius2=0.168, depth=0.46
    ), "Spine")
    for v in blouse.data.vertices:
        # Soft feminine waist curve + natural chest contour
        z_norm = (v.co.z + 0.23) / 0.46  # 0 at waist, 1 at collar
        waist_pinch = 1.0 - 0.06 * math.sin(z_norm * math.pi)
        v.co.x *= waist_pinch
        if v.co.y < 0 and 0.35 < z_norm < 0.85:
            v.co.y -= 0.022 * math.sin(((z_norm - 0.35) / 0.50) * math.pi)

    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_uv_sphere_add, "TorsoYoke",
        loc=(0, 0, 1.38), scale=(0.195, 0.148, 0.100), mat=m_blouse, subsurf=1, segments=24, ring_count=16
    ), "Spine")

    # PROPERLY CURVED 3D DRAPED PLEATED PALLU wrapping from right waist -> across chest -> over left shoulder!
    pallu_verts = []
    pallu_faces = []
    zari_verts = []
    zari_faces = []
    n_u = 28  # along drape path (waist -> chest -> over left shoulder -> upper back)
    n_v = 10  # width of pleated pallu
    for iu in range(n_u):
        t = iu / (n_u - 1)  # 0 = right waist, 0.72 = left shoulder crest, 1.0 = upper back
        if t <= 0.74:
            s = t / 0.74
            cx = 0.165 - 0.315 * s
            cz = 1.00 + 0.43 * s + 0.03 * math.sin(s * math.pi)
            # Hug curved front torso seamlessly
            cy = -(0.162 + 0.022 * math.sin(s * math.pi)) * math.sqrt(max(0.18, 1.0 - (cx / 0.22) ** 2))
            ny, nz = -1.0, 0.0
        else:
            s = (t - 0.74) / 0.26
            cx = -0.150
            ang = s * math.pi * 0.85
            cz = 1.43 - 0.16 * (1.0 - math.cos(ang))
            cy = -0.06 + 0.21 * math.sin(ang)
            ny, nz = math.sin(ang), math.cos(ang)

        half_w = 0.072 * (1.0 - 0.18 * t)
        for iv in range(n_v):
            u_w = (iv / (n_v - 1)) * 2.0 - 1.0  # -1..+1 across pallu width
            pleat_bump = 0.0045 * math.cos(u_w * math.pi * 3.0)
            px = cx + u_w * half_w * 0.78
            pz = cz - u_w * half_w * 0.42
            py = cy + ny * (0.010 + pleat_bump)
            pz += nz * (0.010 + pleat_bump)
            pallu_verts.append((px, py, pz))
            # Thin gold zari edge along right/outer border of pallu (iv == 0, 1)
            if iv in (0, 1):
                zari_verts.append((px, py + ny * 0.004, pz + nz * 0.004))

    for iu in range(n_u - 1):
        for iv in range(n_v - 1):
            a = iu * n_v + iv
            b = a + 1
            c = (iu + 1) * n_v + iv + 1
            d = (iu + 1) * n_v + iv
            pallu_faces.append((a, b, c, d))
        za = iu * 2
        zari_faces.append((za, za + 1, za + 3, za + 2))

    def make_custom_mesh(name, verts, faces, mat, thickness=0.010):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(verts, [], faces)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        sol = obj.modifiers.new("Solidify", type="SOLIDIFY")
        sol.thickness = thickness
        bpy.ops.object.modifier_apply(modifier=sol.name)
        bpy.ops.object.shade_smooth()
        obj.data.materials.append(mat)
        obj.select_set(False)
        return obj

    reg(make_custom_mesh("SareePalluDrape", pallu_verts, pallu_faces, m_saree, thickness=0.012), "Spine")
    reg(make_custom_mesh("PalluZariBorder", zari_verts, zari_faces, m_gold, thickness=0.008), "Spine")

    # Delicate snug pearl choker necklace resting softly on collarbone
    for i in range(13):
        ang = math.radians(-108 + i * 18)
        px = 0.084 * math.sin(ang)
        py = -0.078 * math.cos(ang) - 0.012
        pz = 1.448 - 0.012 * math.cos(ang)
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Pearl_{i}",
            loc=(px, py, pz), scale=(0.012, 0.012, 0.012), mat=m_pearl, subsurf=0, segments=10, ring_count=8
        ), "Spine")

    # === 3. SMOOTHLY TAPERED SOFT ARMS + SCULPTED PIXAR MITTEN HANDS + GOLD BANGLES ===
    for side, sx, rot_y, sign in [("L", -0.215, 0.16, -1.0), ("R", 0.215, -0.16, 1.0)]:
        # Natural puffed gold blouse sleeve
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Sleeve_{side}",
            loc=(sx * 0.94, 0, 1.355), scale=(0.082, 0.076, 0.088), mat=m_blouse, subsurf=1, segments=20, ring_count=14
        ), f"Arm_{side}")
        # Smoothly tapered soft arm (subsurf=1 for silky organic silhouette — zero wooden cylinder!)
        arm = reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_cone_add, f"Arm_{side}",
            loc=(sx * 1.13, -0.01, 1.115), rot=(0.06, rot_y, 0), scale=(1.0, 1.0, 1.0),
            mat=m_skin, subsurf=1, vertices=24, radius1=0.034, radius2=0.048, depth=0.44
        ), f"Arm_{side}")
        # Delicate snug gold bangles on slender wrist
        for bi, bz in enumerate([0.920, 0.935]):
            reg(add_smooth_mesh(
                bpy.ops.mesh.primitive_torus_add, f"Bangle_{side}_{bi}",
                loc=(sx * 1.24, -0.022, bz), rot=(0.06, rot_y, 0), scale=(0.040, 0.040, 0.040),
                mat=m_gold, subsurf=0, major_segments=24, minor_segments=10, major_radius=1.0, minor_radius=0.11
            ), f"Arm_{side}")
        # Sculpted soft Pixar mitten-hand (flattened palm + cute thumb, NOT a round ball!)
        hand = reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Hand_{side}",
            loc=(sx * 1.27, -0.028, 0.858), rot=(0.08, rot_y * 0.6, 0), scale=(0.042, 0.026, 0.058),
            mat=m_skin, subsurf=1, segments=16, ring_count=12
        ), f"Arm_{side}")
        # Cute sculpted thumb on inner side of hand
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Thumb_{side}",
            loc=(sx * 1.27 - sign * 0.032, -0.042, 0.870), rot=(0.2, -sign * 0.45, 0),
            scale=(0.017, 0.015, 0.028), mat=m_skin, subsurf=1, segments=12, ring_count=8
        ), f"Arm_{side}")

    # === 4. SLENDER NECK & SOFTLY SCULPTED OVAL PIXAR HEAD WITH VERTEX-COLOR BLUSH ===
    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_cylinder_add, "Neck",
        loc=(0, 0, 1.495), scale=(0.062, 0.062, 0.115), mat=m_skin, subsurf=1, vertices=24
    ), "Spine")

    # Sculpt a genuinely charming Pixar oval head (Subsurf L2): softer jaw, tapered chin, subtle cheeks!
    head = reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_uv_sphere_add, "Head",
        loc=(0, 0, 1.795), scale=(0.270, 0.258, 0.305), mat=m_face, subsurf=2, segments=24, ring_count=18
    ), "Head")
    for v in head.data.vertices:
        # Local coordinates centered at (0, 0, 0) where head center is world z=1.795
        x, y, z = v.co.x, v.co.y, v.co.z
        # Soft oval taper toward lower jaw & gentle sweet chin
        if z < -0.02:
            t = min(1.0, (-z - 0.02) / 0.28)
            jaw_taper = 1.0 - 0.22 * (t ** 1.35)
            v.co.x *= jaw_taper
            if y < 0:
                # Subtle rounded chin forward curve
                v.co.y *= (1.0 - 0.08 * t)
        # Gentle soft fuller Pixar cheeks around z=-0.06, |x|~0.13
        if y < -0.08:
            cheek_w = math.exp(-(((abs(x) - 0.125) / 0.075) ** 2 + ((z + 0.065) / 0.068) ** 2))
            v.co.y -= 0.016 * cheek_w
            v.co.x += math.copysign(0.010 * cheek_w, x)

    # Paint subtle soft-gradient rosy cheek blush via Vertex Colors (ZERO pink oval stickers!)
    vcol_attr = head.data.color_attributes.new(name="Col", type="BYTE_COLOR", domain="CORNER")
    for poly in head.data.polygons:
        for loop_idx in poly.loop_indices:
            v = head.data.vertices[head.data.loops[loop_idx].vertex_index]
            x, y, z = v.co.x, v.co.y, v.co.z
            blush = 0.0
            if y < -0.14:
                d_l = ((x + 0.132) / 0.068) ** 2 + ((z + 0.062) / 0.052) ** 2
                d_r = ((x - 0.132) / 0.068) ** 2 + ((z + 0.062) / 0.052) ** 2
                blush = 0.58 * max(math.exp(-d_l), math.exp(-d_r))
            r = SKIN_RGB[0] * (1.0 - blush) + BLUSH_RGB[0] * blush
            g = SKIN_RGB[1] * (1.0 - blush) + BLUSH_RGB[1] * blush
            b = SKIN_RGB[2] * (1.0 - blush) + BLUSH_RGB[2] * blush
            vcol_attr.data[loop_idx].color = (r, g, b, 1.0)

    # Cute small sculpted button nose
    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_uv_sphere_add, "Nose",
        loc=(0, -0.262, 1.758), scale=(0.025, 0.028, 0.022), mat=m_skin, subsurf=1, segments=14, ring_count=10
    ), "Head")
    # Neat centered small red bindi
    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_uv_sphere_add, "Bindi",
        loc=(0, -0.252, 1.902), scale=(0.015, 0.006, 0.015), mat=m_bindi, subsurf=0, segments=16, ring_count=10
    ), "Head")
    # Delicate ears + gold jhumkas with pearl drops
    for side, sx in [("L", -0.262), ("R", 0.262)]:
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Ear_{side}",
            loc=(sx, 0.012, 1.780), scale=(0.036, 0.032, 0.056), mat=m_skin, subsurf=1, segments=14, ring_count=10
        ), "Head")
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_cone_add, f"Jhumka_{side}",
            loc=(sx * 1.03, 0.0, 1.716), scale=(0.022, 0.022, 0.032), mat=m_gold, subsurf=1, vertices=16
        ), "Head")
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"JhumkaPearl_{side}",
            loc=(sx * 1.03, 0.0, 1.694), scale=(0.010, 0.010, 0.010), mat=m_pearl, subsurf=0, segments=10, ring_count=8
        ), "Head")

    # === 5. SLEEK SIDE-PARTED WAVY BLACK HAIR FRAMING CHEEKS + LOW BUN + LUSH JASMINE GAJRA ===
    # Main sleek hair crown hugging the oval skull (ZERO horn bumps!)
    hair_cap = reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_uv_sphere_add, "HairCrown",
        loc=(0, 0.034, 1.878), scale=(0.286, 0.278, 0.272), mat=m_hair, subsurf=2, segments=22, ring_count=16
    ), "Head")
    # Sculpt a natural diagonal side-parted hairline sweep across the forehead!
    for v in hair_cap.data.vertices:
        if v.co.y < -0.10 and v.co.z < 0.08:
            # Sweep gently down on the left/right temples to frame forehead softly
            sweep = 0.035 * math.sin((v.co.x + 0.06) * 4.5)
            v.co.z += sweep * 0.35

    # Soft wavy cheek-framing hair locks sweeping smoothly down both sides behind ears
    for side, sx, tilt in [("L", -0.232, 0.18), ("R", 0.232, -0.18)]:
        lock = reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"HairWaveSide_{side}",
            loc=(sx, -0.020, 1.815), rot=(0.10, tilt, 0), scale=(0.072, 0.118, 0.195),
            mat=m_hair, subsurf=1, segments=18, ring_count=14
        ), "Head")
        for v in lock.data.vertices:
            # Gentle S-wave curvature framing the cheek gracefully
            v.co.x += math.copysign(0.012 * math.sin(v.co.z * 14.0), sx)

    # Neat low back bun (जूड़ा) + lush ring of 18 delicate white jasmine flowers & tiny green leaves!
    reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_uv_sphere_add, "HairBun",
        loc=(0, 0.285, 1.775), scale=(0.125, 0.108, 0.122), mat=m_hair, subsurf=1, segments=20, ring_count=14
    ), "Head")
    for i in range(18):
        ang = (2 * math.pi * i) / 18
        gx = 0.118 * math.cos(ang)
        gz = 1.775 + 0.118 * math.sin(ang)
        reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"GajraFlower_{i}",
            loc=(gx, 0.236, gz), scale=(0.021, 0.019, 0.021), mat=m_gajra, subsurf=0, segments=10, ring_count=8
        ), "Head")
        if i % 3 == 0:
            reg(add_smooth_mesh(
                bpy.ops.mesh.primitive_uv_sphere_add, f"GajraLeaf_{i}",
                loc=(gx * 1.08, 0.242, 1.775 + 0.128 * math.sin(ang)),
                scale=(0.014, 0.008, 0.014), mat=m_leaf, subsurf=0, segments=8, ring_count=6
            ), "Head")

    # === 6. WARM ALMOND PIXAR EYES + CURVED EYELINER/LASHES + THIN ARCHED DARK-BROWN BROWS ===
    iris_objs, eyelid_objs, brow_objs = [], [], []
    for side, ex, sign in [("L", -0.094, -1.0), ("R", 0.094, 1.0)]:
        # Warm, slightly larger almond-proportioned sclera
        eye = reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Eye_{side}",
            loc=(ex, -0.222, 1.824), scale=(0.064, 0.036, 0.060), mat=m_eye_white, subsurf=1, segments=18, ring_count=12
        ), "Head")
        # Subtle almond taper at outer corner
        for v in eye.data.vertices:
            if v.co.x * sign > 0.02:
                v.co.z += 0.006 * ((v.co.x * sign) / 0.064)

        # Rich dark-brown iris + crisp pupil + bright white specular catchlight sparkles
        iris_objs.append(reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Iris_{side}",
            loc=(ex, -0.252, 1.822), scale=(0.043, 0.016, 0.044), mat=m_iris, subsurf=1, segments=18, ring_count=12
        ), "Head"))
        iris_objs.append(reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Pupil_{side}",
            loc=(ex, -0.264, 1.822), scale=(0.023, 0.010, 0.024), mat=m_pupil, subsurf=0, segments=14, ring_count=10
        ), "Head"))
        iris_objs.append(reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"CatchBig_{side}",
            loc=(ex + 0.014, -0.271, 1.838), scale=(0.0115, 0.006, 0.0115), mat=m_catch, subsurf=0, segments=10, ring_count=8
        ), "Head"))
        iris_objs.append(reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"CatchTiny_{side}",
            loc=(ex - 0.012, -0.270, 1.810), scale=(0.0055, 0.004, 0.0055), mat=m_catch, subsurf=0, segments=8, ring_count=6
        ), "Head"))

        # Soft upper eyelid (smoothly follows eye curve for blink)
        eyelid_objs.append(reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Eyelid_{side}",
            loc=(ex, -0.244, 1.878), scale=(0.066, 0.040, 0.012), mat=m_skin, subsurf=1, segments=16, ring_count=8
        ), "Head"))

        # Soft curved upper eyeliner/eyelash arch with delicate outer wing!
        lash = reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Eyelash_{side}",
            loc=(ex + sign * 0.005, -0.255, 1.869), rot=(0, sign * -0.10, 0),
            scale=(0.068, 0.011, 0.008), mat=m_lash, subsurf=1, segments=18, ring_count=8
        ), "Head")
        for v in lash.data.vertices:
            v.co.z -= (v.co.x ** 2) * 3.9
            if v.co.x * sign > 0.045:
                v.co.z += 0.006  # subtle feminine outer lash flick
        eyelid_objs.append(lash)

        # Smooth, thin, gracefully arched dark-brown eyebrows (NOT flat orange bars!)
        brow = reg(add_smooth_mesh(
            bpy.ops.mesh.primitive_uv_sphere_add, f"Brow_{side}",
            loc=(ex, -0.248, 1.918), rot=(0, sign * -0.08, 0),
            scale=(0.054, 0.009, 0.0065), mat=m_brow, subsurf=1, segments=18, ring_count=8
        ), "Head")
        for v in brow.data.vertices:
            v.co.y += (v.co.x ** 2) * 2.4
            v.co.z -= (v.co.x ** 2) * 4.2  # graceful natural arch!
        brow_objs.append(brow)

    for o in iris_objs:
        vg = o.vertex_groups.new(name="_tag_Iris"); vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
    for o in eyelid_objs:
        vg = o.vertex_groups.new(name="_tag_Eyelid"); vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
    for o in brow_objs:
        vg = o.vertex_groups.new(name="_tag_Brow"); vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")

    # === 7. SINGLE SOFT NATURAL SMILING MOUTH (BASIS = CLOSED GENTLE SMILE) + RHUBARB A..H, X ===
    def sculpt_natural_smile(obj, is_upper=True):
        for v in obj.data.vertices:
            x = v.co.x
            ax = abs(x)
            # Tuck cleanly into face curvature so lips never look like floating stickers!
            v.co.y += (x * x) * 3.4
            taper = max(0.22, 1.0 - (ax / 0.068) ** 2)
            smile_lift = 0.015 * ((x / 0.056) ** 2)
            if is_upper:
                bow = -0.0022 * math.exp(-((x / 0.012) ** 2)) + 0.0030 * math.exp(-(((ax - 0.016) / 0.014) ** 2))
                v.co.z = v.co.z * taper + bow + smile_lift
            else:
                fullness = 0.0028 * math.exp(-((x / 0.030) ** 2))
                v.co.z = v.co.z * taper - fullness + smile_lift

    u_lip = reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_uv_sphere_add, "UpperLip",
        loc=(0, -0.254, 1.648), scale=(0.056, 0.011, 0.0085), mat=m_lip, subsurf=1, segments=22, ring_count=10
    ), "Head")
    l_lip = reg(add_smooth_mesh(
        bpy.ops.mesh.primitive_uv_sphere_add, "LowerLip",
        loc=(0, -0.254, 1.640), scale=(0.052, 0.012, 0.0095), mat=m_lip, subsurf=1, segments=22, ring_count=10
    ), "Head")
    sculpt_natural_smile(u_lip, True)
    sculpt_natural_smile(l_lip, False)

    mouth_parts = [
        ("MouthCavity", reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "MouthCavity", loc=(0, -0.212, 1.644), scale=(0.050, 0.018, 0.006), mat=m_mouth, subsurf=1, segments=16, ring_count=10), "Head")),
        ("UpperTeeth", reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "UpperTeeth", loc=(0, -0.218, 1.647), scale=(0.044, 0.014, 0.009), mat=m_teeth, subsurf=1, segments=14, ring_count=8), "Head")),
        ("Tongue", reg(add_smooth_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "Tongue", loc=(0, -0.218, 1.639), scale=(0.036, 0.015, 0.008), mat=m_tongue, subsurf=1, segments=14, ring_count=8), "Head")),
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
                if v_idx in v_ulip: co.z -= 0.003; co.y += 0.005
                elif v_idx in v_llip: co.z += 0.003; co.y += 0.005
            elif sk_name == "B":
                if v_idx in v_ulip: co.z += 0.011; co.x *= 1.12
                elif v_idx in v_llip: co.z -= 0.011; co.x *= 1.12
                elif v_idx in v_teeth: co.y -= 0.036; co.z += 0.003
                elif v_idx in v_cav: co.y -= 0.034; co.z = 1.644 + (co.z - 1.644) * 2.4
            elif sk_name == "C":
                if v_idx in v_ulip: co.z += 0.015; co.x *= 1.08
                elif v_idx in v_llip: co.z -= 0.024; co.x *= 1.08
                elif v_idx in v_teeth: co.y -= 0.036; co.z += 0.007
                elif v_idx in v_cav: co.y -= 0.038; co.z = 1.640 + (co.z - 1.644) * 3.8
                elif v_idx in v_tongue: co.y -= 0.032; co.z -= 0.010
            elif sk_name == "D":
                if v_idx in v_ulip: co.z += 0.018; co.x *= 1.10
                elif v_idx in v_llip: co.z -= 0.042; co.x *= 1.10
                elif v_idx in v_teeth: co.y -= 0.038; co.z += 0.012
                elif v_idx in v_cav: co.y -= 0.040; co.z = 1.635 + (co.z - 1.644) * 5.2; co.x *= 1.06
                elif v_idx in v_tongue: co.y -= 0.036; co.z -= 0.018
            elif sk_name == "E":
                if v_idx in v_ulip: co.z += 0.014; co.x *= 0.70; co.y -= 0.012
                elif v_idx in v_llip: co.z -= 0.026; co.x *= 0.70; co.y -= 0.012
                elif v_idx in v_cav: co.y -= 0.040; co.x *= 0.72; co.z = 1.640 + (co.z - 1.644) * 3.8
            elif sk_name == "F":
                if v_idx in v_ulip: co.z += 0.007; co.x *= 0.54; co.y -= 0.020
                elif v_idx in v_llip: co.z -= 0.012; co.x *= 0.54; co.y -= 0.020
                elif v_idx in v_cav: co.y -= 0.042; co.x *= 0.50; co.z = 1.642 + (co.z - 1.644) * 2.2
            elif sk_name == "G":
                if v_idx in v_ulip: co.z += 0.014
                elif v_idx in v_teeth: co.y -= 0.040; co.z -= 0.002
                elif v_idx in v_llip: co.y += 0.007; co.z += 0.003
                elif v_idx in v_cav: co.y -= 0.030; co.z = 1.644 + (co.z - 1.644) * 1.9
            elif sk_name == "H":
                if v_idx in v_ulip: co.z += 0.014
                elif v_idx in v_llip: co.z -= 0.020
                elif v_idx in v_cav: co.y -= 0.036; co.z = 1.640 + (co.z - 1.644) * 3.4
                elif v_idx in v_tongue: co.y -= 0.038; co.z += 0.008
            elif sk_name == "blink":
                if v_idx in v_eyelid:
                    co.z = 1.822 + (co.z - 1.878) * 4.2
                    co.y -= 0.012
            elif sk_name == "look_left" and v_idx in v_iris:
                co.x -= 0.020
            elif sk_name == "look_right" and v_idx in v_iris:
                co.x += 0.020
            elif sk_name == "look_up" and v_idx in v_iris:
                co.z += 0.016
            elif sk_name == "angry":
                if v_idx in v_brow:
                    co.z -= 0.026 * max(0.2, 1.0 - abs(co.x) * 4.5)
                    co.y -= 0.006
                if v_idx in v_eyelid:
                    co.z = 1.862 + (co.z - 1.878) * 1.6
            elif sk_name == "happy" and v_idx in v_brow:
                co.z += 0.022
            elif sk_name == "surprised":
                if v_idx in v_brow: co.z += 0.040
                if v_idx in v_eyelid: co.z += 0.012
            sk.data[v_idx].co = co

    # Armature
    bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0))
    arm_obj = bpy.context.active_object
    arm_obj.name = "MeethiRig"
    eb = arm_obj.data.edit_bones
    root = eb[0]; root.name = "Root"; root.head = (0, 0, 0.75); root.tail = (0, 0, 1.05)
    spine = eb.new("Spine"); spine.head = (0, 0, 1.05); spine.tail = (0, 0, 1.48); spine.parent = root
    head_b = eb.new("Head"); head_b.head = (0, 0, 1.48); head_b.tail = (0, 0, 2.05); head_b.parent = spine
    arm_l = eb.new("Arm_L"); arm_l.head = (-0.215, 0, 1.35); arm_l.tail = (-0.31, 0, 0.86); arm_l.parent = spine
    arm_r = eb.new("Arm_R"); arm_r.head = (0.215, 0, 1.35); arm_r.tail = (0.31, 0, 0.86); arm_r.parent = spine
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
    print(f"Exported Pixar-overhauled {MEETHI_GLB} ({MEETHI_GLB.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    build_meethi_madam()
