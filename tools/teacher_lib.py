"""Shared helpers for the four teacher builds (Blender 5.x).
Front = -Y, up = +Z, character's left = +X.
Face positions are given in degrees: az (+ = character's left), el (+ = up),
seen from the head centre.

Produces clean Pixar/clay vertex-color MeshStandardMaterial GLBs with:
- Unified Head mesh with real recessed mouth cavity, upper teeth, blush, optional beard,
  and all Rhubarb visemes (X, A..H) + mood keys (happy, angry, surprised)
- Brows mesh with mood keys (happy, angry, surprised)
- Rigged 3D Eyes (white sclera + iris/pupil/glint with look_left/look_right/look_up)
  and curved 3D Eyelids (blink, angry, surprised)
- Smooth gap-free hair shell + lathe torso + flush curved cloth drapes with crisp borders
- Grounded legs & shoes reaching z = 0.0 (never floating!)
- Clean 7-bone Armature (Root, Spine, Head, Arm_L, Arm_R, Leg_L, Leg_R) + baked NLA clips
"""

import bpy
import json
import math
import struct
from pathlib import Path
from mathutils import Euler, Vector

# ---------- colour + materials ----------
def rgb(h):
    """'#rrggbb' -> linear RGBA, as vertex colours expect."""
    f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i+2], 16) / 255) for i in (1, 3, 5)) + (1.0,)


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def material(name, rough=0.72, metal=0.0):
    """Vertex-colour PBR. IOR and specular stay at defaults so glTF stays MeshStandardMaterial."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    a = nt.nodes.new("ShaderNodeVertexColor")
    a.layer_name = "Col"
    nt.links.new(a.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    return m


def make_obj(name, verts, faces, cols, mat=None, sharp_deg=None, bone="Head"):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    ca = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    for i, c in enumerate(cols):
        ca.data[i].color = c
    me.shade_smooth()
    if sharp_deg:
        me.set_sharp_from_angle(angle=math.radians(sharp_deg))
    me.materials.append(mat or material("clay"))
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o["_bone"] = bone
    return o


def add_key(o, name, verts):
    if not o.data.shape_keys:
        o.shape_key_add(name="Basis", from_mix=False)
    k = o.shape_key_add(name=name, from_mix=False)
    for i, v in enumerate(verts):
        k.data[i].co = v


def grid_faces(rows, cols, base=0, wrap=False, flip=False):
    out = []
    for r in range(rows - 1):
        for c in range(cols if wrap else cols - 1):
            a = base + r * cols + c
            b = base + r * cols + (c + 1) % cols
            f = (a, b, b + cols, a + cols)
            out.append(f[::-1] if flip else f)
    return out


def catmull(pts, n):
    P = [Vector(p) for p in pts]
    P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]
    out = []
    for i in range(n):
        s = i / (n - 1) * (len(pts) - 1)
        k = min(int(s), len(pts) - 2)
        t = s - k
        a, b, c, d = P[k:k+4]
        out.append(
            0.5 * (
                2 * b
                + (c - a) * t
                + (2 * a - 5 * b + 4 * c - d) * t * t
                + (3 * b - a - 3 * c + d) * t ** 3
            )
        )
    return out


# ---------- smooth tapered tube (arms, brows, mustache, cane) ----------
def tube_geo(pts, radii, n=16, sides=10):
    """Swept tube with rounded ends. radii = values spread evenly along the path."""
    path = catmull(pts, n)
    R = [v.x for v in catmull([(r, 0, 0) for r in radii], n)]
    T = [(path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized() for i in range(n)]
    N = T[0].orthogonal().normalized()
    frames = []
    for i in range(n):
        N = (N - T[i] * N.dot(T[i])).normalized()
        frames.append((N, T[i].cross(N)))
    rings = []
    for end, idx in ((-1, 0), (1, n - 1)):
        cap = [
            (path[idx] + T[idx] * end * R[idx] * math.sin(a), R[idx] * math.cos(a), idx)
            for a in (1.35, 0.9, 0.45)
        ]
        rings = cap if end < 0 else rings + [(path[i], R[i], i) for i in range(n)] + cap[::-1]
    verts = []
    for p, r, i in rings:
        N1, B = frames[i]
        verts += [
            p + (N1 * math.cos(a) + B * math.sin(a)) * r
            for a in (2 * math.pi * j / sides for j in range(sides))
        ]
    m = len(rings)
    faces = grid_faces(m, sides, wrap=True)
    faces.append(tuple(range(sides))[::-1])
    faces.append(tuple(range((m - 1) * sides, m * sides)))
    return verts, faces


def tube(name, pts, radii, color, mat=None, bone="Head", **kw):
    v, f = tube_geo(pts, radii, **kw)
    return make_obj(name, v, f, [color] * len(v), mat=mat, bone=bone)


def uv_sphere_geo(center, radii, segs=18, rings=12):
    """Lightweight smooth ellipsoid geometry."""
    c = Vector(center)
    rx, ry, rz = radii
    verts = [c + Vector((0, 0, rz))]
    for r in range(1, rings):
        phi = math.pi * r / rings
        sp, cp = math.sin(phi), math.cos(phi)
        for s in range(segs):
            th = 2 * math.pi * s / segs
            verts.append(c + Vector((rx * sp * math.sin(th), -ry * sp * math.cos(th), rz * cp)))
    bot = len(verts)
    verts.append(c + Vector((0, 0, -rz)))

    faces = []
    for s in range(segs):
        faces.append((0, 1 + s, 1 + (s + 1) % segs))
    for r in range(rings - 2):
        b = 1 + r * segs
        for s in range(segs):
            ns = (s + 1) % segs
            faces.append((b + s, b + segs + s, b + segs + ns, b + ns))
    last = 1 + (rings - 2) * segs
    for s in range(segs):
        faces.append((last + s, bot, last + (s + 1) % segs))
    return verts, faces


def ellipsoid(name, center, radii, color, mat=None, segs=18, rings=12, bone="Head"):
    v, f = uv_sphere_geo(center, radii, segs=segs, rings=rings)
    return make_obj(name, v, f, [color] * len(v), mat=mat, bone=bone)


# ---------- head with a real mouth (one mesh, visemes + moods) ----------
# name: (open, width, pucker, smile)   open/smile are radians on the head surface
POSES = {
    "X": (0, 1, 1, None),
    "A": (0, 0.95, 0.6, 0.02),
    "B": (0.045, 1.05, 1, 0.04),
    "C": (0.12, 1, 1, 0.03),
    "D": (0.20, 1.05, 1, 0.03),
    "E": (0.13, 0.75, 1.3, 0.01),
    "F": (0.085, 0.5, 1.8, 0),
    "G": (0.04, 0.9, 0.8, 0.02),
    "H": (0.13, 0.95, 1, 0.03),
    "happy": (0.04, 1.2, 1, 0.10),
    "angry": (0, 0.9, 1, -0.06),
    "surprised": (0.17, 0.65, 1.4, 0),
}


class Head:
    N = 48  # verts around the mouth (multiple of 4)
    OUTER = (
        0.31, 0.37, 0.43, 0.50, 0.57, 0.65, 0.73, 0.82,
        0.91, 1.01, 1.16, 1.36, 1.58, 1.82, 2.1, 2.4, 2.72,
    )

    def __init__(self, center, radii, mouth_el=-26, mouth_w=0.23, lip=0.04, smile=0.05):
        self.c, self.r = Vector(center), Vector(radii)
        self.pitch = math.radians(-mouth_el)
        self.w, self.lip, self.smile = mouth_w, lip, smile

    def dir_uv(self, u, v):
        th = math.hypot(u, v)
        s = math.sin(th) / th if th > 1e-9 else 1
        x, y, z = s * u, -math.cos(th), s * v
        c, sn = math.cos(self.pitch), math.sin(self.pitch)
        return Vector((x, y * c - z * sn, y * sn + z * c))

    def point(self, d, lift=0.0):
        p = Vector([d[i] * self.r[i] for i in range(3)])
        n = Vector([d[i] / self.r[i] for i in range(3)]).normalized()
        return self.c + p + n * lift

    def at(self, az, el, lift=0.0):
        a, e = math.radians(az), math.radians(el)
        return self.point(
            Vector((math.cos(e) * math.sin(a), -math.cos(e) * math.cos(a), math.sin(e))),
            lift,
        )

    def azel(self, d):
        return (
            math.degrees(math.atan2(d.x, -d.y)),
            math.degrees(math.asin(max(-1, min(1, d.z)))),
        )

    def build(self, skin, lip_col, blush, name="head", beard=None, beard_col=None):
        """beard(az, el) -> 0..1. It is part of this mesh, so it follows every mouth shape."""
        N, K = self.N, 3 + len(self.OUTER)
        dark, inner, white = rgb("#5a1f22"), rgb("#3a1013"), rgb("#f6efe4")
        line = mix(lip_col, dark, 0.55)

        def pose(op, wm, puck, smile):
            W = self.w * wm
            up, dn = op * 0.3, op
            verts = []

            def uv(A, Bu, Bd, phi, fall):
                s = math.sin(phi)
                u = A * math.cos(phi)
                return u, (Bu if s >= 0 else Bd) * s + fall * smile * min((u / W) ** 2, 1.2)

            phis = [2 * math.pi * j / N for j in range(N)]
            lipr = [
                (W, up, dn, 0),
                (W * 1.04, up + self.lip * 0.6, dn + self.lip * 0.75, 0.022 * puck * self.r.x),
                (W * 1.1, up + self.lip, dn + self.lip * 1.3, 0),
            ]
            rings = [(a, bu, bd, l, 1.0) for a, bu, bd, l in lipr]
            a2, bu2, bd2 = lipr[2][:3]
            for i, th in enumerate(self.OUTER):
                t = smooth(a2, 1.1, th)
                rings.append(
                    (
                        max(th, a2 + 0.02 * (i + 1)),
                        max(bu2 + (th - bu2) * t, bu2 + (th - 0.24) * 0.8),
                        max(bd2 + (th - bd2) * t, bd2 + (th - 0.24) * 0.8),
                        0,
                        math.exp(-1.1 * (i + 1)),
                    )
                )
            for k, (A, Bu, Bd, lift, fall) in enumerate(rings):
                for phi in phis:
                    d = self.dir_uv(*uv(A, Bu, Bd, phi, fall))
                    if beard and k >= 3:
                        lift_b = beard(*self.azel(d))
                        verts.append(
                            self.point(d, lift + lift_b * 0.07 * self.r.x)
                            + Vector((0, 0, -lift_b ** 3 * 0.12 * self.r.z))
                        )
                    else:
                        verts.append(self.point(d, lift))
            back = self.dir_uv(0, math.pi)
            verts.append(self.point(back))
            for c in (1, 2, 3):  # mouth cavity, going inwards
                for phi in phis:
                    d = self.dir_uv(
                        *uv(W * (1 - 0.14 * c), up + 0.012 * c * (op > 0), dn + 0.012 * c * (op > 0), phi, 1)
                    )
                    verts.append(self.point(d, -0.07 * c * self.r.x))
            verts.append(self.point(self.dir_uv(0, -op * 0.35), -0.24 * self.r.x))
            th_h = min(0.045, up + dn * 0.3) if op > 0 else 0  # upper teeth, zero height when closed
            for row in (0, 1):
                for j in range(11):
                    x = j / 10 * 2 - 1
                    u = x * W * 0.68
                    v = up * math.sqrt(1 - (x * 0.68) ** 2) - row * th_h + smile * (x * 0.68) ** 2
                    verts.append(self.point(self.dir_uv(u, v), -0.035 * self.r.x))
            return verts

        rest = pose(0, 1, 1, self.smile)
        back = K * N
        cav = back + 1
        cav_end = cav + 3 * N
        teeth = cav_end + 1
        faces = grid_faces(K, N, wrap=True)
        faces += [((K - 1) * N + j, (K - 1) * N + (j + 1) % N, back) for j in range(N)]
        ring = lambda c: 0 if c == 0 else cav + (c - 1) * N
        for c in range(3):
            faces += [
                (ring(c) + (j + 1) % N, ring(c) + j, ring(c + 1) + j, ring(c + 1) + (j + 1) % N)
                for j in range(N)
            ]
        faces += [(ring(3) + (j + 1) % N, ring(3) + j, cav_end) for j in range(N)]
        faces += grid_faces(2, 11, base=teeth, flip=True)

        cols = [skin] * len(rest)
        for i in range(3 * N, back + 1):
            az, el = self.azel((rest[i] - self.c).normalized())
            b = max(math.exp(-((az - s * 40) ** 2 / 170 + (el + 14) ** 2 / 80)) for s in (-1, 1))
            col = mix(skin, blush, 0.6 * b)
            if beard and beard(az, el) > 0:
                col = mix(col, beard_col, smooth(0, 1, beard(az, el)))
            cols[i] = col
        for j in range(N):
            cols[j] = line
            cols[N + j] = lip_col
            cols[2 * N + j] = mix(lip_col, skin, 0.65)
        for i in range(cav, teeth):
            cols[i] = inner
        for i in range(teeth, len(rest)):
            cols[i] = white

        # Dedicated clay_skin material so angry flush tints face cleanly without affecting clothes/hair
        o = make_obj(name, rest, faces, cols, mat=material("clay_skin", 0.68), bone="Head")
        for key, (op, wm, puck, smile) in POSES.items():
            add_key(o, key, pose(op, wm, puck, self.smile if smile is None else smile))
        return o

    def stroke(self, name, azel, radii, color, lift=0.01, mat=None, **kw):
        """A tube that hugs the head: eyebrows, mustache, eyelashes."""
        return tube(name, [self.at(a, e, lift) for a, e in azel], radii, color, mat=mat, bone="Head", **kw)

    def brows(self, el, radius, color, inner=8, outer=31, arch=3, tilt=0):
        """Both brows in one mesh with mood keys. Positive dy raises a point."""
        def geo(di=0, dm=0, do=0):
            V, F = [], []
            for s in (-1, 1):
                pts = [
                    self.at(s * inner, el + tilt + di, 0.012),
                    self.at(s * (inner + outer) / 2, el + arch + dm, 0.016),
                    self.at(s * outer, el - tilt + do, 0.012),
                ]
                v, f = tube_geo(pts, [radius * 0.8, radius, radius * 0.35], n=10, sides=8)
                F += [tuple(i + len(V) for i in face) for face in f]
                V += v
            return V, F

        v, f = geo()
        o = make_obj("brows", v, f, [color] * len(v), mat=material("clay", 0.72), bone="Head")
        for key, d in (
            ("happy", (1.5, 2.5, 1.0)),
            ("angry", (-4.8, -1.2, 2.2)),
            ("surprised", (5.0, 7.0, 4.0)),
        ):
            add_key(o, key, geo(*d)[0])
        return o

    def hair(self, color, lo, hi=lambda az: 90, thick=0.09, az_range=(-180, 180), wave=0.0, name="hair"):
        """One smooth shell from hairline lo(az) to hi(az). Edges sink into the scalp, so no gap."""
        nz, ne = 49, 12
        a0, a1 = az_range
        full = a1 - a0 >= 360
        V = []
        for r in range(ne):
            t = r / (ne - 1)
            for i in range(nz):
                az = a0 + (a1 - a0) * i / (nz - 1)
                el = lo(az) + (hi(az) - lo(az)) * t
                edge = smooth(0, 0.22, t) * (smooth(0, 0.22, 1 - t) if hi(az) < 89 else 1)
                if not full:
                    edge *= smooth(0, 0.12, min(i, nz - 1 - i) / (nz - 1))
                w = 1 + wave * math.sin(math.radians(az * 7) + t * 5)
                V.append(
                    self.at(
                        az,
                        min(el, 89.9),
                        -0.012 * self.r.x + edge * (thick * w * self.r.x + 0.012 * self.r.x),
                    )
                )
        F = grid_faces(ne, nz)
        return make_obj(name, V, F, [color] * len(V), mat=material("clay", 0.72), bone="Head")

    def eyes_rigged(self, az, el, size, iris_hex, skin_col, lash_col=None):
        """Glossy Pixar 3D eyes with:
        - Sclera (static glossy whites)
        - Iris + pupil + glint combined mesh with look_left / look_right / look_up shape keys
        - Real SPHERICAL dome upper eyelids centered on each eyeball (radius = size * 1.14)
          so blink closes cleanly with ZERO iris poke-through and ZERO boxy edges!
        - Optional crisp curved eyelashes hugging the upper eyeball edge for Meethi Madam
        """
        eye_mat = material("eye", rough=0.14, metal=0.04)
        skin_mat = material("clay_skin", rough=0.68)
        eye_centers = [self.at(s * az, el, -0.55 * size) for s in (-1, 1)]

        # 1. Static glossy whites
        wV, wF, wC = [], [], []
        for c in eye_centers:
            v, f = uv_sphere_geo(c, (size, size, size * 1.08), segs=20, rings=12)
            wF += [tuple(i + len(wV) for i in face) for face in f]
            wV += v
            wC += [rgb("#fbf8f2")] * len(v)
        make_obj("eyes_white", wV, wF, wC, mat=eye_mat, bone="Head")

        # 2. Rigged Iris + Pupil + Catchlight Glint (look_left / look_right / look_up)
        def build_iris_geo(dx=0.0, dz=0.0):
            V, F, C = [], [], []
            for s in (-1, 1):
                for rad, depth, col, sc, off in (
                    (size * 0.58, 0.30 * size, rgb(iris_hex), 0.50, Vector((dx, 0, dz))),
                    (size * 0.30, 0.44 * size, rgb("#120a08"), 0.50, Vector((dx * 1.08, 0, dz * 1.08))),
                    (size * 0.12, 0.60 * size, rgb("#ffffff"), 0.50, Vector((dx + 0.25 * size, 0, dz + 0.24 * size))),
                ):
                    c = self.at(s * az, el, depth) + off
                    v, f = uv_sphere_geo(c, (rad, rad * sc, rad * 1.08), segs=14, rings=8)
                    F += [tuple(i + len(V) for i in face) for face in f]
                    V += v
                    C += [col] * len(v)
            return V, F, C

        iV, iF, iC = build_iris_geo(0.0, 0.0)
        iris_obj = make_obj("eyes_iris", iV, iF, iC, mat=eye_mat, bone="Head")
        add_key(iris_obj, "look_left", build_iris_geo(-0.22 * size, 0.0)[0])
        add_key(iris_obj, "look_right", build_iris_geo(0.22 * size, 0.0)[0])
        add_key(iris_obj, "look_up", build_iris_geo(0.0, 0.20 * size)[0])

        # 3. Spherical upper eyelid dome shells (centered on eyeball, exact front-latitude sweep!)
        def build_lid_geo(top_lat_deg=86.0, bot_lat_deg=64.0, r_scale=1.06, tuck_y=0.0):
            """Exact spherical dome spanning front elevation [bot_lat_deg .. top_lat_deg].
            Top = +90 deg, straight front = 0 deg, bottom = -90 deg.
            """
            V, F, C = [], [], []
            rows, cols = 8, 16
            r_x = size * r_scale * 1.10
            r_y = size * r_scale * 1.34
            r_z = size * r_scale * 1.16
            for s, c in zip((-1, 1), eye_centers):
                base = len(V)
                for r in range(rows):
                    tr = r / (rows - 1)
                    lat = math.radians(top_lat_deg + (bot_lat_deg - top_lat_deg) * tr)
                    cl, sl = math.cos(lat), math.sin(lat)
                    for j in range(cols):
                        tc = (j / (cols - 1)) * 2 - 1
                        th = tc * math.radians(82)
                        lx = r_x * cl * math.sin(th)
                        ly = -r_y * cl * math.cos(th) + tuck_y
                        lz = r_z * sl
                        V.append(c + Vector((lx, ly, lz)))
                        is_edge = r == rows - 1 and abs(tc) < 0.88 and bot_lat_deg < 45.0
                        C.append(lash_col if (lash_col and is_edge) else (mix(skin_col, rgb("#2b1c18"), 0.55) if is_edge else skin_col))
                F += grid_faces(rows, cols, base=base)
            return V, F, C

        lid_rest_V, lid_rest_F, lid_rest_C = build_lid_geo(top_lat_deg=86.0, bot_lat_deg=68.0, r_scale=0.80, tuck_y=size * 0.72)
        lids_obj = make_obj("eyelids", lid_rest_V, lid_rest_F, lid_rest_C, mat=skin_mat, bone="Head")
        # Full closed spherical Pixar blink (covers +86 deg down to -82 deg + extra Y clearance for catchlight glint!)
        add_key(lids_obj, "blink", build_lid_geo(top_lat_deg=86.0, bot_lat_deg=-82.0, r_scale=1.10, tuck_y=-size * 0.08)[0])
        # Stern angry upper-lid drop (clean focused squint down to +22 deg!)
        add_key(lids_obj, "angry", build_lid_geo(top_lat_deg=86.0, bot_lat_deg=22.0, r_scale=1.02, tuck_y=-size * 0.02)[0])
        # Wide-eyed surprised tuck
        add_key(lids_obj, "surprised", build_lid_geo(top_lat_deg=86.0, bot_lat_deg=74.0, r_scale=0.78, tuck_y=size * 0.72)[0])

        # 4. Delicate curved upper eyelashes hugging the eyeball rim (Meethi Madam / Sweet Madam)
        if lash_col:
            for s, c in zip((-1, 1), eye_centers):
                pts = []
                for j in range(9):
                    tc = (j / 8) * 2 - 1
                    th = tc * math.radians(52)
                    pts.append(c + Vector((
                        size * 1.02 * math.sin(th) + s * 0.008 * max(0.0, tc * s),
                        -size * 0.92 * math.cos(th),
                        size * (0.86 - 0.30 * tc * tc),
                    )))
                tube(
                    f"lash_{'L' if s > 0 else 'R'}",
                    pts,
                    [0.006, 0.011, 0.005],
                    lash_col,
                    mat=material("clay", 0.55),
                    n=12,
                    sides=8,
                    bone="Head",
                )

    def ears(self, skin_col, el=-2):
        skin_mat = material("clay_skin", rough=0.68)
        for s in (-1, 1):
            c = self.at(s * 92, el, 0.01)
            ellipsoid(f"ear_{'L' if s > 0 else 'R'}", c, (0.068, 0.055, 0.098), skin_col, mat=skin_mat, segs=12, rings=10, bone="Head")


# ---------- body: lathe torso + cloth that sits on it ----------
class Torso:
    def __init__(self, profile):
        """profile = [(z, rx, ry), ...] from hem to neck."""
        self.p = profile

    def radius(self, z):
        p = self.p
        z = max(p[0][0], min(p[-1][0], z))
        for (z0, x0, y0), (z1, x1, y1) in zip(p, p[1:]):
            if z <= z1:
                t = (z - z0) / (z1 - z0)
                return x0 + (x1 - x0) * t, y0 + (y1 - y0) * t

    def at(self, az, z, lift=0.0):
        rx, ry = self.radius(z)
        a = math.radians(az)
        return Vector(((rx + lift) * math.sin(a), -(ry + lift) * math.cos(a), z))

    def build(self, color, name="torso", rows=24, sides=32):
        z0, z1 = self.p[0][0], self.p[-1][0]
        V = [self.at(360 * j / sides, z0 + (z1 - z0) * i / (rows - 1)) for i in range(rows) for j in range(sides)]
        F = grid_faces(rows, sides, wrap=True)
        F += [tuple(range(sides))[::-1], tuple(range((rows - 1) * sides, rows * sides))]
        return make_obj(name, V, F, [color] * len(V), mat=material("clay", 0.72), sharp_deg=50, bone="Spine")

    def drape(self, edge_a, edge_b, color, border=None, lift=0.018, folds=0.008, name="drape", rows=24, mat=None):
        """Cloth strip between two edges, each a list of (az, z). Optional crisp border (zari/lapel)."""
        A = catmull([(a, z, 0) for a, z in edge_a], rows)
        B = catmull([(a, z, 0) for a, z in edge_b], rows)
        us = [0, 0.12, 0.1201, 0.25, 0.38, 0.5, 0.62, 0.75, 0.8799, 0.88, 1]
        V, C = [], []
        for i in range(rows):
            for u in us:
                p = A[i].lerp(B[i], u)
                V.append(self.at(p.x, p.y, lift + folds * math.sin(u * math.pi * 5) * (0.12 < u < 0.88)))
                C.append(border if border and (u <= 0.12 or u >= 0.88) else color)
        F = grid_faces(rows, len(us))
        o = make_obj(name, V, F, C, mat=mat or material("clay", 0.68), bone="Spine")
        nrm = o.data.polygons[len(F) // 2]
        if nrm.normal.dot(Vector((nrm.center.x, nrm.center.y, 0))) < 0:
            o.data.flip_normals()
        return o


def add_neck(skin_col, z0=1.02, z1=1.20):
    tube("neck", [(0, 0, z0), (0, 0, z1)], [0.115, 0.105], skin_col, mat=material("clay_skin", 0.68), n=6, sides=14, bone="Spine")


def add_arms(sleeve, skin, x, z, bangles_col=None):
    for s in (-1, 1):
        b = "Arm_L" if s > 0 else "Arm_R"
        pts = [
            (s * (x - 0.08), 0, z),
            (s * (x + 0.07), 0, z - 0.07),
            (s * (x + 0.15), -0.02, z - 0.32),
            (s * (x + 0.17), -0.10, z - 0.55),
        ]
        tube(f"arm_{'L' if s > 0 else 'R'}", pts, [0.125, 0.11, 0.085, 0.07], sleeve, mat=material("clay", 0.72), bone=b)
        if bangles_col:
            gold_mat = material("gold", rough=0.24, metal=0.82)
            for off in (0.015, 0.048):
                ring = [
                    (
                        s * (x + 0.17) + 0.074 * math.cos(a),
                        -0.10 + 0.074 * math.sin(a),
                        z - 0.54 + off,
                    )
                    for a in (2 * math.pi * i / 12 for i in range(13))
                ]
                tube(f"bangle_{'L' if s > 0 else 'R'}", ring, [0.012, 0.012], bangles_col, mat=gold_mat, n=16, sides=6, bone=b)
        tube(f"hand_{'L' if s > 0 else 'R'}", [pts[-1], (s * (x + 0.17), -0.13, z - 0.66)], [0.056, 0.075], skin, mat=material("clay_skin", 0.68), n=6, sides=14, bone=b)


def add_grounded_legs(leg_col, shoe_col, spread=0.145, skirt_col=None, skirt_border=None):
    """Cute grounded Pixar legs/dhoti/saree-hem + rounded shoes touching z = 0.0 cleanly."""
    if skirt_col:
        # Smooth bell-shaped wrapped saree skirt from waist (z = 0.42) down to ankles (z = 0.08)
        sk = Torso([
            (0.08, 0.37, 0.285),
            (0.24, 0.355, 0.27),
            (0.42, 0.345, 0.262),
        ])
        sk.build(skirt_col, name="saree_skirt", rows=12, sides=30)
        if skirt_border:
            # Crisp thin gold hem border hugging the saree edge
            hem_ring = [
                (0.376 * math.sin(a), -0.291 * math.cos(a), 0.10)
                for a in (2 * math.pi * i / 30 for i in range(31))
            ]
            tube("saree_hem_border", hem_ring, [0.014, 0.014], skirt_border, mat=material("gold", 0.28, 0.78), n=34, sides=6, bone="Root")
            # Crisp thin gold waist band hiding the blouse-to-saree seam
            waist_ring = [
                (0.352 * math.sin(a), -0.269 * math.cos(a), 0.415)
                for a in (2 * math.pi * i / 30 for i in range(31))
            ]
            tube("saree_waist_border", waist_ring, [0.012, 0.012], skirt_border, mat=material("gold", 0.28, 0.78), n=34, sides=6, bone="Spine")
    else:
        for s in (-1, 1):
            b = "Leg_L" if s > 0 else "Leg_R"
            tube(
                f"leg_{'L' if s > 0 else 'R'}",
                [(s * spread, 0, 0.32), (s * spread, 0, 0.08)],
                [0.105, 0.085],
                leg_col,
                mat=material("clay", 0.74),
                n=6,
                sides=14,
                bone=b,
            )
    for s in (-1, 1):
        b = "Leg_L" if s > 0 else "Leg_R"
        ellipsoid(
            f"shoe_{'L' if s > 0 else 'R'}",
            (s * spread, -0.045, 0.055),
            (0.095, 0.135, 0.058),
            shoe_col,
            mat=material("clay", 0.50),
            segs=14,
            rings=10,
            bone=b,
        )


# ---------- Armature Rigging + All Baked NLA Clips ----------
def rig_and_export(name, out_glb: Path, extra_clips=None, arm_x=0.30, arm_z=0.90):
    bpy.ops.object.mode_set(mode="OBJECT") if bpy.context.object else None
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]

    # Create clean 7-bone Armature matching profiles.ts SHARED_BONE_MAP
    bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0))
    arm_obj = bpy.context.active_object
    arm_obj.name = f"{name}_rig"
    eb = arm_obj.data.edit_bones
    root = eb[0]
    root.name = "Root"
    root.head = (0, 0, 0.25)
    root.tail = (0, 0, 0.55)

    spine = eb.new("Spine")
    spine.head = (0, 0, 0.45)
    spine.tail = (0, 0, 1.05)
    spine.parent = root

    head_b = eb.new("Head")
    head_b.head = (0, 0, 1.05)
    head_b.tail = (0, 0, 2.05)
    head_b.parent = spine

    arm_l = eb.new("Arm_L")
    arm_l.head = (arm_x - 0.04, 0, arm_z)
    arm_l.tail = (arm_x + 0.17, -0.10, arm_z - 0.55)
    arm_l.parent = spine

    arm_r = eb.new("Arm_R")
    arm_r.head = (-(arm_x - 0.04), 0, arm_z)
    arm_r.tail = (-(arm_x + 0.17), -0.10, arm_z - 0.55)
    arm_r.parent = spine

    leg_l = eb.new("Leg_L")
    leg_l.head = (0.145, 0, 0.32)
    leg_l.tail = (0.145, 0, 0.02)
    leg_l.parent = root

    leg_r = eb.new("Leg_R")
    leg_r.head = (-0.145, 0, 0.32)
    leg_r.tail = (-0.145, 0, 0.02)
    leg_r.parent = root
    bpy.ops.object.mode_set(mode="OBJECT")

    # Parent every mesh cleanly to the armature with exact 1.0 weight to its designated bone
    for m in meshes:
        bname = m.get("_bone", "Head")
        if bname not in [b.name for b in arm_obj.data.bones]:
            bname = "Spine"
        vg = m.vertex_groups.new(name=bname)
        vg.add(list(range(len(m.data.vertices))), 1.0, "REPLACE")
        mod = m.modifiers.new(name="Armature", type="ARMATURE")
        mod.object = arm_obj
        m.parent = arm_obj

    # Bake all required NLA animation clips
    arm_obj.animation_data_create()

    def pose_bone(bname, rot_deg=(0, 0, 0), loc=(0, 0, 0)):
        pb = arm_obj.pose.bones[bname]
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
        pose_bone("Spine", (2, 0, 0), (0, 0, 0.015))
        pose_bone("Head", (-2, 4, 0))
        pose_bone("Arm_L", (-4, 0, 3))
        pose_bone("Arm_R", (-4, 0, -3))
        key_all(30)
        reset_pose()
        key_all(60)

    def anim_talking():
        key_all(1)
        pose_bone("Head", (3, -5, 2))
        pose_bone("Arm_R", (-26, 0, -14))
        pose_bone("Arm_L", (-14, 0, 10))
        key_all(12)
        pose_bone("Head", (-3, 6, -2))
        pose_bone("Arm_R", (-42, 0, -20))
        pose_bone("Arm_L", (-24, 0, 16))
        key_all(24)
        reset_pose()
        key_all(36)

    def anim_happy_jump():
        key_all(1)
        pose_bone("Root", (0, 0, 0), (0, 0, -0.04))
        key_all(7)
        pose_bone("Root", (0, 0, 0), (0, 0, 0.28))
        pose_bone("Arm_L", (-110, 0, 22))
        pose_bone("Arm_R", (-110, 0, -22))
        pose_bone("Head", (-8, 0, 0))
        key_all(16)
        reset_pose()
        key_all(28)

    def anim_angry():
        key_all(1)
        pose_bone("Spine", (10, 0, 0))
        pose_bone("Head", (6, -14, 0))
        pose_bone("Arm_L", (-42, 0, 28))
        pose_bone("Arm_R", (-42, 0, -28))
        pose_bone("Leg_R", (-18, 0, 0))
        key_all(8)
        pose_bone("Spine", (12, 0, 0))
        pose_bone("Head", (8, 14, 0))
        pose_bone("Leg_R", (0, 0, 0))
        pose_bone("Leg_L", (-18, 0, 0))
        key_all(16)
        pose_bone("Head", (6, -10, 0))
        pose_bone("Leg_L", (0, 0, 0))
        key_all(24)
        reset_pose()
        key_all(34)

    def anim_counting():
        key_all(1)
        pose_bone("Spine", (0, 0, -5))
        pose_bone("Head", (-6, -8, 0))
        pose_bone("Arm_R", (-35, 0, -32))
        pose_bone("Arm_L", (-12, 0, 12))
        key_all(10)
        pose_bone("Head", (-10, -12, 0))
        pose_bone("Arm_R", (-50, 0, -44))
        key_all(20)
        pose_bone("Head", (-6, -8, 0))
        pose_bone("Arm_R", (-35, 0, -32))
        key_all(30)

    def anim_facepalm():
        key_all(1)
        pose_bone("Head", (12, 0, 0))
        pose_bone("Arm_L", (-88, 0, -12))
        pose_bone("Spine", (5, 0, 0))
        key_all(14)
        pose_bone("Head", (14, -5, 0))
        key_all(28)
        reset_pose()
        key_all(42)

    def anim_celebrate():
        key_all(1)
        pose_bone("Root", (0, 0, 0), (0, 0, 0.22))
        pose_bone("Arm_L", (-125, 0, 22))
        pose_bone("Arm_R", (-125, 0, -22))
        pose_bone("Head", (-8, 10, 0))
        key_all(12)
        pose_bone("Root", (0, 0, 0), (0, 0, 0.04))
        pose_bone("Head", (-8, -10, 0))
        key_all(24)
        pose_bone("Root", (0, 0, 0), (0, 0, 0.25))
        key_all(36)
        reset_pose()
        key_all(48)

    def anim_sneeze():
        key_all(1)
        pose_bone("Head", (-18, 0, 0))
        pose_bone("Spine", (-8, 0, 0))
        key_all(10)
        pose_bone("Head", (28, 0, 0))
        pose_bone("Spine", (14, 0, 0))
        pose_bone("Arm_L", (-52, 0, 20))
        pose_bone("Arm_R", (-52, 0, -20))
        key_all(16)
        reset_pose()
        key_all(32)

    def anim_sad():
        key_all(1)
        pose_bone("Spine", (10, 0, 0))
        pose_bone("Head", (14, -6, 0))
        key_all(25)
        pose_bone("Head", (16, 6, 0))
        key_all(50)

    def anim_thinking():
        key_all(1)
        pose_bone("Head", (-6, 10, 4))
        pose_bone("Arm_R", (-80, 0, 18))
        key_all(24)
        pose_bone("Head", (-8, 14, 6))
        key_all(48)

    def anim_wave():
        key_all(1)
        pose_bone("Arm_L", (-118, 0, 16))
        pose_bone("Head", (0, -6, 4))
        key_all(10)
        pose_bone("Arm_L", (-118, 0, 42))
        pose_bone("Head", (0, 6, -4))
        key_all(20)
        pose_bone("Arm_L", (-118, 0, 16))
        key_all(30)
        reset_pose()
        key_all(40)

    def anim_walk():
        key_all(1)
        pose_bone("Leg_L", (18, 0, 0))
        pose_bone("Leg_R", (-18, 0, 0))
        pose_bone("Arm_L", (-14, 0, 0))
        pose_bone("Arm_R", (14, 0, 0))
        key_all(15)
        pose_bone("Leg_L", (-18, 0, 0))
        pose_bone("Leg_R", (18, 0, 0))
        pose_bone("Arm_L", (14, 0, 0))
        pose_bone("Arm_R", (-14, 0, 0))
        key_all(30)

    clips = {
        "idle": anim_idle,
        "talking": anim_talking,
        "happy_jump": anim_happy_jump,
        "angry": anim_angry,
        "counting": anim_counting,
        "facepalm": anim_facepalm,
        "celebrate": anim_celebrate,
        "sneeze": anim_sneeze,
    }
    if extra_clips:
        for cname in extra_clips:
            if cname == "sad":
                clips["sad"] = anim_sad
            elif cname == "thinking":
                clips["thinking"] = anim_thinking
            elif cname == "wave":
                clips["wave"] = anim_wave
            elif cname == "walk":
                clips["walk"] = anim_walk

    for cname, fn in clips.items():
        build_action(cname, fn)

    out_glb.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(out_glb),
        export_format="GLB",
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_bake_animation=True,
        export_morph=True,
        export_morph_normal=False,
        export_skins=True,
        export_apply=False,
    )
    verify_glb(out_glb, list(clips.keys()))


def verify_glb(glb_path: Path, required_clips):
    required_keys = [
        "A", "B", "C", "D", "E", "F", "G", "H", "X",
        "blink", "look_left", "look_right", "look_up",
        "angry", "happy", "surprised",
    ]
    size_mb = glb_path.stat().st_size / (1024 * 1024)
    if size_mb >= 5.0:
        raise RuntimeError(f"{glb_path.name} exceeds 5 MB limit ({size_mb:.2f} MB)")
    raw = glb_path.read_bytes()
    magic, _, _ = struct.unpack_from("<4sII", raw, 0)
    if magic != b"glTF":
        raise RuntimeError(f"Invalid GLB header: {glb_path}")
    chunk_len, _ = struct.unpack_from("<I4s", raw, 12)
    gltf = json.loads(raw[20 : 20 + chunk_len].decode("utf-8"))

    anim_names = {a.get("name") for a in gltf.get("animations", [])}
    missing_anims = [c for c in required_clips if c not in anim_names]
    if missing_anims:
        raise RuntimeError(f"{glb_path.name} missing clips: {missing_anims}")

    target_names = set()
    for mesh in gltf.get("meshes", []):
        for tn in mesh.get("extras", {}).get("targetNames", []):
            target_names.add(tn)
    missing_keys = [k for k in required_keys if k not in target_names]
    if missing_keys:
        raise RuntimeError(f"{glb_path.name} missing shape keys: {missing_keys}")

    for acc in gltf.get("accessors", []):
        if acc.get("type") == "VEC3" and acc.get("componentType") == 5126 and not acc.get("normalized"):
            mx = acc.get("max", [0, 0, 0])
            if len(mx) == 3 and (mx[1] >= 2.6 or mx[2] >= 2.6):
                raise RuntimeError(f"{glb_path.name} has rogue vertex spike: max={mx}")

    print(
        f"VERIFIED {glb_path.name}: {size_mb:.2f} MB | "
        f"{len(anim_names)} clips | {len(target_names)} shape keys"
    )
