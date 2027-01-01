#!/usr/bin/env python3
"""
Google Colab T4 Runner — Batch #3: 104 Slate Clips + 2 Cup EN Carrier Fixes
============================================================================
Generates 106 primary clips (+ 2 full carrier backups) in ONE Maya 2 Native session:
  - Set A (104 clips): slate/{sheru,meethi,satvik,guddi}/{hi,en}/slate_*.mp3
      * sheru  -> Ritvik (26 clips: 13 HI + 13 EN)
      * meethi -> Ahana  (26 clips: 13 HI + 13 EN)
      * satvik -> Satvik (26 clips: 13 HI + 13 EN)
      * guddi  -> Ahana  (26 clips: 13 HI + 13 EN, straight Ahana matching registry.json)
  - Set B   (2 clips): fixes/en_opt_{m_,}f3f58ee455.mp3 ("Cup" via explicit-pause carrier)
      * en_opt_m_f3f58ee455 (Satvik): "Look at the table... a bright red... cup."
      * en_opt_f3f58ee455   (Ahana):  "Look at the table... a bright red... cup."
      * Full carrier backups always saved under fixes/carrier_raw/*_carrier.mp3

Critical fix vs Batch #2:
  isolate_final_word() finds the rightmost >= 120ms CONTINUOUS silence gap
  (< -34 dBFS) BEFORE the final word's speech burst (0.22s..0.78s long) so it
  NEVER cuts inside a word's stop closure (e.g. /p/ in "cup").

Mastering:
  loudnorm=I=-14:TP=-1.5:LRA=11,
  aresample=96000,alimiter=limit=0.891:level=disabled,aresample=24000,
  afade=t=in:st=0:d=0.008,
  areverse,afade=t=in:st=0:d=0.030,areverse,
  apad=pad_dur=0.080
  -> mono 24 kHz, 64 kbps MP3

Output ZIP: /content/2027-01-01_slate_and_cup.zip
Note: Auto-download lives in Cell 5 of slate_and_cup_colab.ipynb (IPython kernel),
      NOT inside this subprocess script!

Local dry-check (no GPU / pip required):
  python tools/run_slate_and_cup_colab.py --dry-check
"""

from __future__ import annotations

import os

# Must be set before any transformers / maya3 imports.
os.environ["TRANSFORMERS_NO_TORCHVISION"] = "1"

import argparse
import hashlib
import inspect
import json
import random
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

BATCH_ID = "2027-01-01_slate_and_cup_colab"
ZIP_NAME = "2027-01-01_slate_and_cup.zip"
MODEL_REPO = "maya-research/maya2-native"
MODEL_REVISION = os.environ.get("MAYA2_REVISION", "main")
MAYA3_GIT_SPEC = "maya3[server] @ git+https://github.com/MayaResearch/maya2-native"

SR = 24000
MP3_BITRATE = "64k"
FADE_IN_SEC = 0.008
FADE_OUT_SEC = 0.030
TAIL_PAD_SEC = 0.080
PEAK_LIMIT_LINEAR = 0.891  # -1.0 dBTP cap
TAIL_CLIP_DB_THRESHOLD = -35.0
CARRIER_MIN_GAP_MS = 120   # >= 120 ms continuous silence gap required before final word
CARRIER_SILENCE_DB = -34.0
SEEDS_DIRECT = [101, 202, 303, 404, 505, 606]
SEEDS_CARRIER = [101, 202, 303, 404, 505, 606, 707, 808, 909, 1010, 1111, 1212]

# Anti-click + -14 LUFS + -1 dBTP peak cap mastering chain:
FFMPEG_MASTER_FILTER = (
    "loudnorm=I=-14:TP=-1.5:LRA=11,"
    f"aresample=96000,alimiter=limit={PEAK_LIMIT_LINEAR:.3f}:level=disabled,aresample=24000,"
    f"afade=t=in:st=0:d={FADE_IN_SEC:.3f},"
    f"areverse,afade=t=in:st=0:d={FADE_OUT_SEC:.3f},areverse,"
    f"apad=pad_dur={TAIL_PAD_SEC:.3f}"
)

TEACHER_VOICE_LOCK = {
    "sheru": "Ritvik",
    "meethi": "Ahana",
    "satvik": "Satvik",
    "guddi": "Ahana",
    "scientist": "Satvik",
    "meethi_madam": "Ahana",
}

VALID_MODES = {"direct", "carrierPhrase"}

FORBIDDEN_SUBSTRINGS = [
    "mafia",
    "gangster",
    "gun",
    "kill",
    "murder",
    "shoot",
    "knife",
    "weapon",
    "lonely without you",
    "buy you",
    "माफिया",
    "गुंडा",
    "बंदूक",
    "मार दूंगा",
    "खून",
    "हथियार",
    "अकेला था",
    "खरीद लूंगा",
]

