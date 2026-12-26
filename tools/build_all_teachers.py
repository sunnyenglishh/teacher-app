"""Builds ALL 4 Pixar/clay 3D teachers (aryabhata, scientist, danda_sir, meethi_madam)
using the unified shared teacher_lib.py helper, exports GLBs to public/models/,
and renders a crisp 4x4 expression preview sheet for visual inspection.

Run with:
  D:\\Blender\\blender.exe --background --python D:\\teacher-app\\tools\\build_all_teachers.py
"""

import bpy
import math
import os
import sys
from pathlib import Path
from mathutils import Vector

SCRIPT_DIR = Path(__file__).resolve().parent
APP_ROOT = SCRIPT_DIR.parent
MODELS_DIR = APP_ROOT / "public" / "models"
PREVIEW_DIR = Path(r"C:\Users\Admin\.gemini\antigravity\brain\5ecac9c6-8436-48b2-915e-4e1b15e5352a\scratch\teachers_v5")

sys.path.insert(0, str(SCRIPT_DIR))
from teacher_lib import (
    Head, Torso, add_arms, add_grounded_legs, add_neck,
    ellipsoid, material, rgb, rig_and_export, smooth, tube,
)


def nose(h, skin):
    h.stroke("nose", [(0, -6), (0, -10.5)], [0.044, 0.056], skin, mat=material("clay_skin", 0.68), lift=0.0, n=4, sides=14)


def H(**kw):
    return Head((0, 0, 1.55), (0.55, 0.50, 0.56), **kw)


def body(col, w=1.0):
    t = Torso([
        (0.26, 0.36 * w, 0.27),
        (0.45, 0.34 * w, 0.26),
        (0.70, 0.37 * w, 0.28),
        (0.92, 0.34 * w, 0.24),
        (1.02, 0.20, 0.17),
        (1.10, 0.13, 0.12),
    ])
    t.build(col)
    return t


def aryabhata():
    skin, hair, white, beard_c = rgb("#c98e66"), rgb("#4a4340"), rgb("#f3ecdd"), rgb("#6b625d")
    h = H(mouth_el=-27, mouth_w=0.21, smile=0.06)

    def beard(az, el):
        top = -36 + 28 * smooth(30, 70, abs(az))  # climbs up jaw to sideburns
        return smooth(top + 7, top - 7, el) * smooth(92, 68, abs(az)) * smooth(-80, -62, el)

    h.build(skin, rgb("#a85f55"), rgb("#d97b66"), beard=beard, beard_col=beard_c)
    h.ears(skin, el=-2)
    h.brows(17, 0.025, hair)
    h.eyes_rigged(19, 3, 0.095, "#4a2a18", skin)
    nose(h, skin)
    for s in (-1, 1):
        h.stroke(
            f"mustache_{'L' if s > 0 else 'R'}",
            [(0, -16), (s * 13, -18), (s * 27, -27)],
            [0.04, 0.038, 0.008],
            beard_c,
            lift=0.035,
        )
    h.hair(hair, lambda az: 34 - 52 * smooth(40, 110, abs(az)))
    # Top-knot bun (shikha)
    ellipsoid("shikha", h.at(180, 78, 0.12), (0.115, 0.115, 0.125), hair, mat=material("clay", 0.72), segs=16, rings=12, bone="Head")
    # Classic double red vertical tilak with tiny center dot
    for s in (-1, 1):
        h.stroke(f"tilak_{'L' if s > 0 else 'R'}", [(s * 1.9, 27), (s * 2.7, 17)], [0.009, 0.013], rgb("#d8442b"), lift=0.008, n=6)
    h.stroke("tilak_dot", [(0, 21), (0, 20.5)], [0.011, 0.011], rgb("#f4b400"), lift=0.009, n=3)

    add_neck(skin)
    t = body(white)
    add_arms(white, skin, 0.30, 0.90)
    add_grounded_legs(rgb("#e5dac3"), rgb("#784829"), spread=0.145)
    t.drape(
        [(-40, 0.35), (5, 0.62), (55, 0.90), (88, 1.03), (140, 0.95), (165, 0.60)],
        [(-5, 0.30), (35, 0.55), (78, 0.82), (112, 0.99), (150, 0.90), (180, 0.55)],
        rgb("#ee8a1f"),
        rgb("#b8501a"),
        lift=0.022,
    )


