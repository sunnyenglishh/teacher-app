# Offline Blender Enhancement Pipeline (v2 Teacher GLBs)

The original character assets in `public/models/` are strictly **read-only** and untouched.
All per-teacher realism, fabric weave, skin micro-roughness, glossy cornea catchlights, rim lighting, and personality posture/expression upgrades are already running live in the browser via:

- `src/character/core/materialEnhancer.ts` (`TEACHER_LOOKS` + procedural `128×128` weave/skin roughness maps)
- `src/character/config/profiles.ts` (per-teacher energy, breath rate, blink cadence, gesture amplitude)
- `src/character/skills/PersonalitySkill.ts` (distinct posture & smile signatures)
- `src/components/LabScene3D.tsx` (per-teacher 3-point lighting rig)

Because this cloud sandbox does not include `blender`, you can run the included Blender script locally anytime you want optional sculpted/re-exported binary `*_v2.glb` files.

## Requirements
- **Blender 4.0+** (compatible with 4.x and 5.x Principled BSDF sockets)

## Generate Enhanced v2 GLBs Locally
From the repository root:

```bash
blender --background --python tools/blender/enhance_teachers.py
```

Or run a single teacher:

```bash
blender --background --python tools/blender/enhance_teachers.py -- --only danda_sir
```

This creates (without touching the originals):
- `public/models/enhanced/scientist_v2.glb`
- `public/models/enhanced/aryabhata_v2.glb`
- `public/models/enhanced/danda_sir_v2.glb`

All 7 armature bones, 16 facial morph targets/shape keys, and 8 animation clips are preserved (`export_apply=False`, `export_morph=True`).

## Enable the Exported v2 Models in the App
In `src/character/config/profiles.ts`, update `enhancedModelUrl` for each teacher:

```ts
enhancedModelUrl: "/models/enhanced/scientist_v2.glb",
enhancedModelUrl: "/models/enhanced/aryabhata_v2.glb",
enhancedModelUrl: "/models/enhanced/danda_sir_v2.glb",
```

If you leave `enhancedModelUrl: undefined`, the app automatically loads the original GLBs with full live WebGPU/TSL per-teacher enhancements.
