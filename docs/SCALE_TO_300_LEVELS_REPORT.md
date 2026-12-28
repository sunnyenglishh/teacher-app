# 3D Teacher App — Scaling Blueprint: 28 → 300 Levels

**Date:** 29 December 2026  
**Source:** Claude review (`https://claude.ai/chat/ee697254-c049-3a7c-8a81-20b87fed8982`)  
**Goal:** Realistic roadmap for a tiny/solo team to scale from **28 levels today** to **~300 levels** without exploding audio cost, bundle size, or low-RAM phone performance.

---

## 1. Question Mix (NOT 1,800 Hand-Written Questions!)

Assuming **300 levels × 6 Qs/level avg = 1,800 question slots**:

| Source | Slots | Share | Details |
|---|---:|---:|---|
| **Static, first appearance** (275 existing + **445 new**) | **720** | **40%** | New 445 split: English **110**, Hindi **110**, Science **120**, Math **55**, Colors **50** *(start with Hard — all 56 already used!)* |
| **Procedural templates** | **540** | **30%** | Counting, `+`, `−`, later `×`, patterns, comparisons — **record whole Hindi/EN numbers `0–100`** (Hindi numbers are irregular!) |
| **Spaced review & mixed challenges** | **540** | **30%** | Intentional pedagogical repeats (review levels & chapter "mela" finales) |
| **Total** | **1,800** | **100%** | — |

---

## 2. Audio, Storage & Hosting Strategy

- **Clip math correction:** 8 base clips (`q` + `exp` × 2 voices × 2 langs) + 4–6 unique option clips = **12–14 clips/new question**.
  - 445 new static questions ≈ **3,560–6,230 clips ≈ 69–120 MB**.
  - Total library (legacy 82 MB + 445 new + Guddi +2-semitone copies + `0–100` number clips) ≈ **~240–320 MB**.
- **Move audio off `/public/audio` → Cloudflare R2** (custom domain, **10 GB free storage + free egress**, check request limits).
  - Download **1 chapter at a time** (chosen teacher + lang only), prefetch next chapter, cap local cache, configure CORS.
- **Important billing note:** **Vercel Hobby plan is non-commercial only** — commercial launch requires Vercel Pro regardless of where audio lives.

---

## 3. Level Map UX for 300 Levels (₹10K Android Safe)

- **Structure:** **10 Worlds × 3 Chapters × 10 Levels**.
  - Show **World cards** → **3 chapter tabs** → render **ONLY 10 nodes** in DOM at a time (never 300 SVG nodes!).
- **3D rule:** Reuse **one** Three.js scene; swap themes and dispose old assets.

---

## 4. Curriculum & Teacher Arc (Ages 3–10)

Let parents pick a **starting world** (don't force an 8-year-old to start at Level 1!).

| Worlds | Ages | Focus | Guest Hosts |
|---|---|---|---|
| **1–3** | 3–4 | Colors, letters, counting to 20 | **Guddi**, **Meethi Madam** |
| **4–6** | 5–6 | Words, `+` and `−`, nature | **Gappu Robot**, **Jadu Sir** |
| **7–10** | 7–10 | Sentences, `×`, science, logic | **Scientist Uncle**, **Aryabhata Ji** |

- Child's chosen teacher stays in charge; guest hosts make short appearances.
- Every chapter: **Level 5 = play break**, **Level 10 = no-fail "mela" review**.

---

## 5. Phased Stage-Gate Plan (Don't Build 300 on Day 1!)

*(Gates below are starting product targets to validate before funding the next stage.)*

| Stage | Cumulative New Static Qs | Fund Next Stage ONLY When |
|---|---:|---|
| **28 levels (now)** | 0 | 50+ kids tried it; **70% finish Level 5**; **D1 return ≥ 30%** |
| **60 levels** | 0 (or a few Hard) | **D7 return ≥ 15%**; **25% reach Level 28** |
| **120 levels** | ~15–50 | D7 holds; review accuracy **≥ 70%**; audio failures **< 1%** |
| **300 levels** | ~445 | **15% reach Level 60**; parents show willingness to pay |

- Release Stage 300 **one world at a time**.
- Judge each age band separately and watch real kids play (numbers hide UI confusion).
- Before adding analytics, verify **India DPDP rules** on children's data & parental consent.
