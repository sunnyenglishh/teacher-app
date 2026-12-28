"""
Builds Guddi the Elephant (guddi_elephant.glb) in Blender 4.x / 5.x (headless).
Strictly follows docs/GUDDI_ELEPHANT_BLUEPRINT.md and matches meethi_madam.glb's
armature / morph-target / animation clip contract.

Strict cultural guardrails:
  - NO tusks, NO crown, NO tilak, NO third eye, NO halo
  - NO extra arms, NO garlands/jewellery/dhoti, NO pot belly
  - Cute baby girl elephant wearing marigold-yellow frock + green leaf clip + green shoes

Usage:
  "D:/Blender/blender.exe" --background --python tools/blender/build_guddi_elephant.py
"""
import math
import os
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

ROOT = Path(__file__).resolve().parent.parent.parent
OUT_GLB = ROOT / "public" / "models" / "guddi_elephant.glb"
RENDER_DIR = Path(os.environ.get("GUDDI_RENDER_DIR", str(ROOT / "tools" / "blender" / "renders")))
RENDER_DIR.mkdir(parents=True, exist_ok=True)
OUT_GLB.parent.mkdir(parents=True, exist_ok=True)


def hex_to_rgba(hex_str: str, alpha: float = 1.0):
    h = hex_str.lstrip("#")
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0
    # Convert sRGB to linear for Blender Principled BSDF
    def to_lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (to_lin(r), to_lin(g), to_lin(b), alpha)