def scientist():
    skin, white, hair_w = rgb("#e2a77e"), rgb("#f4f4f0"), rgb("#ebe8e2")
    h = H(mouth_el=-28, mouth_w=0.25, smile=0.08)
    h.build(skin, rgb("#b8645c"), rgb("#ec7f6e"))
    h.ears(skin, el=-2)
    h.brows(23, 0.026, hair_w, arch=4, tilt=3)
    h.eyes_rigged(19, 4, 0.11, "#5a3a22", skin)
    nose(h, skin)
    for s in (-1, 1):
        h.stroke(
            f"mustache_{'L' if s > 0 else 'R'}",
            [(0, -16.5), (s * 13, -17), (s * 29, -21), (s * 35, -16)],
            [0.045, 0.05, 0.03, 0.008],
            rgb("#f1efe9"),
            lift=0.030,
        )
    h.hair(hair_w, lambda az: 46 - 56 * smooth(45, 110, abs(az)), thick=0.08)
    for i, (az, el) in enumerate((
        (0, 66), (-45, 58), (45, 58), (-90, 45), (90, 45),
        (-140, 45), (140, 45), (180, 62), (0, 88),
    )):
        tube(f"tuft_{i}", [h.at(az, el, 0.01), h.at(az * 1.08, el + 8, 0.14)], [0.12, 0.032], hair_w, n=6, bone="Head")

    add_neck(skin)
    t = body(white)
    add_arms(white, skin, 0.30, 0.90)
    add_grounded_legs(rgb("#334155"), rgb("#1e293b"), spread=0.145)
    # Lab coat notched lapels + subtle chest pocket
    for s in (-1, 1):
        t.drape(
            [(s * 4, 0.55), (s * 22, 0.86), (s * 30, 1.04)],
            [(s * 6, 0.55), (s * 48, 0.90), (s * 55, 1.02)],
            white,
            rgb("#c9ced6"),
            lift=0.025,
            folds=0,
            name=f"lapel_{'L' if s > 0 else 'R'}",
        )
    t.drape([(24, 0.66), (24, 0.52)], [(52, 0.66), (52, 0.52)], white, rgb("#c9ced6"), lift=0.014, folds=0, name="pocket", rows=6)


def danda():
    skin, black, cream, gold = rgb("#c78a62"), rgb("#2b2220"), rgb("#f0e4cc"), rgb("#d9a62e")
    gold_mat = material("gold", rough=0.22, metal=0.85)
    h = H(mouth_el=-28, mouth_w=0.22, smile=0.05)
    h.build(skin, rgb("#a8605a"), rgb("#d97560"))
    h.ears(skin, el=-2)
    h.brows(18, 0.028, black, arch=5)
    h.eyes_rigged(19, 3, 0.095, "#4a2a18", skin)
    nose(h, skin)
    for s in (-1, 1):
        h.stroke(
            f"mustache_{'L' if s > 0 else 'R'}",
            [(0, -16), (s * 14, -17), (s * 29, -23), (s * 36, -17)],
            [0.04, 0.048, 0.028, 0.006],
            black,
            lift=0.028,
        )
    # Round gold spectacles + bridge
    for s in (-1, 1):
        ring = [h.at(s * 19 + 12.2 * math.cos(a), 3 + 12.2 * math.sin(a), 0.092) for a in (i * math.pi / 8 for i in range(17))]
        tube(f"glasses_{'L' if s > 0 else 'R'}", ring, [0.013, 0.013], gold, mat=gold_mat, n=33, sides=6, bone="Head")
    tube("bridge", [h.at(-7, 4, 0.096), h.at(0, 6, 0.106), h.at(7, 4, 0.096)], [0.011, 0.011], gold, mat=gold_mat, sides=6, bone="Head")
    # Classic bald crown + sleek side hair tufts
    h.hair(black, lambda az: -12 + 25 * smooth(105, 70, abs(az)), hi=lambda az: 34, thick=0.07, az_range=(65, 295))

    add_neck(skin)
    t = body(cream)
    add_arms(cream, skin, 0.30, 0.90)
    add_grounded_legs(rgb("#785233"), rgb("#3b2618"), spread=0.145)
    # Crisp kurta shirt collar
    for s in (-1, 1):
        t.drape(
            [(s * 2, 0.96), (s * 25, 1.03), (s * 70, 1.08)],
            [(s * 4, 0.88), (s * 30, 0.96), (s * 70, 1.02)],
            cream,
            rgb("#c9a86a"),
            folds=0,
            name=f"collar_{'L' if s > 0 else 'R'}",
            rows=10,
        )
    # Signature wooden Danda cane held cleanly outside right hand with rounded brass knob
    tube(
        "danda_cane",
        [(-0.49, -0.22, 0.04), (-0.49, -0.22, 0.36), (-0.49, -0.22, 0.74), (-0.49, -0.22, 0.96)],
        [0.021, 0.023, 0.025, 0.030],
        rgb("#8b5a2b"),
        mat=material("clay", 0.42),
        n=12,
        sides=10,
        bone="Arm_R",
    )
    ellipsoid("danda_knob", (-0.49, -0.22, 0.975), (0.036, 0.036, 0.034), gold, mat=gold_mat, segs=12, rings=8, bone="Arm_R")


