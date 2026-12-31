"""Sheru Sir v2 - original kid-safe lion teacher (royal navy blazer, golden fur).

Keeps teacher_lib's rig (7 bones) + Head shape keys. All eyewear objects are named shades_*.

Run:  D:\\Blender\\blender.exe --background --python D:\\teacher-app\\tools\\build_sheru_lion.py
"""
import bpy
import json
import math
import struct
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

TORSO = [(0.30, 0.31, 0.25), (0.46, 0.36, 0.27), (0.68, 0.38, 0.28),
         (0.90, 0.41, 0.28), (1.01, 0.28, 0.21), (1.08, 0.15, 0.14)]


def front_y(x, z, lift):
    """Y of the torso front surface at (x, z), pushed out by `lift`."""
    z = min(max(z, TORSO[0][0]), TORSO[-1][0])
    for (z0, rx0, ry0), (z1, rx1, ry1) in zip(TORSO, TORSO[1:]):
        if z0 <= z <= z1:
            k = (z - z0) / (z1 - z0)
            rx, ry = rx0 + (rx1 - rx0) * k, ry0 + (ry1 - ry0) * k
            break
    return -ry * math.sqrt(max(0.0, 1.0 - (x / rx) ** 2)) - lift


def patch(name, rows, color, mat, lift, cols=5):
    """Cloth panel hugging the chest. rows = [(z, x_left, x_right)], bottom to top."""
    fine = []
    for (z0, a0, b0), (z1, a1, b1) in zip(rows, rows[1:]):
        for i in range(4):
            k = i / 4
            fine.append((z0 + (z1 - z0) * k, a0 + (a1 - a0) * k, b0 + (b1 - b0) * k))
    fine.append(rows[-1])
    verts, faces = [], []
    for z, a, b in fine:
        for c in range(cols + 1):
            x = a + (b - a) * c / cols
            verts.append((x, front_y(x, z, lift), z))
    w = cols + 1
    for r in range(len(fine) - 1):
        for c in range(cols):
            i = r * w + c
            faces.append((i, i + 1, i + w + 1, i + w))
    return make_obj(name, verts, faces, [color] * len(verts), mat=mat, bone="Spine")


def lock(name, base, mid, tip, width, depth, color, mat, segs=8, rings=6):
    """One pointed, curved mane lock along a quadratic curve base -> mid -> tip."""
    verts, faces = [], []
    for r in range(rings):
        t = r / rings
        p = [(1 - t) ** 2 * base[i] + 2 * (1 - t) * t * mid[i] + t * t * tip[i] for i in range(3)]
        d = [2 * (1 - t) * (mid[i] - base[i]) + 2 * t * (tip[i] - mid[i]) for i in range(3)]
        ln = math.hypot(d[0], d[2]) or 1.0
        side = (-d[2] / ln, 0.0, d[0] / ln)          # across the lock, in the XZ plane
        taper = (1.0 - t) ** 0.6 * (0.75 + 1.0 * t * (1.0 - t))
        for s in range(segs):
            a = 2 * math.pi * s / segs
            u, v = width * taper * math.cos(a), depth * taper * math.sin(a)
            verts.append((p[0] + side[0] * u, p[1] - v, p[2] + side[2] * u))
    end = len(verts)
    verts.append(tip)
    for r in range(rings - 1):
        for s in range(segs):
            i, j = r * segs + s, r * segs + (s + 1) % segs
            faces.append((i, i + segs, j + segs, j))
    top = (rings - 1) * segs
    for s in range(segs):
        faces.append((top + s, end, top + (s + 1) % segs))
    faces.append(tuple(range(segs)))
    return make_obj(name, verts, faces, [color] * len(verts), mat=mat, bone="Head")


def add_mane(colors, mat):
    # (count, base radius, tip radius, base y, tip y, width, phase, color)
    layers = [(18, 0.36, 0.76, 0.14, 0.22, 0.145, 0.0, colors[0]),
              (20, 0.38, 0.69, 0.03, 0.07, 0.115, 0.5, colors[1]),
              (22, 0.42, 0.585, -0.07, -0.09, 0.078, 0.0, colors[2])]
    for li, (n, r0, r1, y0, y1, w, phase, col) in enumerate(layers):
        for i in range(n):
            ang = 2 * math.pi * (i + phase) / n
            down = max(0.0, -math.sin(ang))          # shorter under the chin: keeps chest visible
            tip_r = r1 * (1.0 - 0.14 * down) * (1.0 if i % 2 == 0 else 0.93)
            sweep = -0.20 if math.cos(ang) > 0 else 0.20   # locks flow downwards

            def pt(r, a, y):
                return (r * math.cos(a), y, 1.54 + r * 0.98 * math.sin(a))

            lock(f"mane_{li}_{i}", pt(r0, ang, y0), pt((r0 + tip_r) / 2 + 0.04, ang, y0 - 0.03),
                 pt(tip_r, ang + sweep, y1), w, w * 0.7, col, mat)
    # Swept-back forelock (the hero silhouette)
    for i, (x, tx, tz) in enumerate([(-0.12, -0.27, 2.12), (0.0, 0.03, 2.22), (0.12, 0.29, 2.13)]):
        lock(f"forelock_{i}", (x, -0.24, 1.93), (x * 0.9, -0.36, 2.13), (tx, -0.08, tz),
             0.105, 0.075, colors[1], mat)


