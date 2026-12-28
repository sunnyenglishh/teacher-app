# गुड्डी हाथी (Guddi the Elephant) — 6th Character Visual Blueprint

**Source:** Claude design review (`https://claude.ai/chat/ee697254-c049-3a7c-8a81-20b87fed8982`, 29 December 2026)  
**Concept Image:** `C:\Users\Admin\.gemini\antigravity\brain\5ecac9c6-8436-48b2-915e-4e1b15e5352a\guddi_the_elephant_concept_1798485162246.jpg`

---

## 1. Identity & Retention Mechanic
- **Name:** गुड्डी हाथी / Guddi the Elephant
- **Catchphrase:** *"सूँड़ उठाओ, फिर से लगाओ!"* / *"Trunks up, try again!"*
- **Personality:** Curious little friend who learns *with* the child and cheers every try.
- **Voice:** Reuse **Ahana** (female) with offline **+2 semitones** pitch lift (duration unchanged so lip-sync matches; verify licence covers pitch-shifting & apply to shared lesson lines too).
- **Signature Mechanic ("Guddi's Garden"):** Each right answer fills her trunk with water; at round end she waters a potted plant that grows across sessions into a child-chosen flower. **Never wilts, zero lost streaks.**
- **Touch Reactions:**
  - **Nose:** Trunk wiggles, soft *"पूँ!"*, bubbles.
  - **Head:** Ears flap, giggle.
  - **Body:** Tummy jiggle, happy little spin.

---

## 2. Exact Proportions (Height = 100, 2.3 Heads Tall)

| Part | Size |
|---|---|
| Head | 44 tall × 48 wide |
| Body / Legs | 36 / 20 |
| Ears | 30 tall × 22 wide each (angled slightly back) |
| Eyes | 9 wide × 11 tall (centres 18 apart) |
| Arms / Feet | 24 long (mitten hands) / 16 wide |
| Trunk | ~16 long, 4–5 bones (baked anim), starts between eyes, sweeps opposite pointer hand, curls up at cheek level |
| Mouth | Pale muzzle (`#D5E3F3`) below trunk root, ~16 wide, up to 10 open (**100% unobstructed**) |

---

## 3. Exact Color Palette (Flat Materials, Zero Image Textures!)

| Element | Hex |
|---|---|
| Skin / Skin Shade | `#A9C4E2` / `#8AA8CC` |
| Inner Ears / Cheeks | `#F7B6C2` / `#F28FA0` |
| Pale Muzzle | `#D5E3F3` |
| Eyes / Highlight | `#2B2342` / `#FFFFFF` |
| Mouth / Tongue | `#7A2E45` / `#F06C7F` |
| Frock / Trim | `#FFA51F` / `#FFF1C7` |
| Leaf Hair Clip & Shoes | `#4CAF50` |

---

## 4. Sunny Jungle Garden Room (`Y-up`, facing `+Z`)
- **Board:** `#2F6B4F` with `#A8713A` wood frame at exact **`z = -1.52`** (`surface -1.475 < BoardView -1.465 < Sticks -1.40`).
- **Back:** Sky `#BDE8FF`, rounded hills `#8FD16A`, smiling sun top-left; **keep area behind her head plain**.
- **Sides:** Two banana plants (`#3E9B47`) beyond board edges.
- **Floor:** Grass `#7CC65A` + sandy round play spot `#F2D49B`.
- **Props:** Pond (`#59C3E8`) on one side, growing pot (`#C8643C`) on the other, two butterflies.

---

## 5. Technical & Cultural Guardrails
- **Target GLB:** `~8–10k` triangles, Meshopt compressed, **`< 1 MB`**, flat colors (no image textures), mouth shape keys on **head mesh only**.
- **Required 8 Clips:** `idle`, `talking`, `happy_jump`, `angry` (puzzled head tilt), `counting` (pop-up bubbles), `facepalm`, `celebrate`, `sneeze` (no spray toward camera).
- **STRICT Exclusions (never resemble Lord Ganesha):**
  - NO tusks (whole or broken), crown, tilak, third eye, halo
  - NO extra arms, modak/laddoo, mouse, lotus, axe, noose
  - NO garlands, dhoti, sacred thread, jewellery, cross-legged pose, raised blessing palm, or large pot belly.

---

## 6. Turnaround Image Prompt (for Blender Reference)
> Cute 3D low-poly baby girl elephant mascot for a kids’ learning app, soft rounded Pixar-like style, 2.3 heads tall, powder-blue skin (`#A9C4E2`), big pink-lined ears (`#F7B6C2`), short trunk curled to one side, wide smiling mouth fully visible, marigold-yellow frock (`#FFA51F`), green leaf hair clip (`#4CAF50`), green shoes (`#4CAF50`), two arms, standing A-pose, front, side and three-quarter views, plain white background, no text.
