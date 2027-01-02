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

Output ZIP: /content/2027-01-02_missing_and_legacy.zip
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

BATCH_ID = "2027-01-02_missing_and_legacy_colab"
ZIP_NAME = "2027-01-02_missing_and_legacy.zip"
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

EMBEDDED_SPEC_PATH = Path("tools/batches/2027-01-02_missing_and_legacy_colab.json")
EMBEDDED_CLIPS_JSON = r"""[
  {
    "id": "en_guddi_intro",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "en",
    "outFile": "missing/en_guddi_intro.mp3",
    "text": "Hello friends! I am Guddi Elephant. Let us play and learn together!",
    "set": "A_missing",
    "synthesisMode": "direct"
  },
  {
    "id": "en_guddi_happy_1",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "en",
    "outFile": "missing/en_guddi_happy_1.mp3",
    "text": "Trumpet hooray! That is the right answer! Well done!",
    "set": "A_missing",
    "synthesisMode": "direct"
  },
  {
    "id": "en_guddi_wrong_1",
    "teacher": "guddi",
    "voice": "Ahana",
    "lang": "en",
    "outFile": "missing/en_guddi_wrong_1.mp3",
    "text": "Oops, not quite! Let us try one more time together!",
    "set": "A_missing",
    "synthesisMode": "direct"
  },
  {
    "id": "en_sheru_intro",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "outFile": "missing/en_sheru_intro.mp3",
    "text": "Roar! Hello little champ! I am Sheru Sir, ready for a fun learning adventure!",
    "set": "A_missing",
    "synthesisMode": "direct"
  },
  {
    "id": "en_sheru_happy_1",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "outFile": "missing/en_sheru_happy_1.mp3",
    "text": "Roar-some! Brilliant answer, little champion!",
    "set": "A_missing",
    "synthesisMode": "direct"
  },
  {
    "id": "mq_215",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "outFile": "legacy/audio/v/meethi/hi/mq_215.89187ac7.mp3",
    "synthesisMode": "direct",
    "text": "बताओ, ताज़े दूध और रुई का रंग कौन सा होता है?"
  },
  {
    "id": "mexp_215",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "outFile": "legacy/audio/v/meethi/hi/mexp_215.64744f7b.mp3",
    "synthesisMode": "direct",
    "text": "सही जवाब है सफ़ेद, यानी व्हाइट। दूध और रुई सफ़ेद होते हैं।"
  },
  {
    "id": "mcount_1",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "outFile": "legacy/audio/mcount_1.mp3",
    "synthesisMode": "direct",
    "text": "एक"
  },
  {
    "id": "mcount_2",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "outFile": "legacy/audio/v/meethi/hi/mcount_2.ce49ce30.mp3",
    "synthesisMode": "direct",
    "text": "दो"
  },
  {
    "id": "mcount_3",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "outFile": "legacy/audio/v/meethi/hi/mcount_3.43269da2.mp3",
    "synthesisMode": "direct",
    "text": "तीन"
  },
  {
    "id": "mcount_4",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "outFile": "legacy/audio/v/meethi/hi/mcount_4.d97dd29e.mp3",
    "synthesisMode": "direct",
    "text": "चार"
  },
  {
    "id": "mcount_5",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "outFile": "legacy/audio/v/meethi/hi/mcount_5.7c4ee841.mp3",
    "synthesisMode": "direct",
    "text": "पाँच"
  },
  {
    "id": "mcount_6",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "outFile": "legacy/audio/v/meethi/hi/mcount_6.a0064c79.mp3",
    "synthesisMode": "direct",
    "text": "छह"
  },
  {
    "id": "mcount_7",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "outFile": "legacy/audio/v/meethi/hi/mcount_7.23fd9271.mp3",
    "synthesisMode": "direct",
    "text": "सात"
  },
  {
    "id": "mcount_8",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "outFile": "legacy/audio/v/meethi/hi/mcount_8.1648abac.mp3",
    "synthesisMode": "direct",
    "text": "आठ"
  },
  {
    "id": "mcount_9",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "outFile": "legacy/audio/v/meethi/hi/mcount_9.fa5b76b3.mp3",
    "synthesisMode": "direct",
    "text": "नौ"
  },
  {
    "id": "mcount_10",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "hi",
    "outFile": "legacy/audio/v/meethi/hi/mcount_10.9942a716.mp3",
    "synthesisMode": "direct",
    "text": "दस"
  },
  {
    "id": "en_mq_124",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "outFile": "legacy/audio/v/meethi/en/en_mq_124.b2fcdfa5.mp3",
    "synthesisMode": "direct",
    "text": "Which one can fly in the sky?"
  },
  {
    "id": "en_mq_211",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "outFile": "legacy/audio/v/meethi/en/en_mq_211.835d2300.mp3",
    "synthesisMode": "direct",
    "text": "Pick the color of a ripe tomato."
  },
  {
    "id": "en_mq_213",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "outFile": "legacy/audio/v/meethi/en/en_mq_213.c4639854.mp3",
    "synthesisMode": "direct",
    "text": "Pick the color of garden grass."
  },
  {
    "id": "en_mq_215",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "outFile": "legacy/audio/v/meethi/en/en_mq_215.db20aab9.mp3",
    "synthesisMode": "direct",
    "text": "Pick the color of fresh milk."
  },
  {
    "id": "en_mq_216",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "outFile": "legacy/audio/v/meethi/en/en_mq_216.739eaae7.mp3",
    "synthesisMode": "direct",
    "text": "Pick the color of a ripe carrot."
  },
  {
    "id": "en_mexp_215",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "outFile": "legacy/audio/v/meethi/en/en_mexp_215.06f84ff7.mp3",
    "synthesisMode": "direct",
    "text": "The right answer is White. Milk is white."
  },
  {
    "id": "en_mexp_216",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "outFile": "legacy/audio/v/meethi/en/en_mexp_216.8a3eb279.mp3",
    "synthesisMode": "direct",
    "text": "The right answer is Orange. Carrots are orange."
  },
  {
    "id": "en_mcount_1",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "outFile": "legacy/audio/v/meethi/en/en_mcount_1.afd9eabb.mp3",
    "synthesisMode": "direct",
    "text": "one"
  },
  {
    "id": "en_mcount_2",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "outFile": "legacy/audio/v/meethi/en/en_mcount_2.b09c0a20.mp3",
    "synthesisMode": "direct",
    "text": "two"
  },
  {
    "id": "en_mcount_3",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "outFile": "legacy/audio/v/meethi/en/en_mcount_3.b3b1654e.mp3",
    "synthesisMode": "direct",
    "text": "three"
  },
  {
    "id": "en_mcount_4",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "outFile": "legacy/audio/v/meethi/en/en_mcount_4.8f58960a.mp3",
    "synthesisMode": "direct",
    "text": "four"
  },
  {
    "id": "en_mcount_5",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "outFile": "legacy/audio/v/meethi/en/en_mcount_5.a8738dec.mp3",
    "synthesisMode": "direct",
    "text": "five"
  },
  {
    "id": "en_mcount_6",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "outFile": "legacy/audio/v/meethi/en/en_mcount_6.c81a0b7c.mp3",
    "synthesisMode": "direct",
    "text": "six"
  },
  {
    "id": "en_mcount_7",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "outFile": "legacy/audio/v/meethi/en/en_mcount_7.1ec2c0bc.mp3",
    "synthesisMode": "direct",
    "text": "seven"
  },
  {
    "id": "en_mcount_8",
    "set": "B_legacy",
    "teacher": "meethi",
    "voice": "Ahana",
    "lang": "en",
    "outFile": "legacy/audio/v/meethi/en/en_mcount_8.37c9aa97.mp3",
    "synthesisMode": "direct",
    "text": "eight"
  },
  {
    "id": "count_3",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "outFile": "legacy/audio/v/satvik/hi/count_3.e8d49791.mp3",
    "synthesisMode": "direct",
    "text": "तीन"
  },
  {
    "id": "count_4",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "outFile": "legacy/audio/v/satvik/hi/count_4.a467e53b.mp3",
    "synthesisMode": "direct",
    "text": "चार"
  },
  {
    "id": "count_5",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "outFile": "legacy/audio/v/satvik/hi/count_5.f26d10bc.mp3",
    "synthesisMode": "direct",
    "text": "पाँच"
  },
  {
    "id": "count_6",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "outFile": "legacy/audio/v/satvik/hi/count_6.73eb3d5e.mp3",
    "synthesisMode": "direct",
    "text": "छह"
  },
  {
    "id": "count_2",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "outFile": "legacy/audio/v/satvik/hi/count_2.dfa3e770.mp3",
    "synthesisMode": "direct",
    "text": "दो"
  },
  {
    "id": "count_7",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "outFile": "legacy/audio/v/satvik/hi/count_7.1d2e093d.mp3",
    "synthesisMode": "direct",
    "text": "सात"
  },
  {
    "id": "count_8",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "outFile": "legacy/audio/v/satvik/hi/count_8.0e0b9a69.mp3",
    "synthesisMode": "direct",
    "text": "आठ"
  },
  {
    "id": "count_9",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "outFile": "legacy/audio/v/satvik/hi/count_9.88caf94c.mp3",
    "synthesisMode": "direct",
    "text": "नौ"
  },
  {
    "id": "count_10",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "outFile": "legacy/audio/v/satvik/hi/count_10.51770a02.mp3",
    "synthesisMode": "direct",
    "text": "दस"
  },
  {
    "id": "count_1",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "outFile": "legacy/audio/count_1.mp3",
    "synthesisMode": "direct",
    "text": "एक"
  },
  {
    "id": "q_215",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "outFile": "legacy/audio/v/satvik/hi/q_215.353833d4.mp3",
    "synthesisMode": "direct",
    "text": "बताओ, ताज़े दूध और रुई का रंग कौन सा होता है?"
  },
  {
    "id": "exp_215",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "hi",
    "outFile": "legacy/audio/v/satvik/hi/exp_215.02b16c19.mp3",
    "synthesisMode": "direct",
    "text": "सही जवाब है सफ़ेद, यानी व्हाइट। दूध और रुई सफ़ेद होते हैं।"
  },
  {
    "id": "en_q_124",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "outFile": "legacy/audio/v/satvik/en/en_q_124.3ba1d156.mp3",
    "synthesisMode": "direct",
    "text": "Which one can fly in the sky?"
  },
  {
    "id": "en_q_211",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "outFile": "legacy/audio/v/satvik/en/en_q_211.384b7a98.mp3",
    "synthesisMode": "direct",
    "text": "Which animal says meow?"
  },
  {
    "id": "en_q_213",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "outFile": "legacy/audio/v/satvik/en/en_q_213.270bce68.mp3",
    "synthesisMode": "direct",
    "text": "Pick the color of garden grass."
  },
  {
    "id": "en_q_215",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "outFile": "legacy/audio/v/satvik/en/en_q_215.4875e914.mp3",
    "synthesisMode": "direct",
    "text": "Pick the color of fresh milk."
  },
  {
    "id": "en_q_216",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "outFile": "legacy/audio/v/satvik/en/en_q_216.3334f6ce.mp3",
    "synthesisMode": "direct",
    "text": "Pick the color of a ripe carrot."
  },
  {
    "id": "en_exp_215",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "outFile": "legacy/audio/v/satvik/en/en_exp_215.e1d407e1.mp3",
    "synthesisMode": "direct",
    "text": "The right answer is White. Milk is white."
  },
  {
    "id": "en_count_1",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "outFile": "legacy/audio/v/satvik/en/en_count_1.cb37e6a9.mp3",
    "synthesisMode": "direct",
    "text": "one"
  },
  {
    "id": "en_count_2",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "outFile": "legacy/audio/v/satvik/en/en_count_2.ee5db26e.mp3",
    "synthesisMode": "direct",
    "text": "two"
  },
  {
    "id": "en_count_3",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "outFile": "legacy/audio/v/satvik/en/en_count_3.ebd4e031.mp3",
    "synthesisMode": "direct",
    "text": "three"
  },
  {
    "id": "en_count_4",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "outFile": "legacy/audio/v/satvik/en/en_count_4.6bda35ed.mp3",
    "synthesisMode": "direct",
    "text": "four"
  },
  {
    "id": "en_count_5",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "outFile": "legacy/audio/v/satvik/en/en_count_5.c687ef5c.mp3",
    "synthesisMode": "direct",
    "text": "five"
  },
  {
    "id": "en_count_6",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "outFile": "legacy/audio/v/satvik/en/en_count_6.0ebe6612.mp3",
    "synthesisMode": "direct",
    "text": "six"
  },
  {
    "id": "en_count_7",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "outFile": "legacy/audio/v/satvik/en/en_count_7.e47c8204.mp3",
    "synthesisMode": "direct",
    "text": "seven"
  },
  {
    "id": "en_count_8",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "outFile": "legacy/audio/v/satvik/en/en_count_8.2ca44f4a.mp3",
    "synthesisMode": "direct",
    "text": "eight"
  },
  {
    "id": "en_count_9",
    "set": "B_legacy",
    "teacher": "satvik",
    "voice": "Satvik",
    "lang": "en",
    "outFile": "legacy/audio/v/satvik/en/en_count_9.4456816a.mp3",
    "synthesisMode": "direct",
    "text": "nine"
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
        candidates.append(here / "batches" / "2027-01-02_missing_and_legacy_colab.json")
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

    print("=== Batch #4: 5 Missing EN + 54 Legacy Mismatched Clips ===", flush=True)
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