EMBEDDED_SPEC_PATH = Path("tools/batches/2027-01-01_slate_and_cup_colab.json")
EMBEDDED_CLIPS_JSON = r"""[
  {
    "id": "slate_sheru_passed_clean_hi",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "kind": "passed_clean",
    "outFile": "slate/sheru/hi/slate_sheru_passed_clean_hi.mp3",
    "synthesisMode": "direct",
    "text": "वाह! एकदम साफ़ लिखा!"
  },
  {
    "id": "slate_sheru_passed_approx_hi",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "kind": "passed_approx",
    "outFile": "slate/sheru/hi/slate_sheru_passed_approx_hi.mp3",
    "synthesisMode": "direct",
    "text": "शाबाश! अक्षर पहचान में आ रहा है।"
  },
  {
    "id": "slate_sheru_passed_freehand_hi",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "kind": "passed_freehand",
    "outFile": "slate/sheru/hi/slate_sheru_passed_freehand_hi.mp3",
    "synthesisMode": "direct",
    "text": "कमाल! याद से लिख दिया!"
  },
  {
    "id": "slate_sheru_missing_shirorekha_hi",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "kind": "missing_shirorekha",
    "outFile": "slate/sheru/hi/slate_sheru_missing_shirorekha_hi.mp3",
    "synthesisMode": "direct",
    "text": "बस ऊपर वाली लकीर लगा दो।"
  },
  {
    "id": "slate_sheru_missing_one_stroke_hi",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "kind": "missing_one_stroke",
    "outFile": "slate/sheru/hi/slate_sheru_missing_one_stroke_hi.mp3",
    "synthesisMode": "direct",
    "text": "बहुत पास! एक लकीर बाकी है।"
  },
  {
    "id": "slate_sheru_too_small_hi",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "kind": "too_small",
    "outFile": "slate/sheru/hi/slate_sheru_too_small_hi.mp3",
    "synthesisMode": "direct",
    "text": "अच्छा है! अब इसे बड़ा बनाओ।"
  },
  {
    "id": "slate_sheru_too_messy_scribble_hi",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "kind": "too_messy_scribble",
    "outFile": "slate/sheru/hi/slate_sheru_too_messy_scribble_hi.mp3",
    "synthesisMode": "direct",
    "text": "चलो, धीरे-धीरे फिर से बनाते हैं।"
  },
  {
    "id": "slate_sheru_improved_vs_last_hi",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "kind": "improved_vs_last",
    "outFile": "slate/sheru/hi/slate_sheru_improved_vs_last_hi.mp3",
    "synthesisMode": "direct",
    "text": "पहले से बेहतर! एक बार और।"
  },
  {
    "id": "slate_sheru_lifted_early_hi",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "kind": "lifted_early",
    "outFile": "slate/sheru/hi/slate_sheru_lifted_early_hi.mp3",
    "synthesisMode": "direct",
    "text": "थोड़ा और बाकी है, पूरा करो।"
  },
  {
    "id": "slate_sheru_not_yet_hi",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "kind": "not_yet",
    "outFile": "slate/sheru/hi/slate_sheru_not_yet_hi.mp3",
    "synthesisMode": "direct",
    "text": "अच्छी कोशिश! एक बार फिर देखते हैं।"
  },
  {
    "id": "slate_sheru_school_order_hi",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "kind": "school_order",
    "outFile": "slate/sheru/hi/slate_sheru_school_order_hi.mp3",
    "synthesisMode": "direct",
    "text": "और सही क्रम में भी! बहुत बढ़िया।"
  },
  {
    "id": "slate_sheru_stage_faint_hi",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "kind": "stage_faint",
    "outFile": "slate/sheru/hi/slate_sheru_stage_faint_hi.mp3",
    "synthesisMode": "direct",
    "text": "अब हल्की लकीर पर लिखो।"
  },
  {
    "id": "slate_sheru_stage_memory_hi",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "kind": "stage_memory",
    "outFile": "slate/sheru/hi/slate_sheru_stage_memory_hi.mp3",
    "synthesisMode": "direct",
    "text": "अब याद से लिखकर दिखाओ।"
  },
  {
    "id": "slate_sheru_passed_clean_en",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "kind": "passed_clean",
    "outFile": "slate/sheru/en/slate_sheru_passed_clean_en.mp3",
    "synthesisMode": "direct",
    "text": "Wow! That's beautifully neat!"
  },
  {
    "id": "slate_sheru_passed_approx_en",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "kind": "passed_approx",
    "outFile": "slate/sheru/en/slate_sheru_passed_approx_en.mp3",
    "synthesisMode": "direct",
    "text": "Well done! I can read it."
  },
  {
    "id": "slate_sheru_passed_freehand_en",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "kind": "passed_freehand",
    "outFile": "slate/sheru/en/slate_sheru_passed_freehand_en.mp3",
    "synthesisMode": "direct",
    "text": "Amazing! You wrote it from memory!"
  },
  {
    "id": "slate_sheru_missing_shirorekha_en",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "kind": "missing_shirorekha",
    "outFile": "slate/sheru/en/slate_sheru_missing_shirorekha_en.mp3",
    "synthesisMode": "direct",
    "text": "Just add the line on top."
  },
  {
    "id": "slate_sheru_missing_one_stroke_en",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "kind": "missing_one_stroke",
    "outFile": "slate/sheru/en/slate_sheru_missing_one_stroke_en.mp3",
    "synthesisMode": "direct",
    "text": "So close! One line is left."
  },
  {
    "id": "slate_sheru_too_small_en",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "kind": "too_small",
    "outFile": "slate/sheru/en/slate_sheru_too_small_en.mp3",
    "synthesisMode": "direct",
    "text": "Nice! Now make it big."
  },
  {
    "id": "slate_sheru_too_messy_scribble_en",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "kind": "too_messy_scribble",
    "outFile": "slate/sheru/en/slate_sheru_too_messy_scribble_en.mp3",
    "synthesisMode": "direct",
    "text": "Let's try again, nice and slow."
  },
  {
    "id": "slate_sheru_improved_vs_last_en",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "kind": "improved_vs_last",
    "outFile": "slate/sheru/en/slate_sheru_improved_vs_last_en.mp3",
    "synthesisMode": "direct",
    "text": "Better than before! Once more."
  },
  {
    "id": "slate_sheru_lifted_early_en",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "kind": "lifted_early",
    "outFile": "slate/sheru/en/slate_sheru_lifted_early_en.mp3",
    "synthesisMode": "direct",
    "text": "A little more to go. Finish it."
  },
  {
    "id": "slate_sheru_not_yet_en",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "kind": "not_yet",
    "outFile": "slate/sheru/en/slate_sheru_not_yet_en.mp3",
    "synthesisMode": "direct",
    "text": "Good try! Let's look once more."
  },
  {
    "id": "slate_sheru_school_order_en",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "kind": "school_order",
    "outFile": "slate/sheru/en/slate_sheru_school_order_en.mp3",
    "synthesisMode": "direct",
    "text": "And in the right order too! Great."
  },
  {
    "id": "slate_sheru_stage_faint_en",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "kind": "stage_faint",
    "outFile": "slate/sheru/en/slate_sheru_stage_faint_en.mp3",
    "synthesisMode": "direct",
    "text": "Now write over the faint lines."
  },
  {
    "id": "slate_sheru_stage_memory_en",
    "set": "A_slate",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "kind": "stage_memory",
    "outFile": "slate/sheru/en/slate_sheru_stage_memory_en.mp3",
    "synthesisMode": "direct",
    "text": "Now write it from memory."
  },
  {
    "id": "slate_meethi_passed_clean_hi",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "passed_clean",
    "outFile": "slate/meethi/hi/slate_meethi_passed_clean_hi.mp3",
    "synthesisMode": "direct",
    "text": "वाह! एकदम साफ़ लिखा!"
  },
  {
    "id": "slate_meethi_passed_approx_hi",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "passed_approx",
    "outFile": "slate/meethi/hi/slate_meethi_passed_approx_hi.mp3",
    "synthesisMode": "direct",
    "text": "शाबाश! अक्षर पहचान में आ रहा है।"
  },
  {
    "id": "slate_meethi_passed_freehand_hi",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "passed_freehand",
    "outFile": "slate/meethi/hi/slate_meethi_passed_freehand_hi.mp3",
    "synthesisMode": "direct",
    "text": "कमाल! याद से लिख दिया!"
  },
  {
    "id": "slate_meethi_missing_shirorekha_hi",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "missing_shirorekha",
    "outFile": "slate/meethi/hi/slate_meethi_missing_shirorekha_hi.mp3",
    "synthesisMode": "direct",
    "text": "बस ऊपर वाली लकीर लगा दो।"
  },
  {
    "id": "slate_meethi_missing_one_stroke_hi",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "missing_one_stroke",
    "outFile": "slate/meethi/hi/slate_meethi_missing_one_stroke_hi.mp3",
    "synthesisMode": "direct",
    "text": "बहुत पास! एक लकीर बाकी है।"
  },
  {
    "id": "slate_meethi_too_small_hi",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "too_small",
    "outFile": "slate/meethi/hi/slate_meethi_too_small_hi.mp3",
    "synthesisMode": "direct",
    "text": "अच्छा है! अब इसे बड़ा बनाओ।"
  },
  {
    "id": "slate_meethi_too_messy_scribble_hi",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "too_messy_scribble",
    "outFile": "slate/meethi/hi/slate_meethi_too_messy_scribble_hi.mp3",
    "synthesisMode": "direct",
    "text": "चलो, धीरे-धीरे फिर से बनाते हैं।"
  },
  {
    "id": "slate_meethi_improved_vs_last_hi",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "improved_vs_last",
    "outFile": "slate/meethi/hi/slate_meethi_improved_vs_last_hi.mp3",
    "synthesisMode": "direct",
    "text": "पहले से बेहतर! एक बार और।"
  },
  {
    "id": "slate_meethi_lifted_early_hi",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "lifted_early",
    "outFile": "slate/meethi/hi/slate_meethi_lifted_early_hi.mp3",
    "synthesisMode": "direct",
    "text": "थोड़ा और बाकी है, पूरा करो।"
  },
  {
    "id": "slate_meethi_not_yet_hi",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "not_yet",
    "outFile": "slate/meethi/hi/slate_meethi_not_yet_hi.mp3",
    "synthesisMode": "direct",
    "text": "अच्छी कोशिश! एक बार फिर देखते हैं।"
  },
  {
    "id": "slate_meethi_school_order_hi",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "school_order",
    "outFile": "slate/meethi/hi/slate_meethi_school_order_hi.mp3",
    "synthesisMode": "direct",
    "text": "और सही क्रम में भी! बहुत बढ़िया।"
  },
  {
    "id": "slate_meethi_stage_faint_hi",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "stage_faint",
    "outFile": "slate/meethi/hi/slate_meethi_stage_faint_hi.mp3",
    "synthesisMode": "direct",
    "text": "अब हल्की लकीर पर लिखो।"
  },
  {
    "id": "slate_meethi_stage_memory_hi",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "stage_memory",
    "outFile": "slate/meethi/hi/slate_meethi_stage_memory_hi.mp3",
    "synthesisMode": "direct",
    "text": "अब याद से लिखकर दिखाओ।"
  },
  {
    "id": "slate_meethi_passed_clean_en",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "passed_clean",
    "outFile": "slate/meethi/en/slate_meethi_passed_clean_en.mp3",
    "synthesisMode": "direct",
    "text": "Wow! That's beautifully neat!"
  },
  {
    "id": "slate_meethi_passed_approx_en",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "passed_approx",
    "outFile": "slate/meethi/en/slate_meethi_passed_approx_en.mp3",
    "synthesisMode": "direct",
    "text": "Well done! I can read it."
  },
  {
    "id": "slate_meethi_passed_freehand_en",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "passed_freehand",
    "outFile": "slate/meethi/en/slate_meethi_passed_freehand_en.mp3",
    "synthesisMode": "direct",
    "text": "Amazing! You wrote it from memory!"
  },
  {
    "id": "slate_meethi_missing_shirorekha_en",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "missing_shirorekha",
    "outFile": "slate/meethi/en/slate_meethi_missing_shirorekha_en.mp3",
    "synthesisMode": "direct",
    "text": "Just add the line on top."
  },
  {
    "id": "slate_meethi_missing_one_stroke_en",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "missing_one_stroke",
    "outFile": "slate/meethi/en/slate_meethi_missing_one_stroke_en.mp3",
    "synthesisMode": "direct",
    "text": "So close! One line is left."
  },
  {
    "id": "slate_meethi_too_small_en",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "too_small",
    "outFile": "slate/meethi/en/slate_meethi_too_small_en.mp3",
    "synthesisMode": "direct",
    "text": "Nice! Now make it big."
  },
  {
    "id": "slate_meethi_too_messy_scribble_en",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "too_messy_scribble",
    "outFile": "slate/meethi/en/slate_meethi_too_messy_scribble_en.mp3",
    "synthesisMode": "direct",
    "text": "Let's try again, nice and slow."
  },
  {
    "id": "slate_meethi_improved_vs_last_en",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "improved_vs_last",
    "outFile": "slate/meethi/en/slate_meethi_improved_vs_last_en.mp3",
    "synthesisMode": "direct",
    "text": "Better than before! Once more."
  },
  {
    "id": "slate_meethi_lifted_early_en",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "lifted_early",
    "outFile": "slate/meethi/en/slate_meethi_lifted_early_en.mp3",
    "synthesisMode": "direct",
    "text": "A little more to go. Finish it."
  },
  {
    "id": "slate_meethi_not_yet_en",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "not_yet",
    "outFile": "slate/meethi/en/slate_meethi_not_yet_en.mp3",
    "synthesisMode": "direct",
    "text": "Good try! Let's look once more."
  },
  {
    "id": "slate_meethi_school_order_en",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "school_order",
    "outFile": "slate/meethi/en/slate_meethi_school_order_en.mp3",
    "synthesisMode": "direct",
    "text": "And in the right order too! Great."
  },
  {
    "id": "slate_meethi_stage_faint_en",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "stage_faint",
    "outFile": "slate/meethi/en/slate_meethi_stage_faint_en.mp3",
    "synthesisMode": "direct",
    "text": "Now write over the faint lines."
  },
  {
    "id": "slate_meethi_stage_memory_en",
    "set": "A_slate",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "stage_memory",
    "outFile": "slate/meethi/en/slate_meethi_stage_memory_en.mp3",
    "synthesisMode": "direct",
    "text": "Now write it from memory."
  },
  {
    "id": "slate_satvik_passed_clean_hi",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "kind": "passed_clean",
    "outFile": "slate/satvik/hi/slate_satvik_passed_clean_hi.mp3",
    "synthesisMode": "direct",
    "text": "वाह! एकदम साफ़ लिखा!"
  },
  {
    "id": "slate_satvik_passed_approx_hi",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "kind": "passed_approx",
    "outFile": "slate/satvik/hi/slate_satvik_passed_approx_hi.mp3",
    "synthesisMode": "direct",
    "text": "शाबाश! अक्षर पहचान में आ रहा है।"
  },
  {
    "id": "slate_satvik_passed_freehand_hi",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "kind": "passed_freehand",
    "outFile": "slate/satvik/hi/slate_satvik_passed_freehand_hi.mp3",
    "synthesisMode": "direct",
    "text": "कमाल! याद से लिख दिया!"
  },
  {
    "id": "slate_satvik_missing_shirorekha_hi",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "kind": "missing_shirorekha",
    "outFile": "slate/satvik/hi/slate_satvik_missing_shirorekha_hi.mp3",
    "synthesisMode": "direct",
    "text": "बस ऊपर वाली लकीर लगा दो।"
  },
  {
    "id": "slate_satvik_missing_one_stroke_hi",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "kind": "missing_one_stroke",
    "outFile": "slate/satvik/hi/slate_satvik_missing_one_stroke_hi.mp3",
    "synthesisMode": "direct",
    "text": "बहुत पास! एक लकीर बाकी है।"
  },
  {
    "id": "slate_satvik_too_small_hi",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "kind": "too_small",
    "outFile": "slate/satvik/hi/slate_satvik_too_small_hi.mp3",
    "synthesisMode": "direct",
    "text": "अच्छा है! अब इसे बड़ा बनाओ।"
  },
  {
    "id": "slate_satvik_too_messy_scribble_hi",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "kind": "too_messy_scribble",
    "outFile": "slate/satvik/hi/slate_satvik_too_messy_scribble_hi.mp3",
    "synthesisMode": "direct",
    "text": "चलो, धीरे-धीरे फिर से बनाते हैं।"
  },
  {
    "id": "slate_satvik_improved_vs_last_hi",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "kind": "improved_vs_last",
    "outFile": "slate/satvik/hi/slate_satvik_improved_vs_last_hi.mp3",
    "synthesisMode": "direct",
    "text": "पहले से बेहतर! एक बार और।"
  },
  {
    "id": "slate_satvik_lifted_early_hi",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "kind": "lifted_early",
    "outFile": "slate/satvik/hi/slate_satvik_lifted_early_hi.mp3",
    "synthesisMode": "direct",
    "text": "थोड़ा और बाकी है, पूरा करो।"
  },
  {
    "id": "slate_satvik_not_yet_hi",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "kind": "not_yet",
    "outFile": "slate/satvik/hi/slate_satvik_not_yet_hi.mp3",
    "synthesisMode": "direct",
    "text": "अच्छी कोशिश! एक बार फिर देखते हैं।"
  },
  {
    "id": "slate_satvik_school_order_hi",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "kind": "school_order",
    "outFile": "slate/satvik/hi/slate_satvik_school_order_hi.mp3",
    "synthesisMode": "direct",
    "text": "और सही क्रम में भी! बहुत बढ़िया।"
  },
  {
    "id": "slate_satvik_stage_faint_hi",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "kind": "stage_faint",
    "outFile": "slate/satvik/hi/slate_satvik_stage_faint_hi.mp3",
    "synthesisMode": "direct",
    "text": "अब हल्की लकीर पर लिखो।"
  },
  {
    "id": "slate_satvik_stage_memory_hi",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "kind": "stage_memory",
    "outFile": "slate/satvik/hi/slate_satvik_stage_memory_hi.mp3",
    "synthesisMode": "direct",
    "text": "अब याद से लिखकर दिखाओ।"
  },
  {
    "id": "slate_satvik_passed_clean_en",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "kind": "passed_clean",
    "outFile": "slate/satvik/en/slate_satvik_passed_clean_en.mp3",
    "synthesisMode": "direct",
    "text": "Wow! That's beautifully neat!"
  },
  {
    "id": "slate_satvik_passed_approx_en",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "kind": "passed_approx",
    "outFile": "slate/satvik/en/slate_satvik_passed_approx_en.mp3",
    "synthesisMode": "direct",
    "text": "Well done! I can read it."
  },
  {
    "id": "slate_satvik_passed_freehand_en",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "kind": "passed_freehand",
    "outFile": "slate/satvik/en/slate_satvik_passed_freehand_en.mp3",
    "synthesisMode": "direct",
    "text": "Amazing! You wrote it from memory!"
  },
  {
    "id": "slate_satvik_missing_shirorekha_en",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "kind": "missing_shirorekha",
    "outFile": "slate/satvik/en/slate_satvik_missing_shirorekha_en.mp3",
    "synthesisMode": "direct",
    "text": "Just add the line on top."
  },
  {
    "id": "slate_satvik_missing_one_stroke_en",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "kind": "missing_one_stroke",
    "outFile": "slate/satvik/en/slate_satvik_missing_one_stroke_en.mp3",
    "synthesisMode": "direct",
    "text": "So close! One line is left."
  },
  {
    "id": "slate_satvik_too_small_en",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "kind": "too_small",
    "outFile": "slate/satvik/en/slate_satvik_too_small_en.mp3",
    "synthesisMode": "direct",
    "text": "Nice! Now make it big."
  },
  {
    "id": "slate_satvik_too_messy_scribble_en",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "kind": "too_messy_scribble",
    "outFile": "slate/satvik/en/slate_satvik_too_messy_scribble_en.mp3",
    "synthesisMode": "direct",
    "text": "Let's try again, nice and slow."
  },
  {
    "id": "slate_satvik_improved_vs_last_en",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "kind": "improved_vs_last",
    "outFile": "slate/satvik/en/slate_satvik_improved_vs_last_en.mp3",
    "synthesisMode": "direct",
    "text": "Better than before! Once more."
  },
  {
    "id": "slate_satvik_lifted_early_en",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "kind": "lifted_early",
    "outFile": "slate/satvik/en/slate_satvik_lifted_early_en.mp3",
    "synthesisMode": "direct",
    "text": "A little more to go. Finish it."
  },
  {
    "id": "slate_satvik_not_yet_en",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "kind": "not_yet",
    "outFile": "slate/satvik/en/slate_satvik_not_yet_en.mp3",
    "synthesisMode": "direct",
    "text": "Good try! Let's look once more."
  },
  {
    "id": "slate_satvik_school_order_en",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "kind": "school_order",
    "outFile": "slate/satvik/en/slate_satvik_school_order_en.mp3",
    "synthesisMode": "direct",
    "text": "And in the right order too! Great."
  },
  {
    "id": "slate_satvik_stage_faint_en",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "kind": "stage_faint",
    "outFile": "slate/satvik/en/slate_satvik_stage_faint_en.mp3",
    "synthesisMode": "direct",
    "text": "Now write over the faint lines."
  },
  {
    "id": "slate_satvik_stage_memory_en",
    "set": "A_slate",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "kind": "stage_memory",
    "outFile": "slate/satvik/en/slate_satvik_stage_memory_en.mp3",
    "synthesisMode": "direct",
    "text": "Now write it from memory."
  },
  {
    "id": "slate_guddi_passed_clean_hi",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "passed_clean",
    "outFile": "slate/guddi/hi/slate_guddi_passed_clean_hi.mp3",
    "synthesisMode": "direct",
    "text": "वाह! एकदम साफ़ लिखा!"
  },
  {
    "id": "slate_guddi_passed_approx_hi",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "passed_approx",
    "outFile": "slate/guddi/hi/slate_guddi_passed_approx_hi.mp3",
    "synthesisMode": "direct",
    "text": "शाबाश! अक्षर पहचान में आ रहा है।"
  },
  {
    "id": "slate_guddi_passed_freehand_hi",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "passed_freehand",
    "outFile": "slate/guddi/hi/slate_guddi_passed_freehand_hi.mp3",
    "synthesisMode": "direct",
    "text": "कमाल! याद से लिख दिया!"
  },
  {
    "id": "slate_guddi_missing_shirorekha_hi",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "missing_shirorekha",
    "outFile": "slate/guddi/hi/slate_guddi_missing_shirorekha_hi.mp3",
    "synthesisMode": "direct",
    "text": "बस ऊपर वाली लकीर लगा दो।"
  },
  {
    "id": "slate_guddi_missing_one_stroke_hi",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "missing_one_stroke",
    "outFile": "slate/guddi/hi/slate_guddi_missing_one_stroke_hi.mp3",
    "synthesisMode": "direct",
    "text": "बहुत पास! एक लकीर बाकी है।"
  },
  {
    "id": "slate_guddi_too_small_hi",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "too_small",
    "outFile": "slate/guddi/hi/slate_guddi_too_small_hi.mp3",
    "synthesisMode": "direct",
    "text": "अच्छा है! अब इसे बड़ा बनाओ।"
  },
  {
    "id": "slate_guddi_too_messy_scribble_hi",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "too_messy_scribble",
    "outFile": "slate/guddi/hi/slate_guddi_too_messy_scribble_hi.mp3",
    "synthesisMode": "direct",
    "text": "चलो, धीरे-धीरे फिर से बनाते हैं।"
  },
  {
    "id": "slate_guddi_improved_vs_last_hi",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "improved_vs_last",
    "outFile": "slate/guddi/hi/slate_guddi_improved_vs_last_hi.mp3",
    "synthesisMode": "direct",
    "text": "पहले से बेहतर! एक बार और।"
  },
  {
    "id": "slate_guddi_lifted_early_hi",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "lifted_early",
    "outFile": "slate/guddi/hi/slate_guddi_lifted_early_hi.mp3",
    "synthesisMode": "direct",
    "text": "थोड़ा और बाकी है, पूरा करो।"
  },
  {
    "id": "slate_guddi_not_yet_hi",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "not_yet",
    "outFile": "slate/guddi/hi/slate_guddi_not_yet_hi.mp3",
    "synthesisMode": "direct",
    "text": "अच्छी कोशिश! एक बार फिर देखते हैं।"
  },
  {
    "id": "slate_guddi_school_order_hi",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "school_order",
    "outFile": "slate/guddi/hi/slate_guddi_school_order_hi.mp3",
    "synthesisMode": "direct",
    "text": "और सही क्रम में भी! बहुत बढ़िया।"
  },
  {
    "id": "slate_guddi_stage_faint_hi",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "stage_faint",
    "outFile": "slate/guddi/hi/slate_guddi_stage_faint_hi.mp3",
    "synthesisMode": "direct",
    "text": "अब हल्की लकीर पर लिखो।"
  },
  {
    "id": "slate_guddi_stage_memory_hi",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "hi",
    "kind": "stage_memory",
    "outFile": "slate/guddi/hi/slate_guddi_stage_memory_hi.mp3",
    "synthesisMode": "direct",
    "text": "अब याद से लिखकर दिखाओ।"
  },
  {
    "id": "slate_guddi_passed_clean_en",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "passed_clean",
    "outFile": "slate/guddi/en/slate_guddi_passed_clean_en.mp3",
    "synthesisMode": "direct",
    "text": "Wow! That's beautifully neat!"
  },
  {
    "id": "slate_guddi_passed_approx_en",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "passed_approx",
    "outFile": "slate/guddi/en/slate_guddi_passed_approx_en.mp3",
    "synthesisMode": "direct",
    "text": "Well done! I can read it."
  },
  {
    "id": "slate_guddi_passed_freehand_en",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "passed_freehand",
    "outFile": "slate/guddi/en/slate_guddi_passed_freehand_en.mp3",
    "synthesisMode": "direct",
    "text": "Amazing! You wrote it from memory!"
  },
  {
    "id": "slate_guddi_missing_shirorekha_en",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "missing_shirorekha",
    "outFile": "slate/guddi/en/slate_guddi_missing_shirorekha_en.mp3",
    "synthesisMode": "direct",
    "text": "Just add the line on top."
  },
  {
    "id": "slate_guddi_missing_one_stroke_en",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "missing_one_stroke",
    "outFile": "slate/guddi/en/slate_guddi_missing_one_stroke_en.mp3",
    "synthesisMode": "direct",
    "text": "So close! One line is left."
  },
  {
    "id": "slate_guddi_too_small_en",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "too_small",
    "outFile": "slate/guddi/en/slate_guddi_too_small_en.mp3",
    "synthesisMode": "direct",
    "text": "Nice! Now make it big."
  },
  {
    "id": "slate_guddi_too_messy_scribble_en",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "too_messy_scribble",
    "outFile": "slate/guddi/en/slate_guddi_too_messy_scribble_en.mp3",
    "synthesisMode": "direct",
    "text": "Let's try again, nice and slow."
  },
  {
    "id": "slate_guddi_improved_vs_last_en",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "improved_vs_last",
    "outFile": "slate/guddi/en/slate_guddi_improved_vs_last_en.mp3",
    "synthesisMode": "direct",
    "text": "Better than before! Once more."
  },
  {
    "id": "slate_guddi_lifted_early_en",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "lifted_early",
    "outFile": "slate/guddi/en/slate_guddi_lifted_early_en.mp3",
    "synthesisMode": "direct",
    "text": "A little more to go. Finish it."
  },
  {
    "id": "slate_guddi_not_yet_en",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "not_yet",
    "outFile": "slate/guddi/en/slate_guddi_not_yet_en.mp3",
    "synthesisMode": "direct",
    "text": "Good try! Let's look once more."
  },
  {
    "id": "slate_guddi_school_order_en",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "school_order",
    "outFile": "slate/guddi/en/slate_guddi_school_order_en.mp3",
    "synthesisMode": "direct",
    "text": "And in the right order too! Great."
  },
  {
    "id": "slate_guddi_stage_faint_en",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "stage_faint",
    "outFile": "slate/guddi/en/slate_guddi_stage_faint_en.mp3",
    "synthesisMode": "direct",
    "text": "Now write over the faint lines."
  },
  {
    "id": "slate_guddi_stage_memory_en",
    "set": "A_slate",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "en",
    "kind": "stage_memory",
    "outFile": "slate/guddi/en/slate_guddi_stage_memory_en.mp3",
    "synthesisMode": "direct",
    "text": "Now write it from memory."
  },
  {
    "id": "en_opt_m_f3f58ee455",
    "set": "B_cup_fixes",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "en",
    "kind": "option_fix",
    "outFile": "fixes/en_opt_m_f3f58ee455.mp3",
    "carrierRawFile": "fixes/carrier_raw/en_opt_m_f3f58ee455_carrier.mp3",
    "synthesisMode": "carrierPhrase",
    "text": "Cup",
    "ttsPrompt": "Look at the table... a bright red... cup.",
    "carrierHint": "Explicit >=120ms pause before final word 'cup'; rightmost continuous >=120ms silence gap cutter avoids cutting inside /p/ closure. Full carrier always saved in carrierRawFile."
  },
  {
    "id": "en_opt_f3f58ee455",
    "set": "B_cup_fixes",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "en",
    "kind": "option_fix",
    "outFile": "fixes/en_opt_f3f58ee455.mp3",
    "carrierRawFile": "fixes/carrier_raw/en_opt_f3f58ee455_carrier.mp3",
    "synthesisMode": "carrierPhrase",
    "text": "Cup",
    "ttsPrompt": "Look at the table... a bright red... cup.",
    "carrierHint": "Explicit >=120ms pause before final word 'cup'; rightmost continuous >=120ms silence gap cutter avoids cutting inside /p/ closure. Full carrier always saved in carrierRawFile."
  }
]"""


