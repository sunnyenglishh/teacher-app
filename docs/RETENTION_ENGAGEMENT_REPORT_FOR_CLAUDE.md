# 3D Teacher App — Ethical Kid Retention & Engagement Strategy Report (For Claude Discussion)

**Date:** 29 December 2026  
**App:** `teacher-app-lilac.vercel.app` (Kids ages **3–10**, Bilingual **HI / EN**, 5 × 3D Teachers, Zero Ads, COPPA/DPDP/Play Families safe)  
**Purpose:** Discuss with Claude which **kid-safe, pedagogy-first retention loops** give the highest repeat-play lift with the smallest engineering effort — WITHOUT dark patterns, guilt-tripping, loot boxes, or manipulative streaks.

---

## 1. Real Baseline: What Already Exists in Code (Verified)

| Capability | Where It Lives | Current Reality |
|---|---|---|
| 5 × 3D Teachers with unique voices & rooms | `src/components/LabScene3D.tsx`, `src/components/StartScreen.tsx` | Scientist Uncle, Aryabhata Ji, Jadu Sir, Sweet Madam, Gappu Robot (all pure Maya 2 HI+EN voices) |
| Tactile comedy & alive reactions | `src/store/gameStore.ts`, `data/touch_reactions.json` | Nose/head/body touch reactions (confetti, hearts, steam, dizzy, hop) + 22-line wrong-answer comedy deck |
| 3D counting sticks & visual scaffolding | `LabScene3D.tsx` (`CountingBoard3D`), `countingBoardLayout.ts` | Live yellow/blue chalk sticks + `+` + `=answer` badge synced to voice |
| Super Streak & Prank Reward | `gameStore.ts:1384-1385, 1766-1795` | 3-in-a-row unlocks `balloon` pop / `joker_hat` prank for 4.5s + confetti |
| No-repeat question deck | `src/lib/questionDeck.ts` | CSPRNG shuffle-bag persisted in `localStorage` per `category + difficulty` |
| Mid-game resume | `src/app/page.tsx`, `gameStore.ts` (`resumeSavedRound`) | Reload shows `"आगे खेलें / Continue"` button |
| Anonymous progress sync | `src/lib/backendClient.ts` | Random `kid_<hex>` (zero PII) sends `category`, `correct`, `streak`, `sticker` — **but no UI reads or displays stickers!** |
| Local-only child name | `backendClient.ts:19-32` | Stored only on device; personalized praise clips exist (`name_*`, currently 16 clips) |

### Biggest Verified Retention Killer Found in Code Today
- **`pickRoundQuestions()` (`src/store/gameStore.ts:646-716`) returns the ENTIRE deduped pool (`20` to `100+` questions!) instead of a bite-sized round (`5–7` questions).**
  - Pool sizes: `220` Easy+Med (`math: 50, english: 50, hindi: 50, science: 50, colors: 20`) + `56` Hard.
  - Result: **A 3–5 yr old practically NEVER reaches the end-of-round celebration, farewell clip (`outro_high`/`meethi_farewell_1`/`danda_farewell_1`), or sense of completion.**

---

## 2. Core Design Rules (Non-Negotiable for Kids Ages 3–10)

1. **Two Users, One Phone:** The **child** pulls for delight, curiosity, and warmth; the **parent** decides whether to hand over the phone again tomorrow (trust, calm tone, visible learning).
2. **Intrinsic > Extrinsic (Self-Determination Theory):** Focus on **Competence** ("I counted 5+2 myself!"), **Autonomy** ("I picked Gappu & Colors!"), and **Relatedness** ("Sweet Madam remembers my classroom!").
3. **Ethical Boundaries (Play Store Families / COPPA / DPDP):**
   - **NO** loss-aversion streaks that punish missing a day (use *forgiving stamp gardens / cumulative stars*, never "You lost your 5-day streak!").
   - **NO** random loot boxes, gacha, timers that stress toddlers, or pop-up ads.
   - **NO** guilt-tripping push notifications to children.
   - **Natural stopping points:** Celebrate after 5–7 questions and gently suggest "Aaj ka lesson complete! Kal phir milte hain!"