def add_shades(frame, lens, m_frame, m_lens):
    """Rounded-rectangle glasses resting on the brow. Every object is named shades_*."""
    def outline(cx, y, w, h, n=28):
        pts = []
        for i in range(n):
            a = 2 * math.pi * i / n
            c, s = math.cos(a), math.sin(a)
            x = w * math.copysign(abs(c) ** 0.55, c)
            z = h * math.copysign(abs(s) ** 0.65, s)
            pts.append((cx + x, y + 0.25 * (cx + x) ** 2, 1.815 + z))   # slight face wrap
        return pts

    for sx, side in ((-1, "R"), (1, "L")):
        n = 28
        outer = outline(sx * 0.155, -0.437, 0.128, 0.078)
        inner = outline(sx * 0.155, -0.443, 0.103, 0.057)
        ring = outer + inner
        faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        make_obj(f"shades_rim_{side}", ring, faces, [frame] * len(ring), mat=m_frame, bone="Head")
        glass = outline(sx * 0.155, -0.440, 0.105, 0.059)
        make_obj(f"shades_lens_{side}", glass, [tuple(range(n))], [lens] * n, mat=m_lens, bone="Head")
        ellipsoid(f"shades_arm_{side}", (sx * 0.31, -0.34, 1.83), (0.035, 0.09, 0.012), frame,
                  mat=m_frame, segs=8, rings=6, bone="Head")
    ellipsoid("shades_bridge", (0.0, -0.43, 1.84), (0.048, 0.012, 0.011), frame,
              mat=m_frame, segs=10, rings=6, bone="Head")


