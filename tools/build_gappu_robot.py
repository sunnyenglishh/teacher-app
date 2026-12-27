"""Builds Gappu Robot (5th 3D Teacher) — Sleek Ceramic-White Pixar Tech Robot!
Matches the exact family height/rig (7-bone armature + 16 lip-sync/mood shape keys)
while looking unmistakably like a cute, modern educational robot (ZERO monkey look,
ZERO jagged helmet Z-fighting, clean glossy ceramic face + glowing chest heart panel).

Run with:
  D:\\Blender\\blender.exe --background --python D:\\teacher-app\\tools\\build_gappu_robot.py
"""
import bpy
import math
import sys
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
APP_ROOT = SCRIPT_DIR.parent
MODELS_DIR = APP_ROOT / "public" / "models"

sys.path.insert(0, str(SCRIPT_DIR))
from teacher_lib import (
    Head, Torso, add_arms, add_grounded_legs, add_neck,
    ellipsoid, make_obj, material, rgb, rig_and_export,
)


def make_cylinder_obj(name, center, radius, height, color, axis="Z", segs=24, mat=None, bone="Head"):
    """Simple smooth capped cylinder aligned on X, Y, or Z."""
    cx, cy, cz = center
    half = height * 0.5
    verts = []
    faces = []
    for end in (-half, half):
        for s in range(segs):
            a = 2 * math.pi * s / segs
            u = radius * math.cos(a)
            v = radius * math.sin(a)
            if axis == "X":
                verts.append((cx + end, cy + u, cz + v))
            elif axis == "Y":
                verts.append((cx + u, cy + end, cz + v))
            else:
                verts.append((cx + u, cy + v, cz + end))
    b_center = len(verts)
    verts.append((cx - half, cy, cz) if axis == "X" else (cx, cy - half, cz) if axis == "Y" else (cx, cy, cz - half))
    t_center = len(verts)
    verts.append((cx + half, cy, cz) if axis == "X" else (cx, cy + half, cz) if axis == "Y" else (cx, cy, cz + half))
    for s in range(segs):
        ns = (s + 1) % segs
        faces.append((s, ns, segs + ns, segs + s))
        faces.append((b_center, ns, s))
        faces.append((t_center, segs + s, segs + ns))
    return make_obj(name, verts, faces, [color] * len(verts), mat=mat or material("clay", 0.25), bone=bone)