def is_colab() -> bool:
    return "COLAB_GPU" in os.environ or Path("/content").is_dir()


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def rms_db_np(arr) -> float:
    import numpy as np

    if len(arr) == 0:
        return -120.0
    val = float(np.sqrt(np.mean(np.square(arr.astype(np.float64)))))
    return 20.0 * float(np.log10(max(val, 1e-9)))


def isolate_final_word(
    y,
    sr: int = SR,
    min_gap_ms: int = CARRIER_MIN_GAP_MS,
    silence_db: float = CARRIER_SILENCE_DB,
    min_word_sec: float = 0.22,
    max_word_sec: float = 0.78,
) -> tuple[Optional[object], dict]:
    """
    Find the rightmost continuous silence gap lasting >= min_gap_ms (< silence_db)
    strictly BEFORE the final word's speech burst (duration in [min_word_sec, max_word_sec]).

    This avoids cutting inside short intra-word stop closures (e.g. /p/ in "cup", ~40-80ms)
    that caused Batch #2's 0.35s broken trims.
    """
    import numpy as np

    win = int(0.02 * sr)  # 20 ms frame
    hop = int(0.01 * sr)  # 10 ms hop
    min_gap_frames = max(1, int(round(min_gap_ms / 10.0)))
    if len(y) < int(1.0 * sr):
        return None, {"reason": "audio_too_short"}

    energies = [rms_db_np(y[s : s + win]) for s in range(0, max(1, len(y) - win), hop)]
    if len(energies) < min_gap_frames + 30:
        return None, {"reason": "too_few_frames"}

    # Locate actual end of final voiced/unvoiced speech (ignore trailing model silence)
    speech_frames = [i for i, e in enumerate(energies) if e > -32.0]
    if not speech_frames:
        return None, {"reason": "no_speech_detected"}
    speech_end_frame = speech_frames[-1]
    speech_end_sample = min(len(y), (speech_end_frame + 1) * hop + int(0.08 * sr))

    # Group contiguous silence runs where energy < silence_db
    runs: list[tuple[int, int]] = []
    run_start: Optional[int] = None
    for i in range(0, speech_end_frame):
        if energies[i] < silence_db:
            if run_start is None:
                run_start = i
        else:
            if run_start is not None:
                if (i - run_start) >= min_gap_frames:
                    runs.append((run_start, i))
                run_start = None
    # Note: do not include trailing silence still open at speech_end_frame

    if not runs:
        return None, {"reason": f"no_continuous_gap_ge_{min_gap_ms}ms"}

    # Evaluate runs from rightmost to leftmost; pick the first valid final-word burst
    earliest_allowed_end = int(0.30 * speech_end_frame)
    for gs, ge in reversed(runs):
        if ge <= earliest_allowed_end:
            continue
        # Cut 30 ms inside the quiet gap before final word onset (never chop /k/ burst!)
        lead_samples = min(int(0.03 * sr), int(((ge - gs) * hop) * 0.4))
        cut_sample = max(0, ge * hop - lead_samples)
        seg = y[cut_sample:speech_end_sample].copy()
        word_dur = (speech_end_frame - ge) * 0.01
        if min_word_sec <= word_dur <= max_word_sec:
            peak_frame_db = max(energies[ge : speech_end_frame + 1])
            if peak_frame_db > -20.0:
                return np.asarray(seg, dtype=np.float32), {
                    "gapStartMs": gs * 10,
                    "gapEndMs": ge * 10,
                    "gapDurMs": (ge - gs) * 10,
                    "wordDurSec": round(word_dur, 3),
                    "segDurSec": round(len(seg) / sr, 3),
                    "peakFrameDb": round(peak_frame_db, 2),
                }

    return None, {
        "reason": "gaps_found_but_word_duration_out_of_bounds",
        "candidateGapsMs": [(gs * 10, ge * 10, (ge - gs) * 10) for gs, ge in runs],
    }