def build_sheru():
    fur = rgb("#e9a94f")
    cream = rgb("#fbe8c4")
    mane_dark, mane_mid, mane_light = rgb("#7c2d12"), rgb("#b45309"), rgb("#d97f16")
    nose = rgb("#3f2113")
    navy, lapel = rgb("#172a54"), rgb("#24407a")
    ivory, gold = rgb("#fdf6e3"), rgb("#e8b923")
    teal, lens = rgb("#0f766e"), rgb("#0b1f24")

    mat_fur = material("sheru_fur", rough=0.6, metal=0.0)
    mat_mane = material("sheru_mane", rough=0.72, metal=0.0)
    mat_cloth = material("sheru_cloth", rough=0.55, metal=0.0)
    mat_gloss = material("sheru_gloss", rough=0.18, metal=0.12)
    mat_gold = material("sheru_gold", rough=0.28, metal=0.5)

    # 1. Head: slightly wider than tall for a stronger jaw
    h = Head((0, 0, 1.54), (0.50, 0.46, 0.47), mouth_el=-24, mouth_w=0.22, lip=0.022, smile=0.07)
    h.build(fur, nose, fur)
    h.eyes_rigged(21, 6, 0.098, "#8a4b0f", fur)

    for s, side in ((-1, "R"), (1, "L")):
        # Broad squared muzzle, kept above the mouth so lip-sync stays visible
        ellipsoid(f"muzzle_{side}", (s * 0.095, -0.445, 1.45), (0.125, 0.095, 0.075), cream,
                  mat=mat_fur, segs=18, rings=12, bone="Head")
        # Friendly arched brows
        lock(f"brow_{side}", (s * 0.085, -0.462, 1.705), (s * 0.19, -0.485, 1.765), (s * 0.30, -0.40, 1.695),
             0.024, 0.02, mane_dark, mat_mane)
        # Cheek ruffs frame the jaw
        for k, (bz, tx, tz) in enumerate([(1.38, 0.57, 1.31), (1.29, 0.50, 1.17)]):
            lock(f"ruff_{side}_{k}", (s * 0.33, -0.27, bz), (s * 0.46, -0.31, bz - 0.02), (s * tx, -0.20, tz),
                 0.075, 0.05, fur, mat_fur)
        for k, dz in enumerate([0.0, -0.028]):
            for d, dx in enumerate([0.13, 0.155]):
                ellipsoid(f"whisker_dot_{side}_{k}_{d}", (s * (dx - k * 0.012), -0.537 + d * 0.006, 1.462 + dz),
                          (0.007, 0.006, 0.007), nose, mat=mat_fur, segs=6, rings=5, bone="Head")
        ellipsoid(f"ear_{side}", (s * 0.43, -0.10, 1.985), (0.115, 0.07, 0.12), fur,
                  mat=mat_fur, segs=14, rings=10, bone="Head")
        ellipsoid(f"ear_in_{side}", (s * 0.43, -0.158, 1.985), (0.062, 0.028, 0.068), mane_mid,
                  mat=mat_fur, segs=12, rings=8, bone="Head")

    # Lion nose: wide top, narrow bottom, plus bridge
    ellipsoid("nose_bridge", (0.0, -0.462, 1.555), (0.055, 0.045, 0.085), fur, mat=mat_fur, segs=12, rings=10, bone="Head")
    ellipsoid("nose_top", (0.0, -0.525, 1.513), (0.088, 0.045, 0.036), nose, mat=mat_gloss, segs=16, rings=10, bone="Head")
    ellipsoid("nose_tip", (0.0, -0.528, 1.488), (0.042, 0.037, 0.033), nose, mat=mat_gloss, segs=12, rings=8, bone="Head")
    ellipsoid("chin_tuft", (0.0, -0.285, 1.17), (0.085, 0.045, 0.04), cream, mat=mat_fur, segs=14, rings=8, bone="Head")

    add_mane((mane_dark, mane_mid, mane_light), mat_mane)
    add_shades(teal, lens, mat_gloss, material("sheru_lens", rough=0.08, metal=0.35))

    # 2. Tailored blazer: broad shoulders, shirt V, lapels, pocket square, gold buttons
    add_neck(fur)
    Torso(TORSO).build(navy)
    patch("shirt_v", [(0.66, -0.006, 0.006), (0.86, -0.095, 0.095), (1.05, -0.13, 0.13)], ivory, mat_cloth, 0.008)
    for s, side in ((-1, "R"), (1, "L")):
        rows = [(0.64, 0.004, 0.016), (0.84, 0.080, 0.175), (0.93, 0.103, 0.235),
                (0.95, 0.108, 0.190), (1.05, 0.120, 0.165)]
        rows = [(z, a, b) if s > 0 else (z, -b, -a) for z, a, b in rows]
        patch(f"lapel_{side}", rows, lapel, mat_cloth, 0.018)
        patch(f"collar_{side}", [(0.96, *sorted((s * 0.035, s * 0.075))), (1.06, *sorted((s * 0.005, s * 0.125)))],
              ivory, mat_cloth, 0.026, cols=3)
    patch("pocket_square", [(0.800, 0.195, 0.275), (0.835, 0.200, 0.262), (0.862, 0.214, 0.232)], gold, mat_gold, 0.022)
    patch("pocket_line", [(0.788, 0.180, 0.290), (0.802, 0.180, 0.290)], lapel, mat_cloth, 0.028)
    for i, bz in enumerate([0.60, 0.49]):
        ellipsoid(f"jacket_btn_{i}", (0.035, front_y(0.035, bz, 0.008), bz), (0.028, 0.016, 0.028),
                  gold, mat=mat_gold, segs=12, rings=8, bone="Spine")
    ellipsoid("teacher_star_pin", (-0.17, front_y(-0.17, 0.90, 0.03), 0.90), (0.026, 0.012, 0.026),
              gold, mat=mat_gold, segs=10, rings=8, bone="Spine")

    # Tail
    lock("tail", (0.12, 0.24, 0.40), (0.42, 0.40, 0.30), (0.42, 0.34, 0.62), 0.04, 0.04, fur, mat_fur)
    ellipsoid("tail_tuft", (0.42, 0.34, 0.64), (0.07, 0.07, 0.10), mane_mid, mat=mat_mane, segs=12, rings=8, bone="Spine")

    # 3-4. Sleeves, paws, trousers, shoes
    add_arms(navy, cream, 0.34, 0.88)
    add_grounded_legs(rgb("#111c3a"), rgb("#3b1f0f"), spread=0.145)

    out_glb = MODELS_DIR / "sheru_lion.glb"
    rig_and_export("sheru_lion", out_glb, arm_x=0.34, arm_z=0.88)
    check_glb(out_glb)


def check_glb(path):
    """Print what actually got exported, so a broken rig or merged glasses is caught at build time."""
    data = path.read_bytes()
    doc = json.loads(data[20:20 + struct.unpack_from("<I", data, 12)[0]])
    shades = [n.get("name", "") for n in doc.get("nodes", []) if n.get("name", "").startswith("shades")]
    bones = max((len(s["joints"]) for s in doc.get("skins", [])), default=0)
    keys = max((len(p.get("targets", [])) for m in doc.get("meshes", []) for p in m["primitives"]), default=0)
    print(f"[check] size={len(data) / 1024:.0f} KB  bones={bones}  shape_keys={keys}  shades_nodes={len(shades)}")
    for ok, msg in ((bones == 7, "bones != 7"), (keys == 16, "shape keys != 16"),
                    (bool(shades), "shades_* merged by teacher_lib - exclude them from its join step"),
                    (len(data) <= 3 * 1024 * 1024, "GLB over 3 MB")):
        if not ok:
            print("[check] WARNING:", msg)


if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build_sheru()
