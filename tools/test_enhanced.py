"""Cross-check emitted GLBs, including sparse data invisible to a max-only check."""
import unittest

import numpy as np

from build_enhanced import BASE, Model, SKIN


class EnhancedTest(unittest.TestCase):
    def test_exports(self):
        for teacher in SKIN:
            with self.subTest(teacher=teacher):
                src = Model(BASE / f"{teacher}.glb")
                path = BASE / "enhanced" / f"{teacher}.glb"
                dst = Model(path)
                self.assertLess(path.stat().st_size, 5_000_000)
                for field in ("animations", "skins", "nodes"):
                    self.assertEqual(src.g[field], dst.g[field])
                for clip in src.g["animations"]:
                    for sampler in clip["samplers"]:
                        for key in ("input", "output"):
                            i = sampler[key]
                            np.testing.assert_array_equal(src.read(i), dst.read(i))
                mesh = dst.g["meshes"][0]
                keys = mesh["extras"]["targetNames"]
                self.assertEqual(keys, src.g["meshes"][0]["extras"]["targetNames"])
                self.assertEqual(mesh["weights"], [0]*len(keys))
                for prim in mesh["primitives"]:
                    mat = dst.g["materials"][prim["material"]]["name"]
                    a = {k: dst.read(v) for k, v in prim["attributes"].items()}
                    p = a["POSITION"]
                    self.assertTrue(all(len(v) == len(p) and np.isfinite(v).all() for v in a.values()))
                    self.assertLess(dst.read(prim["indices"]).max(), len(p))
                    np.testing.assert_allclose(a["WEIGHTS_0"].sum(axis=1), 1, atol=1e-5)
                    self.assertLess(a["JOINTS_0"].max(), len(dst.g["skins"][0]["joints"]))
                    deltas = {}
                    for k, t in zip(keys, prim["targets"], strict=True):
                        d = dst.read(t["POSITION"])
                        self.assertEqual(d.shape, p.shape)
                        self.assertEqual(dst.read(t["NORMAL"]).shape, p.shape)
                        self.assertLess(np.abs(d).max(), .2, (mat, k))
                        deltas[k] = d
                    if mat in ("Lips", "Cheek"):
                        self.assertGreater(deltas["happy"][:, 1].max(), .01)
                    for key in "ABCDEFGHX":
                        pose = p + deltas[key] + deltas["happy"] + deltas["blink"]
                        self.assertGreater(pose[:, 1].min(), -.01)
                        self.assertLess(pose[:, 1].max(), 2.45)


if __name__ == "__main__":
    unittest.main()