def clip_signature(item: dict) -> str:
    prompt = (item.get("ttsPrompt") or item["text"]).strip()
    mode = item.get("synthesisMode", "direct")
    payload = (
        f"{MODEL_REPO}|{MODEL_REVISION}|{item['teacher']}|{item['voice']}|"
        f"{item['lang']}|{mode}|{CARRIER_MIN_GAP_MS}|{FFMPEG_MASTER_FILTER}|{prompt}"
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:20]


def atomic_write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)


def resolve_out_dir(explicit: Optional[str], mount_drive: bool) -> tuple[str, Path, Path]:
    if explicit:
        base = Path(explicit).resolve()
        return "custom", base, base / ZIP_NAME
    if is_colab():
        drive_root = Path("/content/drive")
        if mount_drive and not (drive_root / "MyDrive").is_dir():
            try:
                from google.colab import drive  # type: ignore

                print("Mounting Google Drive (optional)...", flush=True)
                drive.mount(str(drive_root))
            except Exception as exc:
                print(f"WARN: Drive mount skipped ({exc}); using /content/slate_and_cup", flush=True)
        if mount_drive and (drive_root / "MyDrive").is_dir():
            base = drive_root / "MyDrive" / "teacher_app_audio" / "slate_and_cup"
            return "colab-drive", base, Path("/content") / ZIP_NAME
        return "colab-local", Path("/content/slate_and_cup"), Path("/content") / ZIP_NAME
    base = Path.cwd() / "audio-staging" / "slate_and_cup"
    return "local", base, base / ZIP_NAME


