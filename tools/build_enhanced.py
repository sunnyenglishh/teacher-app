"""Offline derivative builder for the three shipped Blender GLBs. Requires NumPy."""
import json
import struct
from pathlib import Path

import numpy as np

BASE = Path(__file__).resolve().parents[1] / "public" / "models"
SKIN = {"scientist": [.76, .405, .234], "aryabhata": [.58, .274, .141],
        "danda_sir": [.665, .32, .182]}
PALETTE = {
    "Iris": [.46, .205, .056], "Pupil": [.009, .006, .012],
    "EyeWhite": [.93, .896, .81], "Lips": [.46, .102, .072],
    "Teeth": [.9, .84, .74], "MouthCavity": [.065, .006, .012],
    "Cheek": [.82, .276, .164], "Tongue": [.63, .094, .102],
    "WhiteHair": [.84, .855, .89], "DarkHair": [.058, .029, .024],
    "ScholarHair": [.052, .03, .022], "LabCoat": [.78, .865, .93],
    "NehruJacket": [.276, .041, .028], "Kurta": [.91, .78, .561],
    "CreamKurta": [.84, .698, .452], "SaffronShawl": [.975, .238, .018],
    "PointerWood": [.235, .077, .023], "Vest": [.028, .137, .268],
    "BowTie": [.63, .022, .043], "Pants": [.043, .073, .128],
}
DTYPES = {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
WIDTH = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


class Model:
    def __init__(self, path):
        raw = path.read_bytes()
        assert raw[:4] == b"glTF"
        n = struct.unpack_from("<I", raw, 12)[0]
        self.g = json.loads(raw[20:20+n])
        self.acc = self.g["accessors"]
        self.views = self.g["bufferViews"]
        self.parts = []
        for v in self.views:
            start = 28 + n + v.get("byteOffset", 0)
            assert "byteStride" not in v and v["buffer"] == 0
            self.parts.append(raw[start:start+v["byteLength"]])

    def read(self, index):
        a = self.acc[index]
        def unpack(v, count, kind, width):
            return np.frombuffer(self.parts[v["bufferView"]], DTYPES[kind],
                                 count*width, v.get("byteOffset", 0)).reshape(count, width).copy()
        n, kind, width = a["count"], a["componentType"], WIDTH[a["type"]]
        data = unpack(a, n, kind, width) if "bufferView" in a else np.zeros((n, width), DTYPES[kind])
        if "sparse" in a:
            s = a["sparse"]
            idx = unpack(s["indices"], s["count"], s["indices"]["componentType"], 1)
            data[idx[:, 0]] = unpack(s["values"], s["count"], kind, width)
        return data

    def view(self, data):
        buf = data.tobytes()
        self.parts.append(buf)
        self.views.append(dict(buffer=0, byteLength=len(buf)))
        return len(self.parts)-1

    def write(self, data, index=None, sparse=False, bounds=False):
        if index is None:
            index = len(self.acc)
            self.acc.append({})
        assert len(data) < 65536 and np.isfinite(data).all()
        kind = next(k for k, v in DTYPES.items() if data.dtype == np.dtype(v))
        a = dict(count=len(data), componentType=kind,
                 type=next(k for k, v in WIDTH.items() if v == data.shape[1]))
        if bounds:
            a.update(min=data.min(axis=0).tolist(), max=data.max(axis=0).tolist())
        if sparse:
            ids = np.flatnonzero(np.any(data != 0, axis=1)).astype("<u2")
            if len(ids):
                a["sparse"] = dict(count=len(ids), indices=dict(bufferView=self.view(ids), componentType=5123),
                                   values=dict(bufferView=self.view(data[ids])))
        else:
            a["bufferView"] = self.view(data)
        self.acc[index] = a
        return index

    def save(self, path):
        # Pack only views still referenced by accessors. These sources have no images.
        assert not self.g.get("images")
        packed, ids, buf = [], {}, bytearray()
        for a in self.acc:
            for v in (a, *[v for v in a.get("sparse", {}).values() if isinstance(v, dict)]):
                if "bufferView" not in v:
                    continue
                old = v["bufferView"]
                if old not in ids:
                    ids[old] = len(packed)
                    packed.append(dict(self.views[old], byteOffset=len(buf)))
                    buf.extend(self.parts[old])
                    buf.extend(bytes(-len(buf) % 4))
                v["bufferView"] = ids[old]
        self.g["bufferViews"] = packed
        self.g["buffers"] = [dict(byteLength=len(buf))]
        encoded = json.dumps(self.g, separators=(",", ":")).encode()
        encoded += b" " * (-len(encoded) % 4)
        path.write_bytes(struct.pack("<4s4I", b"glTF", 2, 28+len(encoded)+len(buf),
                                     len(encoded), 0x4E4F534A) + encoded +
                         struct.pack("<I4s", len(buf), b"BIN\0") + buf)


def add_details(model, prim, poses, specs):
    """Add small smoothly shaded forms to existing material groups and arm weights."""
    attrs = prim["attributes"]
    count = model.acc[attrs["POSITION"]]["count"]
    indices = [model.read(prim["indices"])]
    values = {k: [model.read(i)] for k, i in attrs.items()}
    for joint, center, radius, roll, curl in specs:
        theta, phi = np.mgrid[0:np.pi:9j, 0:2*np.pi:13j]
        xyz = np.stack([np.sin(theta)*np.cos(phi), np.cos(theta),
                        np.sin(theta)*np.sin(phi)], axis=-1).reshape(-1, 3)
        rot = np.array([[np.cos(roll), np.sin(roll), 0], [-np.sin(roll), np.cos(roll), 0], [0, 0, 1]])
        norm = (xyz / radius) @ rot
        pts = (xyz * radius) @ rot + center
        pts[:, 2] += curl * np.square(np.minimum(xyz[:, 1], 0))
        n = len(pts)
        values["POSITION"].append(pts)
        values["NORMAL"].append(norm / np.linalg.norm(norm, axis=1, keepdims=True))
        values["TEXCOORD_0"].append(np.zeros((n, 2)))
        values["JOINTS_0"].append(np.tile([joint, 0, 0, 0], (n, 1)))
        values["WEIGHTS_0"].append(np.tile([1, 0, 0, 0], (n, 1)))
        faces = []
        for i in range(8):
            for j in range(12):
                a = count + i*13+j
                if i:
                    faces.extend([a, a+1, a+13])
                if i < 7:
                    faces.extend([a+1, a+14, a+13])
        indices.append(np.array(faces)[:, None])
        count += n
    for k, chunks in values.items():
        model.write(np.concatenate(chunks).astype(chunks[0].dtype), attrs[k], bounds=k == "POSITION")
    model.write(np.concatenate(indices).astype(indices[0].dtype), prim["indices"])
    for key, delta in poses.items():
        poses[key] = np.pad(delta, ((0, count-len(delta)), (0, 0)))


def details(mat, teacher):
    grip = .4464 if teacher == "danda_sir" else .3968
    for side, bone in [(-1, 4), (1, 5)]:
        held = side == 1
        cx = side*grip
        if mat == "Skin":
            for i, length in enumerate([.044, .051, .048, .038]):
                yield (bone, [cx+side*(i-1.5)*.029, .786 if held else .775, .039 if held else .012],
                       [.018, length*(.8 if held else 1), .023], side*(i-1.5)*.065, -.023 if held else -.012)
            yield (bone, [cx-side*.053, .825, .04], [.026, .044, .025], side*-.55, 0)
        if mat == "Pupil":
            yield (6, [side*.105, 1.901, .311 + .007*(teacher == "danda_sir")],
                   [.063, .0045, .004], 0, 0)
        if mat in ("LabCoat", "CreamKurta", "Kurta"):
            yield (bone, [cx-side*.012, .904, 0], [.08, .039, .081], side*.22, 0)
        if mat == "LabCoat":
            yield (3, [side*.108, 1.253, .186], [.049, .152, .022], -side*.42, 0)
        if mat == "NehruJacket":
            yield (3, [side*.076, 1.408, .154], [.095, .051, .039], side*.18, 0)
        if mat == "GoldTrim":
            for i in range(5):
                yield (3, [side*(i+.5)*.031, 1.31+i*.01, .201-i*.009],
                       [.016, .017, .016], 0, 0)

def sculpt(name, teacher, p, poses, joints):
    x, y, z = p.T
    ax = np.abs(x)
    color = np.ones_like(p)
    smile = poses["happy"]
    blink = poses["blink"]
    lid = blink[:, 1] < -.5
    # Blender joins the parts in head-local space. Reconstruct targets
    # around their actual centers in the exported mesh, never the origin.
    if name == "Skin":
        hand = (joints == 4) | (joints == 5)
        y[hand] += .004
        z[hand] *= .78
        nose = (z > .297) & (ax < .065) & (y < 1.813) & (y > 1.695)
        color[nose] *= [1, .82, .76]
        color[lid] *= [.83, .69, .62]
        arch = ((ax[lid]-.105)/.07)**2
        local = y[lid]-1.912
        y[lid] = 1.902 + local - .038*arch
        z[lid] -= .019*arch
        blink[lid, 1] = 1.84 - y[lid] + local*4.95
        blink[lid, 2] = .006
        poses["angry"][lid, 1] = -.012
        poses["angry"][lid, 2] = .004
        smile[lid, 1] = -.005
        # Soft warmth across the cheeks and shadow under the frames.
        front = np.clip(z/.22, 0, 1)
        blush = np.exp(-((ax-.17)/.073)**2-((y-1.72)/.065)**2)*front
        color[:, 1] -= .23*blush
        color[:, 2] -= .19*blush
        color *= 1-(.19*front*np.exp(-((y-1.86)/.092)**2))[:, None]
    elif name in ("Iris", "Pupil", "Catchlight", "EyeWhite"):
        # Contract the visible eye behind the lid. This also hides the
        # catchlight at full closure, including on a diagonal glance.
        blink[:, 1] = (1.838-y)*.92
        blink[:, 2] = -.069
        poses["look_left"] *= .59
        poses["look_right"] *= .59
        poses["look_up"] *= .55
        if name == "EyeWhite":
            color *= np.clip(1-(y-1.84)*3.5, .7, 1)[:, None]
            smile[:, 1] = np.maximum(0, 1.84-y)*.22
        if name == "Iris":
            radius = np.hypot((ax-.105)/.042, (y-1.84)/.044)
            color *= (.28+.72*np.exp(-((radius-.74)/.17)**2))[:, None]
            color *= np.clip(.84-(y-1.84)*12, .32, 1)[:, None]
        if name == "Pupil":
            lash = y > 1.89
            x[~lash] += np.sign(x[~lash])*(ax[~lash]-.105)*.115
            t = ((ax[lash]-.105)/.063)**2
            y[lash] -= .009+.037*t
            z[lash] -= .032*t
            blink[lash, 1] = -.064+.048*t
            blink[lash, 2] = .019
            smile[lash, 1] = -.005
            poses["angry"][lash, 1] = -.012
            poses["surprised"][lash, 1] = .013
    elif name in ("Lips", "MouthCavity", "Teeth", "Tongue"):
        u = np.minimum(ax/.081, 1)
        y[:] += .008*u*u
        smile[:, 1] = .021*u*u
        smile[:, 0] = x*.126
        smile[:, 2] = -.004*u
        if name == "Lips":
            # Existing B deltas distinguish the two lip surfaces.
            upper = poses["B"][:, 1] > 0
            color[upper] *= [.78, .62, .57]
            y[:] = 1.595 + .01*u*u + (y-1.595-.008*u*u)*(.78-.56*u*u)
            z[:] -= .011
            x[:] *= 1.08
            smile[:, 0] = x*.2
            for key in "ABCDEFGH":
                poses[key][:, 1] *= (1-.98*u*u)*.77
                poses[key][:, 0] *= .78
                poses[key][:, 2] *= .67
        if name == "MouthCavity":
            for key, height in zip("BCDEFGH", [.017, .028, .041, .026, .018, .014, .022]):
                delta = poses[key]
                delta[:, 1] = (y-1.595-.008*u*u)*(height/.008-1)-height*.23
                delta[:, 2] = .032
                delta[:, 0] = x*dict(E=-.19, F=-.38, B=.07).get(key, 0)
        if name == "Teeth":
            for key in "BCDG":
                poses[key][:, 2] *= .78
                poses[key][:, 1] *= .75
        if name == "Tongue":
            for key in "CDH":
                poses[key][:, 2] *= .79
    elif name == "Cheek":
        smile[:, 1] = .013
        smile[:, 2] = .007
        color *= np.clip(.85+(y-1.72)*2, .62, 1)[:, None]
    elif name.endswith("Hair"):
        brows = smile[:, 1] > .01
        v = (ax[brows]-.105)/.083
        y[brows] += .013-.022*v*v
        smile[brows, 1] *= .54
        poses["surprised"][brows, 1] *= .65
        poses["angry"][brows] *= .46
        color[brows] *= [.56, .5, .44]
        curl = np.clip((1.79-y)/.05, 0, 1)*np.clip((y-1.565)/.09, 0, 1)*np.clip((z-.18)/.065, 0, 1)
        y[:] += curl*(.01+.017*np.square(ax/.21))
        smile[:, 1] += curl*.015*np.minimum(1, ax/.16)
        if name == "WhiteHair":
            locks = np.clip((y-1.72)/.125, 0, 1)*(~brows)
            x[:] += locks*.014*np.sin(22*y+8*z)
            y[:] += locks*.009*np.sin(22*x-8*z)
        color *= (.94+.06*np.cos(108*x+40*y))[:, None]
        color *= (.8+.2*np.clip((y-1.7)/.58, 0, 1))[:, None]
    elif name in ("LabCoat", "Kurta", "CreamKurta", "SaffronShawl", "NehruJacket", "Vest"):
        color *= (.69+.31*np.clip((y-.66)/.69, 0, 1))[:, None]
        arm = ((joints == 4) | (joints == 5)) & (y < 1.28)
        z[arm] *= 1.19
        if name == "NehruJacket":
            color *= (1-.42*np.exp(-(x/.016)**2))[:, None]
    elif name == "Tadpatra":
        # Extend the subdivided parchment to meet both end caps.
        x[:] = .44+(x-.44)*1.48
        z[:] = .06+(z-.06)*1.44
    elif name == "GoldTrim":
        caps = joints == 5
        x[caps] = .44+(x[caps]-.44)*.87
    elif name == "PointerWood":
        # Position the grip on the palm and orient the tip away from the face.
        center = (p.max(axis=0)+p.min(axis=0))/2
        axis = np.linalg.svd(p-center, full_matrices=False)[2][0]
        axis *= np.sign(axis[2])
        tip = np.array([.69, .54, .48]) if teacher == "scientist" else np.array([.38, .83, .41])
        tip /= np.linalg.norm(tip)
        bisect = (axis+tip)/np.linalg.norm(axis+tip)
        grip = [.4464 if teacher == "danda_sir" else .3968, .813, .041]
        p[:] = (p-center) @ (2*np.outer(bisect, bisect)-np.eye(3)) + grip + tip*.214
    return color


def normals(points, faces, fallback):
    tris = points[faces]
    face = np.cross(tris[:, 1]-tris[:, 0], tris[:, 2]-tris[:, 0])
    result = np.zeros_like(points)
    for col in faces.T:
        np.add.at(result, col, face)
    length = np.linalg.norm(result, axis=1, keepdims=True)
    return np.divide(result, length, out=fallback.copy(), where=length > 1e-10)


def build(teacher):
    m = Model(BASE / (teacher+".glb"))
    mesh = m.g["meshes"][0]
    keys = mesh["extras"]["targetNames"]
    mesh["weights"] = [0.0]*len(keys)
    for prim in mesh["primitives"]:
        attrs = prim["attributes"]
        material = m.g["materials"][prim["material"]]
        name = material["name"]
        pbr = material["pbrMetallicRoughness"]
        if name in PALETTE or name == "Skin":
            pbr["baseColorFactor"] = PALETTE.get(name, SKIN[teacher])+[1.]
        if name in ("Skin", "Lips", "Cheek") or name.endswith("Hair"):
            pbr["roughnessFactor"] = .59 if name != "Lips" else .46
            material.pop("extensions", None)
        if name in ("Iris", "Pupil", "EyeWhite"):
            pbr["roughnessFactor"] = .29
            material.pop("extensions", None)
        poses = {key: m.read(t["POSITION"]) for key, t in zip(keys, prim["targets"])}
        extras = list(details(name, teacher))
        if extras:
            add_details(m, prim, poses, extras)
        p = m.read(attrs["POSITION"])
        fallback = m.read(attrs["NORMAL"])
        faces = m.read(prim["indices"]).reshape(-1, 3)
        colors = sculpt(name, teacher, p, poses, m.read(attrs["JOINTS_0"])[:, 0])
        normal = normals(p, faces, fallback)
        colors *= np.clip(.91+normal[:, 1:2]*.18, .66, 1)
        attrs["COLOR_0"] = m.write(colors.astype("<f4"))
        m.write(p, attrs["POSITION"], bounds=True)
        m.write(normal, attrs["NORMAL"])
        for key, target in zip(keys, prim["targets"]):
            d = poses[key]
            assert np.abs(d).max() < .2, (teacher, name, key, np.abs(d).max())
            dn = normals(p+d, faces, normal)-normal if np.any(d) else np.zeros_like(d)
            m.write(d, target["POSITION"], sparse=True, bounds=True)
            m.write(dn, target["NORMAL"], sparse=True)
    out = BASE / "enhanced" / (teacher+".glb")
    out.parent.mkdir(exist_ok=True)
    m.save(out)
    print(teacher, out.stat().st_size)


if __name__ == "__main__":
    for name in SKIN:
        build(name)