def build_gappu():
    ceramic_white = rgb("#f8fafc")
    soft_ice = rgb("#e2f1ff")
    sky_blue = rgb("#2196f3")
    robot_blue = rgb("#0284c7")
    deep_navy = rgb("#0f2544")
    silver = rgb("#94a3b8")
    dark_steel = rgb("#334155")
    yellow_glow = rgb("#ffd43b")
    cyan_led = rgb("#38bdf8")
    mouth_led = rgb("#0ea5e9")
    mouth_inside = rgb("#0f172a")

    mat_gloss = material("robot_gloss", rough=0.16, metal=0.05)
    mat_metal = material("robot_metal", rough=0.22, metal=0.65)
    mat_visor = material("robot_visor", rough=0.10, metal=0.15)
    mat_led = material("robot_led", rough=0.18, metal=0.0)

    # 1. Clean ceramic-white glossy robot head — ZERO visor/glasses covering his cute face!
    #    blush color = ceramic_white so NO muddy red cheeks appear on the robot face!
    h = Head((0, 0, 1.54), (0.55, 0.49, 0.50), mouth_el=-24, mouth_w=0.20, lip=0.024, smile=0.08)
    h.build(ceramic_white, deep_navy, ceramic_white)

    # Blue dome cap ONLY on the back/top crown (pushed strictly behind y = +0.11, zero front overlap!)
    ellipsoid(
        "head_crown_cap",
        (0, 0.11, 1.69),
        (0.51, 0.37, 0.39),
        sky_blue,
        mat=mat_gloss,
        segs=28,
        rings=18,
        bone="Head",
    )

    # Cute big sparkling deep-blue eyes directly on his smooth glossy ceramic-white face!
    h.eyes_rigged(20, 4, 0.110, "#0d3b66", ceramic_white)

    # Subtle glowing cyan circular cheek LED dots placed cleanly on white cheeks below visor
    for s in (-1, 1):
        ellipsoid(
            f"cheek_led_{'L' if s > 0 else 'R'}",
            h.at(s * 39, -22, 0.006),
            (0.042, 0.018, 0.042),
            cyan_led,
            mat=mat_led,
            segs=16,
            rings=12,
            bone="Head",
        )

    # Sleek cylindrical headphone ear hubs (metallic ring + yellow glowing LED cap)
    for s in (-1, 1):
        side = "L" if s > 0 else "R"
        make_cylinder_obj(
            f"ear_ring_{side}", (s * 0.565, 0.0, 1.54), 0.16, 0.09, dark_steel, axis="X", segs=24, mat=mat_metal, bone="Head"
        )
        make_cylinder_obj(
            f"ear_cap_{side}", (s * 0.625, 0.0, 1.54), 0.125, 0.06, sky_blue, axis="X", segs=24, mat=mat_gloss, bone="Head"
        )
        ellipsoid(
            f"ear_led_{side}",
            (s * 0.665, 0.0, 1.54),
            (0.024, 0.068, 0.068),
            yellow_glow,
            mat=mat_led,
            segs=16,
            rings=12,
            bone="Head",
        )

    # Top metallic antenna base + compact stem + bright yellow beacon ball (fully inside frame!)
    make_cylinder_obj("antenna_base", (0, 0.02, 2.04), 0.11, 0.05, silver, axis="Z", segs=20, mat=mat_metal, bone="Head")
    make_cylinder_obj("antenna_stem", (0, 0.02, 2.13), 0.024, 0.14, dark_steel, axis="Z", segs=16, mat=mat_metal, bone="Head")
    ellipsoid("antenna_ball", (0, 0.02, 2.24), (0.082, 0.082, 0.082), yellow_glow, mat=mat_led, segs=20, rings=14, bone="Head")

    # 2. Sleek robotic neck collar + rounded ceramic-white & sky-blue torso
    add_neck(dark_steel)
    make_cylinder_obj("neck_collar", (0, 0, 1.07), 0.19, 0.06, silver, axis="Z", segs=24, mat=mat_metal, bone="Spine")

    t = Torso([
        (0.30, 0.30, 0.24),
        (0.46, 0.36, 0.27),
        (0.68, 0.39, 0.29),
        (0.90, 0.35, 0.26),
        (1.01, 0.22, 0.18),
        (1.08, 0.14, 0.13),
    ])
    t.build(ceramic_white)

    # Sky-blue shoulder belt / chest armor trim
    ellipsoid("chest_panel_rim", (0, -0.258, 0.72), (0.23, 0.06, 0.20), sky_blue, mat=mat_gloss, segs=24, rings=16, bone="Spine")
    ellipsoid("chest_screen", (0, -0.285, 0.72), (0.185, 0.036, 0.155), deep_navy, mat=mat_visor, segs=24, rings=14, bone="Spine")

    # Crisp smooth glowing yellow heart on the dark chest screen
    heart_verts = [(0.0, -0.324, 0.715), (0.0, -0.298, 0.715)]
    heart_faces = []
    N_H = 36
    for i in range(N_H):
        th = 2 * math.pi * i / N_H
        hx = 0.0056 * (16 * (math.sin(th) ** 3))
        hz = 0.0054 * (13 * math.cos(th) - 5 * math.cos(2 * th) - 2 * math.cos(3 * th) - math.cos(4 * th))
        heart_verts.append((hx, -0.320, 0.728 + hz))
    for i in range(N_H):
        ni = (i + 1) % N_H
        heart_faces.append((0, 2 + i, 2 + ni))
        heart_faces.append((1, 2 + ni, 2 + i))
    make_obj("chest_heart", heart_verts, heart_faces, [yellow_glow] * len(heart_verts), mat=mat_led, bone="Spine")

    # Sky-blue waist ring so torso reads distinctly robotic
    make_cylinder_obj("waist_band", (0, 0, 0.34), 0.32, 0.08, robot_blue, axis="Z", segs=24, mat=mat_gloss, bone="Spine")

    # Silver shoulder hub joints + sky-blue arms + crisp white hands
    for s in (-1, 1):
        side = "L" if s > 0 else "R"
        ellipsoid(f"shoulder_hub_{side}", (s * 0.34, 0.0, 0.88), (0.095, 0.095, 0.095), silver, mat=mat_metal, segs=16, rings=12, bone="Spine")
    add_arms(sky_blue, soft_ice, 0.33, 0.88)

    # Grounded robot boots (dark blue legs + crisp white/blue boots touching z = 0)
    add_grounded_legs(dark_steel, sky_blue, spread=0.145)

    out_glb = MODELS_DIR / "gappu_robot.glb"
    rig_and_export("gappu_robot", out_glb, arm_x=0.33, arm_z=0.88)
    print(f"[build_gappu_robot] Exported sleek robot -> {out_glb} ({out_glb.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build_gappu()