def load_clips(spec_arg: Optional[str]) -> tuple[list[dict], str]:
    candidates: list[Path] = []
    if spec_arg:
        candidates.append(Path(spec_arg))
    if "__file__" in globals():
        here = Path(__file__).resolve().parent
        candidates.append(here / "batches" / "2027-01-01_slate_and_cup_colab.json")
    candidates.append(EMBEDDED_SPEC_PATH)

    for p in candidates:
        if p.is_file():
            raw = json.loads(p.read_text(encoding="utf-8"))
            clips = raw.get("clips") if isinstance(raw, dict) else raw
            if isinstance(clips, list) and clips:
                return clips, f"file:{p}"

    return json.loads(EMBEDDED_CLIPS_JSON), "embedded"


def validate_clips(clips: list[dict]) -> dict:
    seen_ids: set[str] = set()
    seen_files: set[str] = set()
    by_set: dict[str, int] = {}
    by_lang: dict[str, int] = {"hi": 0, "en": 0}
    by_voice: dict[str, int] = {}
    errors: list[str] = []

    for idx, c in enumerate(clips):
        cid = str(c.get("id", "")).strip()
        teacher = str(c.get("teacher", "")).strip()
        voice = str(c.get("voice", "")).strip()
        lang = str(c.get("lang", "")).strip()
        out_file = str(c.get("outFile", "")).strip().replace("\\", "/")
        mode = str(c.get("synthesisMode", "direct")).strip()
        text = str(c.get("text", "")).strip()
        prompt = str(c.get("ttsPrompt") or text).strip()
        set_name = str(c.get("set", "unknown")).strip()

        if not cid or not text or not out_file:
            errors.append(f"Clip #{idx} missing id, text, or outFile")
            continue
        if cid in seen_ids:
            errors.append(f"Duplicate id: {cid}")
        seen_ids.add(cid)

        if out_file in seen_files:
            errors.append(f"Duplicate outFile: {out_file}")
        seen_files.add(out_file)

        expected_voice = TEACHER_VOICE_LOCK.get(teacher)
        if not expected_voice or voice != expected_voice:
            errors.append(f"Voice lock violation for {cid}: teacher={teacher} expected={expected_voice} got={voice}")

        if lang not in ("hi", "en"):
            errors.append(f"Invalid lang for {cid}: {lang}")
            continue
        if mode not in VALID_MODES:
            errors.append(f"Invalid synthesisMode for {cid}: {mode}")
        if mode == "carrierPhrase" and (not c.get("ttsPrompt") or not c.get("carrierRawFile")):
            errors.append(f"carrierPhrase clip {cid} missing ttsPrompt or carrierRawFile")

        is_en_id = cid.startswith("en_") or cid.endswith("_en")
        if (lang == "en" and not is_en_id) or (lang == "hi" and is_en_id):
            errors.append(f"Shard naming violation: {cid} lang={lang}")

        for check_str in (text.lower(), prompt.lower()):
            for bad in FORBIDDEN_SUBSTRINGS:
                if bad in check_str:
                    errors.append(f"Kid-safety violation in {cid}: contains '{bad}'")

        by_set[set_name] = by_set.get(set_name, 0) + 1
        by_lang[lang] += 1
        by_voice[voice] = by_voice.get(voice, 0) + 1

    if errors:
        raise ValueError("Batch validation failed:\n  - " + "\n  - ".join(errors))

    return {"bySet": dict(sorted(by_set.items())), "byLang": by_lang, "byVoice": dict(sorted(by_voice.items()))}