---

## 3. High-Impact Retention Loops (Ranked by Effort vs Impact)

### Tier 1 — Immediate Wins (1–3 days, zero new 3D models needed)

1. **Bite-Sized Rounds (`5` Qs Easy / `7` Qs Med–Hard) + Grand Finale Celebration**
   - **Fix:** Slice `pickRoundQuestions()` to `5` (Easy) or `7` (Med/Hard) while keeping the full CSPRNG shuffle-bag persisted so every new round serves fresh questions.
   - **Why (Pedagogy):** Zeigarnik + Completion Effect. Young children retain more and ask for "one more!" when a session has a clear **beginning → climax → applause → sticker**.
   - **CTA at end:** 1-tap **"1 Aur Round!"** + 1-tap **"Sticker Book Dekho"** + gentle **"Aaj ke liye shaabash — kal milenge!"**.

2. **My Sticker Book / Classroom Trophy Wall (Turns Invisible Backend Data Visible!)**
   - **Today:** `streak_3` stickers are silently POSTed and thrown away visually.
   - **Build:** A simple localStorage-backed **Sticker Album** (`1 icon` on StartScreen header) with **deterministic, earned stickers** across 3 shelves:
     - **Subject Badges:** Math Whiz, ABC Explorer, Hindi Champion, Little Scientist, Color Artist.
     - **Teacher Stars:** "Completed a round with Aryabhata Ji / Sweet Madam / Gappu Robot / Jadu Sir / Scientist Uncle" (nudges kids to try ALL 5 teachers!).
     - **Fun Moments:** "3-in-a-row Superstar!", "Tickled Scientist Uncle's Nose!".
   - **Pedagogy:** Concrete visual memory of mastery (ages 3–7 think in pictures, not percentages).

3. **Gentle "Daily Stamp Card" (Forgiving — Never Breaks!)**
   - **Mechanic:** 7 glowing stars for the week (e.g., `"Aaj ka Mini Mission: 1 chhota round khelo!"`). Missing a day **never resets** progress — next visit simply fills the next star.
   - **Reward at 5 stamps:** Unlocks a **fun classroom prop** (already low-effort: party bunting, rainbow board frame, golden chalk, balloons floating in the room — zero new GLB rigging required!).

4. **Expanded Teacher Prank & Prop Rewards (Reuse Existing System!)**
   - **Today:** Only `balloon` and `joker_hat` exist for 3-in-a-row streaks (`gameStore.ts:1766`).
   - **Upgrade:** Keep earned pranks/decorations toggleable as a **reward toybox** on the StartScreen or inside the classroom (e.g. Sunglasses on Scientist Uncle, Confetti Cannon, Rainbows, Crown for Meethi Madam, Disco Lights for Gappu Robot).
   - **Why:** Unlocks curiosity ("What happens if I finish 3 Math rounds with Jadu Sir?").

---

### Tier 2 — Emotional Bond & Learning Depth (1–2 weeks)

5. **Spaced-Repetition "Friendly Review" (Smart Deck, Zero Shame)**
   - **Mechanic:** When a child misses a question (e.g., `5 + 2 = ?` or `"Baby of Cow"`), tag its `id` locally in a tiny `needsReview` queue.
   - **Pedagogy (Retrieval Practice + Zone of Proximal Development):** Bring that exact concept back **2 rounds later** (or tomorrow!) — when the child gets it right on the first try, trigger a special warm celebration (*"Yaad hai! Pichhli baar mushkil tha, aaj ek baar me sahi!"*).
   - **Bonus:** Zero negative UI ("wrong history" hidden from child).

6. **Teacher Personality Memory (Voice + Micro-Rituals)**
   - **Example:** On revisit, the teacher uses **time-of-day warmth** (local audio later) + celebrates trying a **new subject** or returning to a **favorite teacher**.
   - **Example:** Make **Gappu Robot**'s "teach me!" framing deeper — kids **love teaching a silly robot** (Protégé Effect: children learn faster and stay engaged longer when *they* feel like the smart helper!).

