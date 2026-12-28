# 3D Teacher App — New Character Brief (For Claude Discussion)

**Date:** 29 December 2026  
**App:** `teacher-app-lilac.vercel.app` (Bilingual **HI / EN** 3D quiz game for kids ages **3–10**)  
**Goal:** Recommend the **best 6th 3D character** to add maximum child delight, variety, retention, and cultural warmth — while fitting cleanly into our existing voice & GLB pipeline.

---

## 1. Our Current 5 Characters (Full Roster Today)

| # | ID | Name (HI / EN) | Archetype & Personality | Room / Setting | Voice (Maya 2) | Gender / Energy | GLB Size |
|---|---|---|---|---|---|---|---|
| 1 | `scientist` | **वैज्ञानिक अंकल** / Scientist Uncle | Goofy, expressive mad-scientist uncle (`warmth: 0.92`, `energy: 0.94`, `humor: 0.96`, `strictness: 0.18`). Spiky white hair, glasses, blue tie, lab coat. Nose tap triggers sneeze/rocket joke; 22-line wrong-answer comedy deck (hair stands up, flask boom!). | Science Lab (`lab.glb` + atom + bubbling green/purple flasks + blackboard) | **Satvik** (male, shared) | Male, Older, High-energy | 0.76 MB |
| 2 | `aryabhata` | **आर्यभट्ट जी** / Aryabhata Ji | Calm, wise ancient Indian scholar (`warmth: 0.98`, `energy: 0.60`, `humor: 0.68`, `strictness: 0.25`). Saffron robe, topknot, beard, tilak. Gentle encouragement, zero harshness. | Forest Gurukul (trees, wooden-framed learning board) | **Satvik** (male, shared) | Male, Elder, Calm/Wise | 0.70 MB |
| 3 | `danda_sir` | **जादू सर** / Jadu Sir | Funny mock-strict teacher with magic wand (`warmth: 0.62`, `energy: 0.82`, `humor: 0.90`, `strictness: 0.88`). Round golden glasses, mustache, wooden wand. Plays playful "strict but proud" discipline comedy. | Classic School Classroom (warm yellow wall, blackboard) | **Satvik** (male, shared) | Male, Middle-aged, Playful-strict | 0.72 MB |
| 4 | `meethi_madam` | **मीठी मैडम** / Sweet Madam | Loving, patient kindergarten teacher (`warmth: 1.0`, `energy: 0.84`, `humor: 0.85`, `strictness: 0.08`). Pink saree, jasmine hair gajra, bindi. Never angry/shakes on wrong answers — gentle alive reaction instead! | Kindergarten Classroom (soft pink wall, blackboard) | **Ahana** (female, unique!) | Female, Warm/Caring | 0.84 MB |
| 5 | `gappu_robot` | **गप्पू रोबोट** / Gappu Robot | Friendly chatty kid-peer robot (`warmth: 0.98`, `energy: 0.95`, `humor: 0.95`, `strictness: 0.05`). White/blue body, yellow antenna & heart chest badge. "Beep-beep! Teach me!" friend dynamic. | Robot Workshop (blue wall, blackboard) | **Satvik** (male, shared) | Non-human/Peer, Energetic | 0.73 MB |

---

## 2. Clear Gaps in the Current Roster

1. **Gender Balance (3 Male + 1 Robot-male-voice vs only 1 Female):**  
   4 out of 5 characters currently share **`Satvik`** (male voice). Only **Meethi Madam** uses **`Ahana`** (female voice). Adding a second distinct female character OR a high-contrast playful animal/creature friend could balance appeal for **both boys & girls**.
2. **Age / Peer Archetype:**  
   We have 4 **adult/elder teachers** + 1 robot. We have **no cute animal buddy** (e.g., cheeky monkey, wise owl, baby elephant, parrot/tota) and **no relatable Indian storybook/fantasy friend** (e.g., young explorer kid, astronaut didi, jungle fairy/pari, talking dinosaur).