def ensure_deps() -> None:
    if os.environ.get("SKIP_PIP_INSTALL") == "1":
        return
    if shutil.which("ffmpeg") is None:
        print("Installing ffmpeg...", flush=True)
        subprocess.run(["apt-get", "-qq", "update"], check=False)
        subprocess.run(["apt-get", "-qq", "install", "-y", "ffmpeg"], check=True)
    print("Removing conflicting torchvision...", flush=True)
    subprocess.run([sys.executable, "-m", "pip", "uninstall", "-y", "torchvision"], check=False)
    print(f"Installing {MAYA3_GIT_SPEC} ...", flush=True)
    subprocess.check_call(
        [
            sys.executable,
            "-m",
            "pip",
            "install",
            "-q",
            MAYA3_GIT_SPEC,
            "huggingface_hub",
            "pyloudnorm",
            "soundfile",
        ]
    )


def build_arg_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(description="Google Colab T4 runner for Batch #3 (104 slate + 2 Cup fixes)")
    p.add_argument("--spec", default=None, help="Optional path to batch JSON spec")
    p.add_argument("--out-dir", default=None, help="Optional override output directory")
    p.add_argument("--mount-drive", action="store_true", help="Optional Google Drive mount (default: False)")
    p.add_argument("--dry-check", action="store_true", help="Validate spec locally without GPU")
    return p