def meethi():
    skin, black, gold = rgb("#e8b08a"), rgb("#2a1c1a"), rgb("#e0aa35")
    gold_mat = material("gold", rough=0.24, metal=0.82)
    h = H(mouth_el=-27, mouth_w=0.20, lip=0.048, smile=0.08)
    h.build(skin, rgb("#c65a68"), rgb("#ee8079"))
    h.ears(skin, el=-2)
    # Cute tiny gold stud earrings
    for s in (-1, 1):
        ellipsoid(f"earring_{'L' if s > 0 else 'R'}", h.at(s * 94, -8, 0.04), (0.024, 0.024, 0.024), gold, mat=gold_mat, segs=10, rings=8, bone="Head")
    h.brows(21, 0.012, rgb("#4a2e26"), inner=9, outer=29, arch=2.5)
    h.eyes_rigged(19, 2, 0.115, "#5a321c", skin, lash_col=black)
    nose(h, skin)
    part = 14  # gentle side parting, degrees
    lo = lambda az: 33 + 9 * math.exp(-((az - part) / 22) ** 2) - 75 * smooth(42, 100, abs(az))
    h.hair(black, lo, thick=0.085, wave=0.12)
    # Lush neat low back bun + white jasmine gajra wreath
    ellipsoid("bun", h.at(180, -18, 0.14), (0.18, 0.15, 0.175), black, mat=material("clay", 0.72), segs=16, rings=12, bone="Head")
    c = h.at(180, -18, 0.11)
    for i in range(18):
        a = 2 * math.pi * i / 18
        p = c + Vector((0.185 * math.cos(a), 0.02, 0.185 * math.sin(a)))
        ellipsoid(f"gajra_{i}", p, (0.036, 0.032, 0.036), rgb("#fff8e8"), mat=material("clay", 0.65), segs=8, rings=6, bone="Head")
    # Neat centered red bindi
    h.stroke("bindi", [(0, 15.2), (0, 14.6)], [0.020, 0.020], rgb("#d0233f"), lift=0.006, n=3)

    add_neck(skin)
    teal = rgb("#1f8c86")
    pink = rgb("#e0447f")
    # Blouse stops cleanly at z = 0.40 inside the wrapped pink saree skirt (z = 0.08..0.42)
    t = Torso([
        (0.40, 0.32, 0.245),
        (0.55, 0.325, 0.25),
        (0.72, 0.35, 0.265),
        (0.92, 0.325, 0.235),
        (1.02, 0.20, 0.17),
        (1.10, 0.13, 0.12),
    ])
    t.build(teal)
    add_arms(teal, skin, 0.29, 0.90, bangles_col=gold)
    add_grounded_legs(skin, rgb("#a82c58"), spread=0.125, skirt_col=pink, skirt_border=gold)
    t.drape(
        [(-70, 0.415), (-38, 0.59), (5, 0.76), (38, 0.94), (80, 1.04), (130, 0.99), (162, 0.70)],
        [(-30, 0.415), (5, 0.48), (42, 0.63), (70, 0.81), (104, 0.96), (142, 0.88), (170, 0.55)],
        pink,
        gold,
        lift=0.022,
        mat=material("clay", 0.66),
    )


def render_pose(path, key=None):
    sc = bpy.context.scene
    for o in sc.objects:
        if o.type == "MESH" and o.data.shape_keys:
            for b in o.data.shape_keys.key_blocks[1:]:
                b.value = 1.0 if b.name == key else 0.0
    sc.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def setup_preview_scene():
    sc = bpy.context.scene
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 2.65
    cam.location = (0, -6, 1.18)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    sc.camera = cam
    for rot, e in (((50, 0, -30), 2.3), ((65, 0, 45), 0.9)):
        l = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
        l.data.energy = e
        l.rotation_euler = [math.radians(a) for a in rot]
        sc.collection.objects.link(l)
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.35, 0.38, 0.42, 1)
    bg.inputs[1].default_value = 1.0
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 20
    sc.render.resolution_x = 420
    sc.render.resolution_y = 480
    sc.view_settings.view_transform = "Standard"


def main():
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    teachers = [
        ("aryabhata", aryabhata, None),
        ("scientist", scientist, None),
        ("danda_sir", danda, None),
        ("meethi_madam", meethi, ["sad", "thinking", "wave", "walk"]),
    ]
    for name, fn, extra in teachers:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        fn()
        rig_and_export(name, MODELS_DIR / f"{name}.glb", extra_clips=extra)
        # Reset pose & render 4 crisp verification shots (X, D, blink, angry)
        setup_preview_scene()
        render_pose(PREVIEW_DIR / f"{name}_X.png", None)
        for k in ("D", "blink", "angry"):
            render_pose(PREVIEW_DIR / f"{name}_{k}.png", k)
    print(f"\nALL 4 TEACHERS BUILT, VERIFIED & RENDERED TO {PREVIEW_DIR}!")


if __name__ == "__main__":
    main()