3. **Subject Affinity & Emotional Hooks:**  
   - Math/Science already feel covered (`Scientist Uncle`, `Aryabhata Ji`, `Gappu Robot`).
   - **Hindi / Stories / Nature / Colors / Music** have room for a bright, musical, or magical character!
4. **Voice Generation Cost:**  
   - **Zero new voice bank cost** if reusing `Ahana` (female) or `Satvik` (male) — *only* `pick_*`, `intro`, `happy/wrong`, `touch_*`, `farewell` (~15 clips) needed!
   - **Full new Maya 2 voice bank** (1,104+ Q/Exp + 1,000+ options) if introducing a brand-new 3rd voice speaker (big Kaggle/Colab effort!).
   - *Important constraint:* In our app, **voice consistency matters** — if a new character shares `Ahana` or `Satvik`, kids may notice it sounds like Meethi Madam or Scientist Uncle unless pitch/persona is distinct OR it uses a fresh voice!

---

## 3. Technical Requirements for Any New Character (Must Fit Pipeline)

- **GLB size:** `< 1 MB` (Meshopt compressed, low-poly Pixar style for ₹10K Android phones).
- **Required 8 baked animation clips:** `idle`, `talking`, `happy_jump`, `angry`, `counting`, `facepalm`, `celebrate`, `sneeze`.
- **Required Rhubarb shape keys:** `A, B, C, D, E, F, G, H, X`, `blink`, `look_left`, `look_right`, `look_up`, `angry`, `happy`, `surprised`.
- **Board alignment:** Room mounts green board at `z = -1.52` (surface `-1.475 < BoardView -1.465 < Sticks -1.40`) — enforced by `tools/audit_3d_boards.mjs`.
- **Start screen grid:** Currently 5 teachers (`3 + 2` on mobile, `5` on desktop). Adding a **6th character** actually makes the mobile Start Screen a **PERFECT symmetrical `3 × 2` grid!**

---

## 4. Questions to Discuss With Claude

1. **Top 3 Concepts:** Between these directions (or a better one you invent!), which **#1 single 6th character** will make Indian kids ages **3–8** shout *"Mujhe usse padhna hai!"* and come back tomorrow?
   - **A) Cute Animal Buddy** (e.g., **छोटू हाथी / Baby Elephant**, **मीटू तोता / Talking Parrot**, **चीकू बंदर / Cheeky Monkey**, or **उल्लू दादा / Wise Owl**)
   - **B) Astronaut / Space Didi** (**तारा दीदी / Space Didi** — cool female STEM hero, balances gender + excites 5–10 yr olds!)
   - **C) Young Kid Peer / Magic Genie / Cartoon Dinosaur** (e.g., **दीनो दोस्त / Friendly Dino**, **जादुई परी / Magic Fairy**)
   - **D) Funny Grandma / Dadi Storyteller** (**कहानी दादी / Story Dadi** — warm Indian emotional hook for Hindi/bedtime play!)
2. **Voice Strategy:** Should the 6th character:
   - Reuse **Ahana** (fast launch, female balance — works best for Space Didi / Pari / Dadi? Maybe subtle pitch shift?)
   - Or wait and generate a **3rd dedicated voice** (e.g., cute child/cartoon voice)?
3. **Retention Angle:** What **signature mechanic or room feature** should ONLY this 6th character have (so unlocking/trying them feels special on the new Level Map)?
4. **Risk Check:** Any **cultural sensitivity, toddler-scare, or 3D rigging risk** (e.g., trunks/wings/tails/skirts clipping with the counting pointer arm IK)?
5. **Final Pick Sheet:** Give us a compact spec for the winner: Name (HI/EN), Catchphrase (HI/EN), Visual Silhouette & Colors, Room Theme, Nose/Head/Body Touch Reactions, and 1-line Personality Hook.