def main() -> None:
    if "ipykernel" in sys.modules:
        args = build_arg_parser().parse_args([])
    else:
        args = build_arg_parser().parse_args()

    clips, source = load_clips(args.spec)
    summary = validate_clips(clips)

    print("=== Batch #3: 104 Slate Clips + 2 Cup EN Fixes ===", flush=True)
    print(f"Source  : {source}", flush=True)
    print(f"Clips   : {len(clips)} total | byLang={summary['byLang']}", flush=True)
    print(f"Sets    : {summary['bySet']}", flush=True)
    print(f"Voices  : {summary['byVoice']}", flush=True)
    print(f"GapRule : rightmost continuous >= {CARRIER_MIN_GAP_MS}ms silence (< {CARRIER_SILENCE_DB} dBFS)", flush=True)
    print(f"Filter  : {FFMPEG_MASTER_FILTER}", flush=True)
    print(f"ZIP Out : {ZIP_NAME}", flush=True)

    if args.dry_check:
        print("DRY-CHECK PASSED: spec, voice locks, shard IDs, carrier gap rule, and kid-safety OK.", flush=True)
        return

    if not is_colab() and os.environ.get("FORCE_PIP_INSTALL") != "1":
        print("\nNot running on Google Colab GPU. Use --dry-check locally, or run inside Colab T4.", flush=True)
        return

    ensure_deps()

    import numpy as np
    import soundfile as sf
    from huggingface_hub import snapshot_download
    from maya3 import Maya3TTS

    try:
        import torch
    except Exception:
        torch = None

    def master_to_mp3(audio: np.ndarray, out_mp3: Path) -> None:
        out_mp3.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
            tmp_wav = Path(tf.name)
        try:
            sf.write(str(tmp_wav), audio, SR, subtype="FLOAT")
            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-i",
                    str(tmp_wav),
                    "-af",
                    FFMPEG_MASTER_FILTER,
                    "-ac",
                    "1",
                    "-ar",
                    str(SR),
                    "-c:a",
                    "libmp3lame",
                    "-b:a",
                    MP3_BITRATE,
                    str(out_mp3),
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
        finally:
            tmp_wav.unlink(missing_ok=True)

    env_name, work_dir, zip_path = resolve_out_dir(args.out_dir, mount_drive=args.mount_drive)
    work_dir.mkdir(parents=True, exist_ok=True)
    ckpt_path = work_dir / "checkpoint.json"

    checkpoint: dict[str, dict] = {}
    if ckpt_path.exists():
        try:
            checkpoint = json.loads(ckpt_path.read_text(encoding="utf-8"))
        except Exception:
            checkpoint = {}

    print(f"Env     : {env_name} -> {work_dir}", flush=True)
    print(f"ZIP Dst : {zip_path}", flush=True)
    print(f"Resume  : {len(checkpoint)} checkpointed entry/entries", flush=True)

    pending: list[tuple[dict, str]] = []
    skipped = 0
    for item in clips:
        cid = item["id"]
        sig = clip_signature(item)
        out_mp3 = work_dir / item["outFile"]
        prev = checkpoint.get(cid)
        if prev and prev.get("sig") == sig and out_mp3.is_file() and out_mp3.stat().st_size > 1000:
            skipped += 1
        else:
            pending.append((item, sig))

    t_start = time.time()
    manual_review: list[dict] = []
    generated = 0

    if not pending:
        print("All 106 clips already checkpointed! Skipping GPU load.", flush=True)
    else:
        print(f"\nDownloading {MODEL_REPO}@{MODEL_REVISION} for {len(pending)} pending clips...", flush=True)
        model_path = snapshot_download(MODEL_REPO, revision=MODEL_REVISION)
        tts = Maya3TTS.from_pretrained(model_path, max_seats=1)
        gen_params = set(inspect.signature(tts.generate).parameters.keys())
        print(f"TTS READY | generate params: {sorted(gen_params)}", flush=True)

        def run_take(prompt: str, lang: str, voice: str, seed: int) -> np.ndarray:
            random.seed(seed)
            np.random.seed(seed)
            if torch is not None:
                torch.manual_seed(seed)
                if torch.cuda.is_available():
                    torch.cuda.manual_seed_all(seed)
            kw: dict = {}
            if "lang" in gen_params:
                kw["lang"] = lang
            if "voice" in gen_params:
                kw["voice"] = voice
            if "normalize" in gen_params:
                kw["normalize"] = False
            if "seed" in gen_params:
                kw["seed"] = seed
            if "temperature" in gen_params:
                kw["temperature"] = 0.6
            if "top_p" in gen_params:
                kw["top_p"] = 0.9
            if "top_k" in gen_params:
                kw["top_k"] = 50
            return np.asarray(tts.generate(prompt, **kw), dtype=np.float32)

        try:
            for idx, (item, sig) in enumerate(pending, 1):
                cid = item["id"]
                lang = item["lang"]
                voice = item["voice"]
                mode = item.get("synthesisMode", "direct")
                prompt = (item.get("ttsPrompt") or item["text"]).strip()
                out_mp3 = work_dir / item["outFile"]
                seeds = SEEDS_CARRIER if mode == "carrierPhrase" else SEEDS_DIRECT

                best_full = None
                best_iso = None
                best_iso_meta: dict = {}
                best_tail_db = 0.0
                best_seed = seeds[0]
                passed_qa = False

                for seed in seeds:
                    try:
                        y = run_take(prompt, lang, voice, seed)
                    except Exception as exc:
                        print(f"  SEED_ERR {cid} seed={seed}: {exc}", flush=True)
                        continue
                    if len(y) < int(0.15 * SR):
                        continue
                    tail_db = rms_db_np(y[-int(0.03 * SR) :])

                    if mode == "carrierPhrase":
                        iso, meta = isolate_final_word(y, sr=SR)
                        ok = tail_db < TAIL_CLIP_DB_THRESHOLD and iso is not None
                        if ok:
                            best_full, best_iso, best_iso_meta, best_tail_db, best_seed = y, iso, meta, tail_db, seed
                            passed_qa = True
                            break
                        if best_full is None or (iso is not None and best_iso is None) or tail_db < best_tail_db:
                            best_full, best_iso, best_iso_meta, best_tail_db, best_seed = y, iso, meta, tail_db, seed
                    else:
                        if best_full is None or tail_db < best_tail_db:
                            best_full, best_tail_db, best_seed = y, tail_db, seed
                        if tail_db < TAIL_CLIP_DB_THRESHOLD:
                            passed_qa = True
                            break

                if best_full is None:
                    manual_review.append({"id": cid, "outFile": item["outFile"], "reason": "all_seeds_failed"})
                    print(f"  FAIL  [{idx}/{len(pending)}] {cid}: all seeds failed", flush=True)
                    continue

                trim_status = "direct"
                if mode == "carrierPhrase":
                    raw_rel = item["carrierRawFile"]
                    master_to_mp3(best_full, work_dir / raw_rel)
                    if best_iso is not None:
                        target_audio = best_iso
                        trim_status = "isolated_word"
                    else:
                        target_audio = best_full
                        trim_status = "needs_manual_trim"
                        manual_review.append(
                            {
                                "id": cid,
                                "outFile": item["outFile"],
                                "carrierRawFile": raw_rel,
                                "reason": f"no_clean_120ms_gap_saved_full_carrier ({best_iso_meta})",
                            }
                        )
                else:
                    target_audio = best_full

                if not passed_qa and trim_status != "needs_manual_trim":
                    manual_review.append(
                        {
                            "id": cid,
                            "outFile": item["outFile"],
                            "reason": f"soft_tail_warning ({best_tail_db:.1f} dBFS)",
                        }
                    )

                master_to_mp3(target_audio, out_mp3)
                dur_sec = round(len(target_audio) / SR + TAIL_PAD_SEC, 3)
                digest = sha256_file(out_mp3)

                checkpoint[cid] = {
                    "id": cid,
                    "set": item["set"],
                    "teacher": item["teacher"],
                    "voice": voice,
                    "lang": lang,
                    "kind": item.get("kind", "slate"),
                    "text": item["text"],
                    "ttsPrompt": prompt,
                    "synthesisMode": mode,
                    "trimStatus": trim_status,
                    "isoMeta": best_iso_meta if mode == "carrierPhrase" else None,
                    "outFile": item["outFile"],
                    "carrierRawFile": item.get("carrierRawFile"),
                    "sha256": digest,
                    "duration": dur_sec,
                    "seed": best_seed,
                    "tailDb": round(best_tail_db, 2),
                    "qaPass": passed_qa,
                    "sig": sig,
                }
                atomic_write_json(ckpt_path, checkpoint)
                generated += 1
                tag = "OK" if passed_qa else f"WARN:{trim_status}"
                extra = f" gap={best_iso_meta.get('gapDurMs')}ms" if (mode == "carrierPhrase" and best_iso is not None) else ""
                print(
                    f"  {tag:<22} [{idx}/{len(pending)}] {item['outFile']} "
                    f"({dur_sec:.2f}s{extra}, {out_mp3.stat().st_size}B)",
                    flush=True,
                )
        finally:
            if hasattr(tts, "close"):
                tts.close()

    ready_items = [checkpoint[c["id"]] for c in clips if c["id"] in checkpoint and (work_dir / c["outFile"]).is_file()]
    report = {
        "batchId": BATCH_ID,
        "zipName": ZIP_NAME,
        "model": MODEL_REPO,
        "modelRevision": MODEL_REVISION,
        "ffmpegFilter": FFMPEG_MASTER_FILTER,
        "carrierMinGapMs": CARRIER_MIN_GAP_MS,
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "elapsedSeconds": round(time.time() - t_start, 2),
        "totals": {
            "expected": len(clips),
            "ready": len(ready_items),
            "generatedThisRun": generated,
            "resumedSkipped": skipped,
            "manualReview": len(manual_review),
        },
        "counts": summary,
        "clips": ready_items,
        "manualReview": manual_review,
    }
    report_path = work_dir / "manifest_report.json"
    atomic_write_json(report_path, report)

    zip_path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.write(report_path, "manifest_report.json")
        if ckpt_path.is_file():
            zf.write(ckpt_path, "checkpoint.json")
        for c in clips:
            p = work_dir / c["outFile"]
            if p.is_file():
                zf.write(p, c["outFile"])
            raw_rel = c.get("carrierRawFile")
            if raw_rel:
                rp = work_dir / raw_rel
                if rp.is_file():
                    zf.write(rp, raw_rel)

    print("\n================ BATCH #3 FINAL REPORT ================", flush=True)
    print(f"READY : {len(ready_items)}/{len(clips)} (generated={generated}, resumed={skipped}, review={len(manual_review)})", flush=True)
    print(f"ZIP   : {zip_path} ({zip_path.stat().st_size} bytes)", flush=True)
    print("Run the NEXT notebook cell (Cell 5) to download the ZIP via Colab.", flush=True)
    print("=======================================================", flush=True)


if __name__ == "__main__":
    main()