def make_mat(name: str, hex_color: str, roughness: float = 0.62, specular: float = 0.35):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_rgba(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    elif "Specular" in bsdf.inputs:
        bsdf.inputs["Specular"].default_value = specular
    return mat


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def smooth(obj):
    if obj.type != "MESH":
        return
    mesh = obj.data
    n = len(mesh.polygons)
    if n > 0:
        mesh.polygons.foreach_set("use_smooth", [True] * n)
    mesh.update()


def add_uv_sphere(name, loc, scale, mat, segments=20, rings=14, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.data.materials.append(mat)
    smooth(obj)
    return obj


def add_cone_frustum(name, loc, r1, r2, depth, mat, verts=22, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cone_add(
        vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot,
        end_fill_type="NGON"
    )
    obj = bpy.context.active_object
    obj.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.data.materials.append(mat)
    smooth(obj)
    return obj


def add_torus(name, loc, major_r, minor_r, mat, major_seg=22, minor_seg=10, rot=(0, 0, 0), scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=major_seg, minor_segments=minor_seg,
        major_radius=major_r, minor_radius=minor_r,
        location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.data.materials.append(mat)
    smooth(obj)
    return obj


def create_lathe_frock(name, mat):
    """Cute flared marigold-yellow A-line frock (no pot belly, clean kid silhouette)."""
    bm = bmesh.new()
    segs = 24
    # Profile (radius, z) from hem up to neck
    profile = [
        (0.39, 0.34),
        (0.37, 0.38),
        (0.33, 0.48),
        (0.28, 0.62),
        (0.25, 0.74),
        (0.23, 0.84),
        (0.20, 0.90),
        (0.14, 0.93),
    ]
    rings = []
    for r, z in profile:
        ring = []
        for i in range(segs):
            ang = 2.0 * math.pi * i / segs
            # Tiny playful scallop pleat wave near the bottom hem
            pleat = 1.0 + (0.045 if z < 0.45 else 0.015 if z < 0.6 else 0.0) * math.cos(8 * ang)
            x = r * pleat * math.cos(ang)
            y = r * pleat * 0.88 * math.sin(ang)
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)

    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        for i in range(segs):
            j = (i + 1) % segs
            bm.faces.new((r0[i], r0[j], r1[j], r1[i]))

    # Cap bottom slightly recessed and top neck
    b_center = bm.verts.new((0, 0, 0.37))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((rings[0][j], rings[0][i], b_center))
    t_center = bm.verts.new((0, 0, 0.92))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((rings[-1][i], rings[-1][j], t_center))

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    bmesh_recalc = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(bmesh_recalc)
    bmesh_recalc.data.materials.append(mat)
    smooth(bmesh_recalc)
    return bmesh_recalc


def create_trunk_mesh(name, mat):
    """
    Claude's exact quadratic Bezier baby trunk (R = 0.35, head center at (0, -0.02, 1.19)):
    Short, centered, tapered (0.18R -> 0.10R) with a tiny joyful curl & round sphere tip!
    100% clear of BOTH eyes, BOTH cheeks, AND the full smile!
    """
    R = 0.35
    head_c = Vector((0.0, -0.02, 1.19))
    p0 = Vector((0.0, -0.92, -0.05)) * R + head_c
    p1 = Vector((0.0, -1.28, -0.34)) * R + head_c
    p2 = Vector((0.20, -1.30, -0.14)) * R + head_c

    bm = bmesh.new()
    n = 16
    seg = 20
    rings = []
    for i in range(n + 1):
        t = i / n
        p = ((1 - t) ** 2) * p0 + 2 * (1 - t) * t * p1 + (t ** 2) * p2
        d = (2 * (1 - t) * (p1 - p0) + 2 * t * (p2 - p1)).normalized()
        x = Vector((1.0, 0.0, 0.0))
        u = (x - d * x.dot(d)).normalized()
        r = (0.18 - 0.08 * t) * R
        rings.append([bm.verts.new(p + Matrix.Rotation(2.0 * math.pi * j / seg, 3, d) @ u * r) for j in range(seg)])

    for a, b in zip(rings, rings[1:]):
        for j in range(seg):
            bm.faces.new((a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]))

    # Smooth rounded dome tip sphere at p2 (radius 0.10 * R)
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=10, radius=0.10 * R, matrix=Matrix.Translation(p2))
    # Seal base inside head
    b_center = bm.verts.new(p0 + Vector((0.0, 0.04, 0.0)))
    for j in range(seg):
        bm.faces.new((rings[0][(j + 1) % seg], rings[0][j], b_center))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    smooth(obj)
    return obj


def create_ear_pair(mat_outer, mat_inner):
    """Big, soft, slightly back-angled baby elephant ears (left & right)."""
    ears = []
    for side, sgn in (("L", 1.0), ("R", -1.0)):
        # Outer fan ear
        outer = add_uv_sphere(
            f"ear_{side}",
            loc=(sgn * 0.45, 0.08, 1.22),
            scale=(0.24, 0.075, 0.31),
            mat=mat_outer,
            segments=20,
            rings=14,
            rot=(0.06, sgn * 0.14, sgn * -0.36),
        )
        # Soft pink inner pad slightly forward on the ear
        inner = add_uv_sphere(
            f"ear_inner_{side}",
            loc=(sgn * 0.435, 0.028, 1.205),
            scale=(0.175, 0.042, 0.23),
            mat=mat_inner,
            segments=16,
            rings=12,
            rot=(0.06, sgn * 0.14, sgn * -0.36),
        )
        ears.append((side, outer, inner))
    return ears


def create_leaf_clip(mat_leaf):
    """Cute sculpted double-leaf green hair clip seated flat & snug against upper-right side of head (lowered -0.07)."""
    l1 = add_uv_sphere(
        "leaf_clip_1",
        loc=(-0.225, -0.145, 1.435),
        scale=(0.095, 0.025, 0.048),
        mat=mat_leaf,
        segments=14,
        rings=10,
        rot=(-0.18, 0.55, -0.45),
    )
    l2 = add_uv_sphere(
        "leaf_clip_2",
        loc=(-0.175, -0.185, 1.475),
        scale=(0.068, 0.020, 0.036),
        mat=mat_leaf,
        segments=14,
        rings=10,
        rot=(-0.22, 0.25, -0.35),
    )
    return [l1, l2]


def build_armature():
    arm_data = bpy.data.armatures.new("GuddiArmature")
    arm_obj = bpy.data.objects.new("GuddiArmature", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones

    def bone(name, head, tail, parent=None):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent:
            b.parent = eb[parent]
        return b

    root = bone("Root", (0, 0, 0.0), (0, 0, 0.36))
    spine = bone("Spine", (0, 0, 0.36), (0, 0, 0.89), "Root")
    head = bone("Head", (0, 0, 0.89), (0, 0, 1.51), "Spine")

    bone("Ear_L", (0.28, 0.07, 1.22), (0.60, 0.14, 1.25), "Head")
    bone("Ear_R", (-0.28, 0.07, 1.22), (-0.60, 0.14, 1.25), "Head")

    # 3 trunk bones matching Claude's exact short Bezier trunk (head_c=(0,-0.02,1.19), R=0.35)
    bone("Trunk_1", (0.0, -0.342, 1.172), (0.0, -0.468, 1.071), "Head")
    bone("Trunk_2", (0.0, -0.468, 1.071), (0.035, -0.471, 1.106), "Trunk_1")
    bone("Trunk_3", (0.035, -0.471, 1.106), (0.070, -0.475, 1.141), "Trunk_2")

    # Two short chubby arms flared gently outward outside frock (A-pose)
    bone("Arm_L", (0.27, 0.0, 0.81), (0.56, -0.02, 0.62), "Spine")
    bone("Arm_R", (-0.27, 0.0, 0.81), (-0.56, -0.02, 0.62), "Spine")

    # Two short sturdy legs
    bone("Leg_L", (0.145, 0.0, 0.38), (0.145, 0.0, 0.04), "Root")
    bone("Leg_R", (-0.145, 0.0, 0.38), (-0.145, 0.0, 0.04), "Root")

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm_obj


def bind_rigid(obj, arm_obj, bone_name):
    vg = obj.vertex_groups.new(name=bone_name)
    all_idx = [v.index for v in obj.data.vertices]
    vg.add(all_idx, 1.0, "REPLACE")
    mod = obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj
    obj.parent = arm_obj


def bind_trunk_smooth(trunk_obj, arm_obj):
    vg1 = trunk_obj.vertex_groups.new(name="Trunk_1")
    vg2 = trunk_obj.vertex_groups.new(name="Trunk_2")
    vg3 = trunk_obj.vertex_groups.new(name="Trunk_3")
    for v in trunk_obj.data.vertices:
        # Blend smoothly from root (y=-0.34, x=0) forward & up to tip (x=0.07, y=-0.475)
        t = max(0.0, min(1.0, ((-v.co.y - 0.34) / 0.15) * 0.65 + (max(0.0, v.co.x) / 0.07) * 0.35))
        if t < 0.42:
            w1 = 1.0 - (t / 0.42) * 0.5
            w2 = 1.0 - w1
            vg1.add([v.index], w1, "REPLACE")
            vg2.add([v.index], w2, "REPLACE")
        else:
            u = (t - 0.42) / 0.58
            w2 = max(0.0, 1.0 - u)
            w3 = 1.0 - w2
            vg2.add([v.index], w2, "REPLACE")
            vg3.add([v.index], w3, "REPLACE")
    mod = trunk_obj.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj
    trunk_obj.parent = arm_obj


def add_head_morph_keys(head_obj):
    """
    Adds Rhubarb lip-sync shape keys (X, A..H) + expression keys on the unified 'head' mesh,
    matching meethi_madam.glb's exact morph target contract!
    """
    head_obj.shape_key_add(name="Basis", from_mix=False)
    basis = head_obj.data.shape_keys.key_blocks["Basis"]

    # Mouth center in world coords: (0.0, -0.348, 1.048)
    mouth_targets = {
        "X": (0.0, 0.0, 0.0),      # Rest / closed smile
        "A": (0.0, -0.008, -0.014),  # Closed bilabial / slightly parted
        "B": (0.012, -0.012, -0.024), # Wide consonants / EE
        "C": (0.014, -0.016, -0.042), # Open EH/AE
        "D": (0.018, -0.020, -0.056), # Wide open AA
        "E": (-0.012, -0.022, -0.040), # Round OH
        "F": (-0.022, -0.026, -0.026), # Puckered OO/W
        "G": (0.006, -0.012, -0.022),  # F/V lip
        "H": (0.008, -0.016, -0.036),  # L open
        "happy": (0.024, -0.010, 0.018),
        "angry": (-0.006, 0.0, -0.016),
        "surprised": (-0.014, -0.020, -0.048),
    }

    for kname, (dx_w, dy, dz) in mouth_targets.items():
        sk = head_obj.shape_key_add(name=kname, from_mix=False)
        sk.value = 0.0
        for i, v in enumerate(basis.data):
            x, y, z = v.co.x, v.co.y, v.co.z
            # Affect lower-front smile region ONLY (head_c=(0,-0.02,1.19), mouth at z~0.998)
            if y < -0.18 and 0.88 < z < 1.08 and abs(x) < 0.22:
                falloff = math.exp(-((x / 0.14) ** 2 + ((z - 0.995) / 0.065) ** 2))
                sx = dx_w * (1.0 if x >= 0 else -1.0) * min(1.0, abs(x) / 0.08)
                jaw = 1.0 if z < 1.00 else 0.15
                if kname == "happy":
                    sk.data[i].co = Vector((x + sx * falloff, y + dy * falloff, z + dz * falloff * (abs(x) / 0.12)))
                else:
                    sk.data[i].co = Vector((x + sx * falloff, y + dy * falloff * jaw, z + dz * falloff * jaw))
    head_obj.active_shape_key_index = 0


def add_simple_morphs(obj, names_and_fn):
    obj.shape_key_add(name="Basis", from_mix=False)
    basis = obj.data.shape_keys.key_blocks["Basis"]
    for kname, fn in names_and_fn.items():
        sk = obj.shape_key_add(name=kname, from_mix=False)
        sk.value = 0.0
        for i, v in enumerate(basis.data):
            sk.data[i].co = fn(v.co)
    obj.active_shape_key_index = 0


def join_objects(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    res = bpy.context.active_object
    res.name = name
    res.data.name = name
    # CRITICAL: Apply location/rot/scale so vertex coordinates are true world space
    # before adding shape keys & binding armature!
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    smooth(res)
    return res


def create_actions(arm_obj):
    """Creates all 12 animation clips matching meethi_madam.glb as pushed NLA tracks."""
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    pb = arm_obj.pose.bones
    for b in pb:
        b.rotation_mode = "XYZ"

    def reset_pose():
        for b in pb:
            b.location = (0, 0, 0)
            b.rotation_euler = (0, 0, 0)
            b.scale = (1, 1, 1)

    def key_all(frame):
        for b in pb:
            b.keyframe_insert(data_path="rotation_euler", frame=frame)
            if b.name in ("Root", "Spine"):
                b.keyframe_insert(data_path="location", frame=frame)

    def push_action(name, duration_frames, pose_fn):
        act = bpy.data.actions.new(name=name)
        arm_obj.animation_data_create()
        arm_obj.animation_data.action = act
        step = 6
        frames = list(range(1, duration_frames + 1, step))
        if frames[-1] != duration_frames:
            frames.append(duration_frames)
        for fr in frames:
            t = (fr - 1) / max(1, duration_frames - 1)
            reset_pose()
            pose_fn(t)
            key_all(fr)
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, 1, act)
        strip.name = name
        arm_obj.animation_data.action = None

    def s(t, freq=1.0, phase=0.0):
        return math.sin(2.0 * math.pi * (t * freq + phase))

    def idle(t):
        pb["Spine"].location = (0, 0, 0.012 * s(t))
        pb["Head"].rotation_euler = (0.03 * s(t), 0.0, 0.035 * s(t, 1, 0.25))
        pb["Ear_L"].rotation_euler = (0, 0, 0.07 * s(t, 1, 0.1))
        pb["Ear_R"].rotation_euler = (0, 0, -0.07 * s(t, 1, 0.1))
        # Keep trunk playfully lifted/outward (never droop over her smiling mouth!)
        pb["Trunk_1"].rotation_euler = (-0.06 + 0.04 * s(t), 0, 0.03 * s(t, 1, 0.25))
        pb["Trunk_2"].rotation_euler = (-0.05 + 0.04 * s(t, 1, 0.2), 0, 0.04 * s(t))
        # Keep arms comfortably outward outside the marigold frock!
        pb["Arm_L"].rotation_euler = (0.04 * s(t), 0.0, 0.24 + 0.05 * s(t))
        pb["Arm_R"].rotation_euler = (-0.04 * s(t), 0.0, -0.24 - 0.05 * s(t))

    def talking(t):
        pb["Spine"].location = (0, 0, 0.015 * abs(s(t, 2)))
        pb["Head"].rotation_euler = (0.05 * s(t, 2), 0.03 * s(t, 1), 0.06 * s(t, 1, 0.2))
        pb["Ear_L"].rotation_euler = (0, 0, 0.10 * s(t, 2))
        pb["Ear_R"].rotation_euler = (0, 0, -0.10 * s(t, 2))
        # Gentle playful bob UP/SIDE (never covers mouth!)
        pb["Trunk_1"].rotation_euler = (-0.09 + 0.05 * s(t, 2), 0, 0.05 * s(t))
        pb["Trunk_2"].rotation_euler = (-0.06 + 0.04 * s(t, 2), 0, 0.04 * s(t))
        # Arms swing cleanly OUTSIDE frock (opposite signs fixed!)
        pb["Arm_L"].rotation_euler = (-0.28 + 0.14 * s(t, 2), -0.12, 0.34)
        pb["Arm_R"].rotation_euler = (-0.12 * s(t, 1), 0.08, -0.28)

    def happy_jump(t):
        hop = abs(s(t, 2))
        pb["Root"].location = (0, 0, 0.16 * hop)
        pb["Ear_L"].rotation_euler = (0, 0, 0.34 * hop)
        pb["Ear_R"].rotation_euler = (0, 0, -0.34 * hop)
        pb["Trunk_1"].rotation_euler = (-0.35 * hop, 0, 0)
        pb["Trunk_2"].rotation_euler = (-0.30 * hop, 0, 0)
        pb["Arm_L"].rotation_euler = (-0.85 * hop, 0, 0.45 * hop)
        pb["Arm_R"].rotation_euler = (-0.85 * hop, 0, -0.45 * hop)
        pb["Leg_L"].rotation_euler = (0.25 * hop, 0, 0)
        pb["Leg_R"].rotation_euler = (-0.25 * hop, 0, 0)

    def angry(t):
        # Gentle puzzled head tilt (never scary for 3-year-olds!)
        w = s(t, 2)
        pb["Head"].rotation_euler = (0.10, 0.22, 0.06 * w)
        pb["Ear_L"].rotation_euler = (0, 0, -0.18)
        pb["Ear_R"].rotation_euler = (0, 0, 0.18)
        pb["Trunk_1"].rotation_euler = (0.12, 0, 0.10 * w)
        pb["Arm_L"].rotation_euler = (0.15, 0, 0.22)
        pb["Arm_R"].rotation_euler = (0.15, 0, -0.22)

    def counting(t):
        b = s(t, 3)
        pb["Head"].rotation_euler = (0.08 * b, 0, -0.05)
        pb["Arm_R"].rotation_euler = (-0.95 - 0.15 * b, 0.35, -0.32)
        pb["Trunk_1"].rotation_euler = (-0.18 * abs(b), 0, 0.08 * b)
        pb["Ear_L"].rotation_euler = (0, 0, 0.10 * b)
        pb["Ear_R"].rotation_euler = (0, 0, -0.10 * b)

    def facepalm(t):
        p = math.sin(math.pi * t)
        pb["Head"].rotation_euler = (0.22 * p, -0.08 * p, 0)
        pb["Trunk_1"].rotation_euler = (-0.42 * p, 0, -0.15 * p)
        pb["Arm_R"].rotation_euler = (-1.15 * p, 0.35 * p, -0.42 * p)
        pb["Ear_L"].rotation_euler = (0, 0, -0.15 * p)
        pb["Ear_R"].rotation_euler = (0, 0, 0.15 * p)

    def celebrate(t):
        hop = abs(s(t, 3))
        pb["Root"].location = (0, 0, 0.18 * hop)
        pb["Spine"].rotation_euler = (0, 0, 0.22 * s(t, 2))
        pb["Ear_L"].rotation_euler = (0, 0, 0.40 * hop)
        pb["Ear_R"].rotation_euler = (0, 0, -0.40 * hop)
        pb["Trunk_1"].rotation_euler = (-0.42 * hop, 0, 0.16 * s(t, 2))
        pb["Trunk_2"].rotation_euler = (-0.32 * hop, 0, 0)
        pb["Arm_L"].rotation_euler = (-1.25 - 0.20 * hop, 0, 0.48)
        pb["Arm_R"].rotation_euler = (-1.25 - 0.20 * hop, 0, -0.48)

    def sneeze(t):
        # Cute little trunk wiggle sneeze upward/aside (never spray toward camera)
        if t < 0.55:
            u = t / 0.55
            pb["Head"].rotation_euler = (-0.25 * u, 0, 0)
            pb["Trunk_1"].rotation_euler = (-0.35 * u, 0, 0.15 * u)
        else:
            u = math.sin(math.pi * (t - 0.55) / 0.45)
            pb["Head"].rotation_euler = (0.30 * u, 0.10 * u, 0)
            pb["Trunk_1"].rotation_euler = (0.28 * u, 0, 0.30 * u)
            pb["Ear_L"].rotation_euler = (0, 0, 0.32 * u)
            pb["Ear_R"].rotation_euler = (0, 0, -0.32 * u)

    def sad(t):
        w = s(t)
        pb["Head"].rotation_euler = (0.20 + 0.04 * w, 0, 0.05 * w)
        pb["Ear_L"].rotation_euler = (0, 0, -0.22)
        pb["Ear_R"].rotation_euler = (0, 0, 0.22)
        pb["Trunk_1"].rotation_euler = (0.18, 0, 0)

    def thinking(t):
        w = s(t)
        pb["Head"].rotation_euler = (-0.06, 0.18, 0.06 * w)
        pb["Trunk_2"].rotation_euler = (-0.25 + 0.08 * w, 0, 0.15)
        pb["Arm_R"].rotation_euler = (-0.75, 0.22, -0.25)

    def wave(t):
        pb["Arm_L"].rotation_euler = (-1.15, 0, 0.45 + 0.35 * s(t, 3))
        pb["Ear_L"].rotation_euler = (0, 0, 0.22 * abs(s(t, 2)))
        pb["Ear_R"].rotation_euler = (0, 0, -0.22 * abs(s(t, 2)))
        pb["Head"].rotation_euler = (0, -0.08, 0.05 * s(t, 2))

    def walk(t):
        w = s(t, 2)
        pb["Leg_L"].rotation_euler = (0.38 * w, 0, 0)
        pb["Leg_R"].rotation_euler = (-0.38 * w, 0, 0)
        pb["Arm_L"].rotation_euler = (-0.32 * w, 0, 0.08)
        pb["Arm_R"].rotation_euler = (0.32 * w, 0, -0.08)
        pb["Root"].location = (0, 0, 0.045 * abs(w))
        pb["Ear_L"].rotation_euler = (0, 0, 0.16 * abs(w))
        pb["Ear_R"].rotation_euler = (0, 0, -0.16 * abs(w))

    push_action("idle", 48, idle)
    push_action("talking", 36, talking)
    push_action("happy_jump", 36, happy_jump)
    push_action("angry", 36, angry)
    push_action("counting", 42, counting)
    push_action("facepalm", 42, facepalm)
    push_action("celebrate", 48, celebrate)
    push_action("sneeze", 42, sneeze)
    push_action("sad", 48, sad)
    push_action("thinking", 48, thinking)
    push_action("wave", 36, wave)
    push_action("walk", 32, walk)

    reset_pose()
    bpy.ops.object.mode_set(mode="OBJECT")


def setup_studio_and_render(scene):
    # Pick best available render engine cleanly across Blender 4.x / 5.x
    for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT", "CYCLES"):
        try:
            scene.render.engine = eng
            break
        except TypeError:
            continue
    scene.render.resolution_x = 768
    scene.render.resolution_y = 768
    scene.render.image_settings.file_format = "PNG"
    scene.render.film_transparent = False
    if scene.render.engine == "CYCLES":
        scene.cycles.samples = 24
        scene.cycles.use_denoising = False

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.94, 0.97, 1.0, 1.0)
    bg.inputs["Strength"].default_value = 0.85

    def add_light(name, kind, loc, rot, energy, size=2.0):
        ld = bpy.data.lights.new(name, type=kind)
        ld.energy = energy
        if hasattr(ld, "size"):
            ld.size = size
        lo = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = rot

    add_light("Key", "AREA", (2.4, -3.2, 2.8), (1.05, 0.0, 0.62), 165, 2.2)
    add_light("Fill", "AREA", (-2.6, -2.5, 1.8), (1.20, 0.0, -0.78), 65, 2.8)
    add_light("Rim", "AREA", (0.2, 2.6, 2.6), (-1.15, 0.0, 0.0), 115, 2.0)

    def aim_cam(cam_obj, target):
        direction = Vector(target) - cam_obj.location
        rot_quat = direction.to_track_quat("-Z", "Y")
        cam_obj.rotation_euler = rot_quat.to_euler()

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.lens = 45
    cam = bpy.data.objects.new("PreviewCam", cam_data)
    bpy.context.collection.objects.link(cam)
    scene.camera = cam

    views = [
        ("guddi_front.png", (0.0, -3.65, 0.96), (0.0, 0.0, 0.90)),
        ("guddi_3q.png", (1.85, -3.15, 1.15), (0.0, 0.0, 0.90)),
        ("guddi_side.png", (3.55, 0.0, 0.96), (0.0, 0.0, 0.90)),
    ]
    for fname, loc, tgt in views:
        cam.location = loc
        aim_cam(cam, tgt)
        scene.render.filepath = str(RENDER_DIR / fname)
        bpy.ops.render.render(write_still=True)

    # Remove preview lights & camera before GLB export
    for obj in list(bpy.data.objects):
        if obj.type in ("LIGHT", "CAMERA"):
            bpy.data.objects.remove(obj, do_unlink=True)


def create_curved_eyebrow(name, sgn, mat):
    """Thin, softly arched happy eyebrow curving snugly over the forehead (no blocky floating bars!)."""
    bm = bmesh.new()
    steps = 10
    thick = 0.0085
    top_row = []
    bot_row = []
    for i in range(steps + 1):
        t = i / steps  # 0 inner -> 1 outer
        x = sgn * (0.088 + t * 0.115)
        # Cute high gentle arch peaking near middle (lowered -0.07 with head)
        z = 1.335 + 0.026 * math.sin(math.pi * t) - 0.010 * t
        # Exact ellipsoid surface for head (center (0,-0.02,1.19), radii (0.37,0.33,0.34))
        dx = x / 0.37
        dz = (z - 1.19) / 0.34
        y = -0.02 - 0.33 * math.sqrt(max(0.05, 1.0 - dx * dx - dz * dz)) - 0.010
        top_row.append(bm.verts.new((x, y, z + thick)))
        bot_row.append(bm.verts.new((x, y, z - thick)))
    for i in range(steps):
        if sgn > 0:
            bm.faces.new((top_row[i], bot_row[i], bot_row[i + 1], top_row[i + 1]))
        else:
            bm.faces.new((top_row[i + 1], bot_row[i + 1], bot_row[i], top_row[i]))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    smooth(obj)
    return obj


def create_happy_smile_mouth(mat_mouth, mat_tongue, mat_lip_rim):
    """
    Matches guddi_elephant_turnaround_1798485653195.jpg:
    Wide, joyful upturned smile on uniform powder-blue face (NO pale white chin egg!),
    flush curved pink tongue inside (never poking out in side view), and soft smile rim!
    """
    bm = bmesh.new()
    segs_x = 22
    segs_y = 8
    verts_grid = []
    # Head center lowered by ~0.2R (0.07m) so chin kisses collar — zero neck stalk!
    def head_y(x, z):
        dx = x / 0.37
        dz = (z - 1.19) / 0.34
        val = max(0.05, 1.0 - dx * dx - dz * dz)
        return -0.02 - 0.33 * math.sqrt(val)

    for iy in range(segs_y + 1):
        v = iy / segs_y
        row = []
        for ix in range(segs_x + 1):
            u = (ix / segs_x) * 2.0 - 1.0  # -1..+1
            x = u * 0.105  # Claude: ~0.30R half-width
            # Joyful upturned smile at z = -0.55R (= 1.19 - 0.1925 = 0.9975) with fully visible top curve!
            lift = 0.052 * (u * u)
            z_top = 1.008 + lift
            drop = 0.074 * (max(0.0, 1.0 - u * u) ** 0.72)
            z_bot = z_top - drop
            z = z_top * (1.0 - v) + z_bot * v
            y = head_y(x, z) - 0.004  # Flush right on skin!
            row.append(bm.verts.new((x, y, z)))
        verts_grid.append(row)

    for iy in range(segs_y):
        for ix in range(segs_x):
            bm.faces.new((verts_grid[iy][ix], verts_grid[iy + 1][ix], verts_grid[iy + 1][ix + 1], verts_grid[iy][ix + 1]))

    mesh = bpy.data.meshes.new("mouth_cav")
    bm.to_mesh(mesh)
    bm.free()
    mouth_obj = bpy.data.objects.new("mouth_cav", mesh)
    bpy.context.collection.objects.link(mouth_obj)
    mouth_obj.data.materials.append(mat_mouth)
    smooth(mouth_obj)

    # Flat curved rosy tongue resting flush INSIDE lower half of smile (zero side protrusion!)
    bm_t = bmesh.new()
    tg_x, tg_y = 14, 5
    t_grid = []
    for iy in range(tg_y + 1):
        v = iy / tg_y
        row = []
        for ix in range(tg_x + 1):
            u = (ix / tg_x) * 2.0 - 1.0
            x = u * 0.058
            z_top = 0.968 + 0.016 * (1.0 - u * u)
            z_bot = 0.938 + 0.018 * (u * u)
            z = z_top * (1.0 - v) + z_bot * v
            y = head_y(x, z) - 0.0065
            row.append(bm_t.verts.new((x, y, z)))
        t_grid.append(row)
    for iy in range(tg_y):
        for ix in range(tg_x):
            bm_t.faces.new((t_grid[iy][ix], t_grid[iy + 1][ix], t_grid[iy + 1][ix + 1], t_grid[iy][ix + 1]))
    tm = bpy.data.meshes.new("tongue")
    bm_t.to_mesh(tm)
    bm_t.free()
    tongue_obj = bpy.data.objects.new("tongue", tm)
    bpy.context.collection.objects.link(tongue_obj)
    tongue_obj.data.materials.append(mat_tongue)
    smooth(tongue_obj)

    # Soft thin upper smile line curving all the way across for crisp Pixar polish!
    bm_l = bmesh.new()
    l_top, l_bot = [], []
    for ix in range(segs_x + 1):
        u = (ix / segs_x) * 2.0 - 1.0
        x = u * 0.120
        z = 1.008 + 0.056 * (u * u)
        y = head_y(x, z) - 0.007
        w = 0.005 * (1.0 - 0.35 * abs(u))
        l_top.append(bm_l.verts.new((x, y, z + w)))
        l_bot.append(bm_l.verts.new((x, y, z - w)))
    for ix in range(segs_x):
        bm_l.faces.new((l_top[ix], l_bot[ix], l_bot[ix + 1], l_top[ix + 1]))
    lm = bpy.data.meshes.new("lip_rim")
    bm_l.to_mesh(lm)
    bm_l.free()
    lip_obj = bpy.data.objects.new("lip_rim", lm)
    bpy.context.collection.objects.link(lip_obj)
    lip_obj.data.materials.append(mat_lip_rim)
    smooth(lip_obj)

    return mouth_obj, tongue_obj, lip_obj


def main():
    clear_scene()
    scene = bpy.context.scene

    # Exact flat color palette from GUDDI_ELEPHANT_BLUEPRINT.md (zero textures!)
    m_skin = make_mat("GuddiSkin", "#A9C4E2", roughness=0.62)
    m_skin_shade = make_mat("GuddiSkinShade", "#8AA8CC", roughness=0.68)
    m_inner_ear = make_mat("GuddiInnerEar", "#F7B6C2", roughness=0.70)
    m_cheek = make_mat("GuddiCheeks", "#F59AA8", roughness=0.76)
    m_muzzle = make_mat("GuddiMuzzle", "#D5E3F3", roughness=0.64)
    m_eye = make_mat("GuddiEyes", "#2B2342", roughness=0.10, specular=0.85)
    m_white = make_mat("GuddiHighlight", "#FFFFFF", roughness=0.06, specular=0.90)
    m_mouth = make_mat("GuddiMouth", "#7A2E45", roughness=0.55)
    m_tongue = make_mat("GuddiTongue", "#F06C7F", roughness=0.50)
    m_frock = make_mat("GuddiFrock", "#FFA51F", roughness=0.66)
    m_trim = make_mat("GuddiTrim", "#FFF1C7", roughness=0.68)
    m_leaf = make_mat("GuddiLeafShoes", "#4CAF50", roughness=0.58)
    m_brow = make_mat("GuddiBrows", "#4F6789", roughness=0.60)

    # 1. Head lowered by 0.2R (center z=1.19) so chin kisses collar — ZERO neck stalk!
    R = 0.35
    head_base = add_uv_sphere("head_base", (0, -0.02, 1.19), (0.37, 0.33, 0.34), m_skin, segments=28, rings=20)
    # Claude: thin blush ovals (0.15x0.09R, depth 0.02R) at x=±0.62R, z=-0.28R in soft pink #F59AA8
    cheek_l = add_uv_sphere("cheek_l", (0.62 * R, -0.252, 1.19 - 0.28 * R), (0.15 * R, 0.032 * R, 0.09 * R), m_cheek, segments=14, rings=10, rot=(0.08, 0, -0.68))
    cheek_r = add_uv_sphere("cheek_r", (-0.62 * R, -0.252, 1.19 - 0.28 * R), (0.15 * R, 0.032 * R, 0.09 * R), m_cheek, segments=14, rings=10, rot=(0.08, 0, 0.68))
    mouth_cav, tongue, lip_rim = create_happy_smile_mouth(m_mouth, m_tongue, m_brow)
    head_obj = join_objects([head_base, cheek_l, cheek_r, mouth_cav, tongue, lip_rim], "head")
    add_head_morph_keys(head_obj)

    # 2. Claude's softer lower eyes: x=±0.38R, z=+0.03R, sclera 0.21x0.25R, iris 0.17x0.21R, ONE big catchlight (0.055R)
    ex = 0.38 * R
    ez = 1.19 + 0.03 * R
    scl_l = add_uv_sphere("scl_l", (ex, -0.292, ez), (0.21 * R, 0.042, 0.25 * R), m_white, segments=16, rings=12)
    scl_r = add_uv_sphere("scl_r", (-ex, -0.292, ez), (0.21 * R, 0.042, 0.25 * R), m_white, segments=16, rings=12)
    eye_l = add_uv_sphere("eye_l", (ex - 0.008, -0.318, ez - 0.004), (0.17 * R, 0.032, 0.21 * R), m_eye, segments=16, rings=12)
    eye_r = add_uv_sphere("eye_r", (-ex + 0.008, -0.318, ez - 0.004), (0.17 * R, 0.032, 0.21 * R), m_eye, segments=16, rings=12)
    hl_l1 = add_uv_sphere("hl_l1", (ex - 0.022, -0.345, ez + 0.026), (0.055 * R, 0.010, 0.055 * R), m_white, segments=10, rings=8)
    hl_r1 = add_uv_sphere("hl_r1", (-ex - 0.008, -0.345, ez + 0.026), (0.055 * R, 0.010, 0.055 * R), m_white, segments=10, rings=8)
    eyes_iris = join_objects([scl_l, scl_r, eye_l, eye_r, hl_l1, hl_r1], "eyes_iris")
    add_simple_morphs(eyes_iris, {
        "look_left": lambda c: Vector((c.x + 0.012, c.y, c.z)),
        "look_right": lambda c: Vector((c.x - 0.012, c.y, c.z)),
        "look_up": lambda c: Vector((c.x, c.y, c.z + 0.012)),
    })

    # 3. Eyelids mesh for blink / angry / surprised (100% hidden inside head at rest!)
    lid_l = add_uv_sphere("lid_l", (ex, -0.238, ez + 0.115), (0.215 * R, 0.038, 0.020), m_skin, segments=14, rings=10)
    lid_r = add_uv_sphere("lid_r", (-ex, -0.238, ez + 0.115), (0.215 * R, 0.038, 0.020), m_skin, segments=14, rings=10)
    eyelids = join_objects([lid_l, lid_r], "eyelids")
    add_simple_morphs(eyelids, {
        "blink": lambda c: Vector((c.x, c.y - 0.098, ez + (c.z - (ez + 0.115)) * 4.2)),
        "angry": lambda c: Vector((c.x, c.y - 0.072, c.z - (0.048 if abs(c.x) < ex else 0.016))),
        "surprised": lambda c: Vector((c.x, c.y, c.z + 0.018)),
    })

    # 4. Thin curved happy eyebrow arches hugging the forehead
    br_l = create_curved_eyebrow("br_l", 1.0, m_brow)
    br_r = create_curved_eyebrow("br_r", -1.0, m_brow)
    brows = join_objects([br_l, br_r], "brows")
    add_simple_morphs(brows, {
        "happy": lambda c: Vector((c.x, c.y, c.z + 0.020)),
        "angry": lambda c: Vector((c.x, c.y, c.z - (0.025 if abs(c.x) < 0.15 else -0.008))),
        "surprised": lambda c: Vector((c.x, c.y, c.z + 0.038)),
    })

    # 5. Trunk, Ears, Leaf hair clip
    trunk = create_trunk_mesh("trunk", m_skin)
    ears = create_ear_pair(m_skin, m_inner_ear)
    ear_objs = {side: join_objects([outer, inner], f"ear_{side}") for side, outer, inner in ears}
    leaf_clip = join_objects(create_leaf_clip(m_leaf), "leaf_clip")

    # 6. Frock + cream collar & hem trim + stubby connected tail (Claude: NO neck stalk!)
    frock = create_lathe_frock("frock", m_frock)
    collar = add_torus("collar", (0, 0, 0.905), 0.178, 0.034, m_trim, scale=(1.0, 0.88, 0.72))
    hem_trim = add_torus("hem_trim", (0, 0, 0.348), 0.392, 0.026, m_trim, scale=(1.0, 0.89, 0.85))
    tail = add_cone_frustum("tail", (0, 0.32, 0.46), 0.026, 0.014, 0.14, m_skin_shade, verts=10, rot=(-2.35, 0, 0))
    tail_tuft = add_uv_sphere("tail_tuft", (0, 0.37, 0.405), (0.028, 0.028, 0.032), m_brow, segments=10, rings=8)
    body = join_objects([frock, collar, hem_trim, tail, tail_tuft], "body")

    # 7. Claude: single short puff per shoulder (1.0, 0.85, 0.75) tilted along arm + hugging cuff + tapered tube + mitten
    arm_objs = {}
    for side, sgn in (("L", 1.0), ("R", -1.0)):
        sleeve = add_uv_sphere(
            f"sleeve_{side}",
            (sgn * 0.275, 0.0, 0.805),
            (0.105, 0.089, 0.079),
            m_frock,
            segments=16, rings=12,
            rot=(0.06, sgn * -0.78, 0),
        )
        cuff = add_torus(
            f"cuff_{side}",
            loc=(sgn * 0.342, -0.005, 0.760),
            major_r=0.068, minor_r=0.015, mat=m_trim,
            major_seg=20, minor_seg=8,
            rot=(0.06, sgn * -0.82, 0),
        )
        arm = add_cone_frustum(
            f"arm_tube_{side}",
            loc=(sgn * 0.410, -0.01, 0.710),
            r1=0.058, r2=0.068, depth=0.26,
            mat=m_skin, verts=16,
            rot=(0.06, sgn * -0.82, 0),
        )
        hand = add_uv_sphere(f"hand_{side}", (sgn * 0.515, -0.02, 0.625), (0.080, 0.074, 0.072), m_skin, segments=14, rings=10)
        arm_objs[side] = join_objects([sleeve, cuff, arm, hand], f"arm_{side}")

    # 8. Two short sturdy legs + cute chunky green shoes
    leg_objs = {}
    for side, sgn in (("L", 1.0), ("R", -1.0)):
        leg = add_cone_frustum(
            f"leg_tube_{side}",
            loc=(sgn * 0.145, 0.0, 0.25),
            r1=0.088, r2=0.096, depth=0.28,
            mat=m_skin, verts=14,
        )
        shoe = add_uv_sphere(f"shoe_{side}", (sgn * 0.145, -0.05, 0.078), (0.108, 0.145, 0.076), m_leaf, segments=16, rings=12)
        sole = add_cone_frustum(f"sole_{side}", (sgn * 0.145, -0.045, 0.025), 0.112, 0.112, 0.042, m_trim, verts=16)
        lace = add_uv_sphere(f"lace_{side}", (sgn * 0.145, -0.105, 0.125), (0.050, 0.025, 0.020), m_trim, segments=10, rings=6)
        leg_objs[side] = join_objects([leg, shoe, sole, lace], f"leg_{side}")

    # 9. Armature + skinning + 12 animations
    arm_obj = build_armature()
    bind_rigid(head_obj, arm_obj, "Head")
    bind_rigid(eyes_iris, arm_obj, "Head")
    bind_rigid(eyelids, arm_obj, "Head")
    bind_rigid(brows, arm_obj, "Head")
    bind_rigid(leaf_clip, arm_obj, "Head")
    bind_rigid(ear_objs["L"], arm_obj, "Ear_L")
    bind_rigid(ear_objs["R"], arm_obj, "Ear_R")
    bind_trunk_smooth(trunk, arm_obj)
    bind_rigid(body, arm_obj, "Spine")
    bind_rigid(arm_objs["L"], arm_obj, "Arm_L")
    bind_rigid(arm_objs["R"], arm_obj, "Arm_R")
    bind_rigid(leg_objs["L"], arm_obj, "Leg_L")
    bind_rigid(leg_objs["R"], arm_obj, "Leg_R")

    create_actions(arm_obj)

    # 10. Render 3 multi-angle studio verification PNGs BEFORE stripping lights/cam
    setup_studio_and_render(scene)

    # 11. Export optimized GLB (no image textures, all morph keys & 12 NLA clips!)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=str(OUT_GLB),
        export_format="GLB",
        use_selection=False,
        export_yup=True,
        export_apply=False,
        export_morph=True,
        export_morph_normal=False,
        export_skins=True,
        export_animations=True,
        export_nla_strips=True,
        export_nla_strips_merged_animation_name="",
        export_optimize_animation_size=True,
    )

    tris = sum(sum(max(0, len(p.vertices) - 2) for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
    size_kb = OUT_GLB.stat().st_size / 1024.0
    print(f"\nGUDDI_BUILD_OK | GLB={OUT_GLB} | size={size_kb:.1f} KB | tris={tris} | renders={RENDER_DIR}")


if __name__ == "__main__":
    main()