7. **1-Glance Parent Delight Card (Inside Existing "For Parents" Screen)**
   - **Why:** Parents drive **70%+ of repeat opens** for ages 3–6!
   - **Show strictly local, non-PII summary:**
     - *"Iss hafte: 18 sawaal • 4 din khele • Math: 80%!"*
     - *"Sabse zyada practice: रंग (Colors) | Try next: विज्ञान (Science)"*
     - **Offline Bridge ("Real-World Mini Activity"):** 1 fun 30-second suggestion per day (*"Aaj dining table par 5 chammach + 2 katori ginwayein!"*).
   - **Optional Parent-Only Reminder:** Local browser/app reminder controlled ONLY by parent switch ("Shaam 6 baje study time?"). Never nag the child!

---

### Tier 3 — Differentiated Magic (Later / V2)

8. **Story-Arc Mini Quests ("5-Day Village/Lab Adventure"):**
   - e.g., **Aryabhata's Stars:** each completed Math round lights 1 constellation star in the Gurukul sky.
   - **Meethi Madam's Garden:** each Colors/Hindi round waters a seed → sprout → flower → butterfly!
   - **Gappu Robot's Battery/Upgrade Lab:** each Science round unlocks a fun badge/sound.
   *(Light 3D/CSS visual progression — huge emotional pull for ages 3–8!)*
9. **Parent-Shareable Milestone Postcard:** Clean image (`"Aarav earned Math Explorer Star! ⭐"`) with zero tracking/ad links — natural WhatsApp word-of-mouth growth among Indian parents!
10. **Adaptive Difficulty Micro-Steps:** Quietly shift Easy→Med mix when a child scores 4/5 twice in a row (never jumps abruptly into frustration!).

---

## 4. What We Should Measure (Privacy-Safe, Zero PII)

Using the existing anonymous `kid_<hex>` model (aggregate counters only):

| Metric | Why It Matters | Target (Early MVP) |
|---|---|---|
| **Round Completion Rate** | Proves bite-sized rounds (5–7 Qs) actually finish | **≥ 75%** of started rounds |
| **D1 / D7 Return Rate** | Core repeat-play signal | **D1 ≥ 35%**, **D7 ≥ 15%** |
| **Teachers Tried per Kid** | Shows whether Sticker/Teacher Stars drive variety | **≥ 2.5 teachers** in week 1 |
| **Second-Round Replay Rate** | Measures "1 more round!" pull | **≥ 40%** after celebration |
| **Retry-to-Mastery Rate** | Proves spaced-repetition review works pedagogically | **≥ 65%** right on revisit |
| **Avg Session Length** | Healthy kid play — engaging, NOT bingeing | **5–10 minutes** |

---

## 5. Key Questions to Discuss With Claude

Please review the report above and push back critically:

1. **Round length:** For **3–5 yrs (Easy)**, is **5 questions** (~2–3 min) better than **7**, and should we let kids tap `"Aur 3 Sawaal"` at the finish screen?
2. **Sticker Book vs In-Room Visual Growth:** On a small `390×844` phone screen, which drives stronger repeat opens for ages 3–7 — a separate **Sticker Album** modal, OR **visible growing items inside each teacher's 3D room** (flowers, stars, balloons)? Or minimal both?
3. **Prank Toybox:** Does making `balloon` / `joker_hat` persistent unlockables dilute the surprise of 3-in-a-row streaks, or enhance motivation?
4. **Spaced Repetition UX:** Should `"Friendly Review"` silently mix missed items into the next round (2 Qs later), or give a tiny glowing `"Try Again Star"` cue without making the child feel bad?
5. **Parent Loop:** What single screen or WhatsApp-shareable card would make an **Indian parent** genuinely proud to reopen the app tomorrow (without making it feel like homework or exam pressure)?
6. **Audio cost:** Which Tier-1 items need **ZERO new Maya 2 audio clips** (ship immediately this week) vs which 5–10 voice lines are worth generating in the next batch?
7. **Cutlist:** Which ideas above feel over-engineered or risky for **v1 Play Store launch** and should be delayed until after real D1/D7 metrics come in?
