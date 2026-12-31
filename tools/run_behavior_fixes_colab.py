#!/usr/bin/env python3
"""
Google Colab T4 Runner — Batch #2: Behavior Clips + Sheru Touch + EN Word Fixes
===============================================================================
Generates 76 primary clips across 3 sets in ONE clean Maya 2 Native session:
  - Set A (66 clips): behavior/{sheru,meethi_madam,scientist}/{hi,en}/*.mp3
  - Set B  (6 clips): v/sheru/{hi,en}/touch_sheru_{nose,head,body}_{hi,en}.mp3
  - Set C  (4 clips): fixes/en_opt_*.mp3 (English carrier-phrase fixes for Sun & Cup,
                      plus 4 full carrier backups in fixes/carrier_raw/*_carrier.mp3)

Voice Lock:
  - sheru        -> Ritvik
  - meethi_madam -> Ahana
  - scientist    -> Satvik

Mastering:
  loudnorm=I=-14:TP=-1.5:LRA=11,
  aresample=96000,alimiter=limit=0.891:level=disabled,aresample=24000,
  afade=t=in:st=0:d=0.008,
  areverse,afade=t=in:st=0:d=0.030,areverse,
  apad=pad_dur=0.080
  -> mono 24 kHz, 64 kbps MP3

Output ZIP: 2027-01-01_behavior_and_fixes.zip
Note: Auto-download lives in Cell 5 of behavior_and_fixes_colab.ipynb (IPython kernel),
      NOT inside this subprocess script!

Local dry-check (no GPU / pip required):
  python tools/run_behavior_fixes_colab.py --dry-check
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

BATCH_ID = "2027-01-01_behavior_and_fixes_colab"
ZIP_NAME = "2027-01-01_behavior_and_fixes.zip"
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
SEEDS_DIRECT = [101, 202, 303, 404, 505, 606]
SEEDS_CARRIER = [101, 202, 303, 404, 505, 606, 707, 808, 909, 1010]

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
    "meethi_madam": "Ahana",
    "scientist": "Satvik",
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

EMBEDDED_SPEC_PATH = Path("tools/batches/2027-01-01_behavior_and_fixes_colab.json")
EMBEDDED_CLIPS_JSON = r"""[
  {
    "id": "beh_sheru_hi_hint_look_1",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "key": "hint_look",
    "variant": 1,
    "outFile": "behavior/sheru/hi/hint_look_1.mp3",
    "synthesisMode": "direct",
    "text": "चश्मा नीचे… एक बार और ध्यान से देखो।"
  },
  {
    "id": "beh_sheru_hi_hint_look_2",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "key": "hint_look",
    "variant": 2,
    "outFile": "behavior/sheru/hi/hint_look_2.mp3",
    "synthesisMode": "direct",
    "text": "आराम से। शेर भी पहले देखता है, फिर छलाँग लगाता है।"
  },
  {
    "id": "beh_sheru_hi_hint_together_1",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "key": "hint_together",
    "variant": 1,
    "outFile": "behavior/sheru/hi/hint_together_1.mp3",
    "synthesisMode": "direct",
    "text": "चलो, इसे साथ में सोचते हैं।"
  },
  {
    "id": "beh_sheru_hi_hint_together_2",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "key": "hint_together",
    "variant": 2,
    "outFile": "behavior/sheru/hi/hint_together_2.mp3",
    "synthesisMode": "direct",
    "text": "शेरू साथ है। धीरे-धीरे करते हैं।"
  },
  {
    "id": "beh_sheru_hi_one_extra",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "key": "one_extra",
    "variant": 1,
    "outFile": "behavior/sheru/hi/one_extra.mp3",
    "synthesisMode": "direct",
    "text": "बहुत पास! बस एक ज़्यादा हो गया।"
  },
  {
    "id": "beh_sheru_hi_one_short",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "key": "one_short",
    "variant": 1,
    "outFile": "behavior/sheru/hi/one_short.mp3",
    "synthesisMode": "direct",
    "text": "बहुत पास! बस एक और चाहिए।"
  },
  {
    "id": "beh_sheru_hi_memory_win_1",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "key": "memory_win",
    "variant": 1,
    "outFile": "behavior/sheru/hi/memory_win_1.mp3",
    "synthesisMode": "direct",
    "text": "पिछली बार ये मुश्किल था। आज तो कमाल कर दिया!"
  },
  {
    "id": "beh_sheru_hi_memory_win_2",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "key": "memory_win",
    "variant": 2,
    "outFile": "behavior/sheru/hi/memory_win_2.mp3",
    "synthesisMode": "direct",
    "text": "वाह! जो कल अटका था, आज पकड़ में आ गया।"
  },
  {
    "id": "beh_sheru_hi_memory_retry",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "key": "memory_retry",
    "variant": 1,
    "outFile": "behavior/sheru/hi/memory_retry.mp3",
    "synthesisMode": "direct",
    "text": "ये वाला याद है? चलो, एक और कोशिश करते हैं।"
  },
  {
    "id": "beh_sheru_hi_interrupt_ack_1",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "key": "interrupt_ack",
    "variant": 1,
    "outFile": "behavior/sheru/hi/interrupt_ack_1.mp3",
    "synthesisMode": "direct",
    "text": "जी, बोलो! मैं रुक गया।"
  },
  {
    "id": "beh_sheru_hi_interrupt_ack_2",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "key": "interrupt_ack",
    "variant": 2,
    "outFile": "behavior/sheru/hi/interrupt_ack_2.mp3",
    "synthesisMode": "direct",
    "text": "अरे, पकड़ लिया! चलो, आगे बढ़ते हैं।"
  },
  {
    "id": "beh_sheru_en_hint_look_1",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "key": "hint_look",
    "variant": 1,
    "outFile": "behavior/sheru/en/hint_look_1.mp3",
    "synthesisMode": "direct",
    "text": "Shades down. Take one more careful look."
  },
  {
    "id": "beh_sheru_en_hint_look_2",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "key": "hint_look",
    "variant": 2,
    "outFile": "behavior/sheru/en/hint_look_2.mp3",
    "synthesisMode": "direct",
    "text": "Easy does it. A lion looks first, then leaps."
  },
  {
    "id": "beh_sheru_en_hint_together_1",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "key": "hint_together",
    "variant": 1,
    "outFile": "behavior/sheru/en/hint_together_1.mp3",
    "synthesisMode": "direct",
    "text": "Let's think about this one together."
  },
  {
    "id": "beh_sheru_en_hint_together_2",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "key": "hint_together",
    "variant": 2,
    "outFile": "behavior/sheru/en/hint_together_2.mp3",
    "synthesisMode": "direct",
    "text": "Sheru is with you. We'll go slowly."
  },
  {
    "id": "beh_sheru_en_one_extra",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "key": "one_extra",
    "variant": 1,
    "outFile": "behavior/sheru/en/one_extra.mp3",
    "synthesisMode": "direct",
    "text": "So close! Just one too many."
  },
  {
    "id": "beh_sheru_en_one_short",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "key": "one_short",
    "variant": 1,
    "outFile": "behavior/sheru/en/one_short.mp3",
    "synthesisMode": "direct",
    "text": "So close! We need just one more."
  },
  {
    "id": "beh_sheru_en_memory_win_1",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "key": "memory_win",
    "variant": 1,
    "outFile": "behavior/sheru/en/memory_win_1.mp3",
    "synthesisMode": "direct",
    "text": "This one was tricky last time. Look at you now!"
  },
  {
    "id": "beh_sheru_en_memory_win_2",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "key": "memory_win",
    "variant": 2,
    "outFile": "behavior/sheru/en/memory_win_2.mp3",
    "synthesisMode": "direct",
    "text": "Wow! It was hard before, and today you got it."
  },
  {
    "id": "beh_sheru_en_memory_retry",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "key": "memory_retry",
    "variant": 1,
    "outFile": "behavior/sheru/en/memory_retry.mp3",
    "synthesisMode": "direct",
    "text": "Remember this one? Let's give it another go."
  },
  {
    "id": "beh_sheru_en_interrupt_ack_1",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "key": "interrupt_ack",
    "variant": 1,
    "outFile": "behavior/sheru/en/interrupt_ack_1.mp3",
    "synthesisMode": "direct",
    "text": "Yes, tell me! I've stopped."
  },
  {
    "id": "beh_sheru_en_interrupt_ack_2",
    "set": "A_behavior",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "key": "interrupt_ack",
    "variant": 2,
    "outFile": "behavior/sheru/en/interrupt_ack_2.mp3",
    "synthesisMode": "direct",
    "text": "Oh, you caught me! Let's carry on."
  },
  {
    "id": "beh_meethi_madam_hi_hint_look_1",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "hi",
    "key": "hint_look",
    "variant": 1,
    "outFile": "behavior/meethi_madam/hi/hint_look_1.mp3",
    "synthesisMode": "direct",
    "text": "कोई जल्दी नहीं। एक बार प्यार से फिर देखो।"
  },
  {
    "id": "beh_meethi_madam_hi_hint_look_2",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "hi",
    "key": "hint_look",
    "variant": 2,
    "outFile": "behavior/meethi_madam/hi/hint_look_2.mp3",
    "synthesisMode": "direct",
    "text": "ध्यान से देखो, आप कर सकते हो।"
  },
  {
    "id": "beh_meethi_madam_hi_hint_together_1",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "hi",
    "key": "hint_together",
    "variant": 1,
    "outFile": "behavior/meethi_madam/hi/hint_together_1.mp3",
    "synthesisMode": "direct",
    "text": "चलो, हम दोनों मिलकर सोचते हैं।"
  },
  {
    "id": "beh_meethi_madam_hi_hint_together_2",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "hi",
    "key": "hint_together",
    "variant": 2,
    "outFile": "behavior/meethi_madam/hi/hint_together_2.mp3",
    "synthesisMode": "direct",
    "text": "मैं साथ हूँ। धीरे-धीरे करते हैं।"
  },
  {
    "id": "beh_meethi_madam_hi_one_extra",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "hi",
    "key": "one_extra",
    "variant": 1,
    "outFile": "behavior/meethi_madam/hi/one_extra.mp3",
    "synthesisMode": "direct",
    "text": "बहुत अच्छी कोशिश! बस एक ज़्यादा हो गया।"
  },
  {
    "id": "beh_meethi_madam_hi_one_short",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "hi",
    "key": "one_short",
    "variant": 1,
    "outFile": "behavior/meethi_madam/hi/one_short.mp3",
    "synthesisMode": "direct",
    "text": "बहुत अच्छी कोशिश! बस एक और चाहिए।"
  },
  {
    "id": "beh_meethi_madam_hi_memory_win_1",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "hi",
    "key": "memory_win",
    "variant": 1,
    "outFile": "behavior/meethi_madam/hi/memory_win_1.mp3",
    "synthesisMode": "direct",
    "text": "पिछली बार ये कठिन लगा था। आज आपने कर दिखाया!"
  },
  {
    "id": "beh_meethi_madam_hi_memory_win_2",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "hi",
    "key": "memory_win",
    "variant": 2,
    "outFile": "behavior/meethi_madam/hi/memory_win_2.mp3",
    "synthesisMode": "direct",
    "text": "अरे वाह! आपकी मेहनत रंग लाई।"
  },
  {
    "id": "beh_meethi_madam_hi_memory_retry",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "hi",
    "key": "memory_retry",
    "variant": 1,
    "outFile": "behavior/meethi_madam/hi/memory_retry.mp3",
    "synthesisMode": "direct",
    "text": "ये सवाल याद है? आइए, फिर से कोशिश करें।"
  },
  {
    "id": "beh_meethi_madam_hi_interrupt_ack_1",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "hi",
    "key": "interrupt_ack",
    "variant": 1,
    "outFile": "behavior/meethi_madam/hi/interrupt_ack_1.mp3",
    "synthesisMode": "direct",
    "text": "हाँ बेटा, मैं सुन रही हूँ।"
  },
  {
    "id": "beh_meethi_madam_hi_interrupt_ack_2",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "hi",
    "key": "interrupt_ack",
    "variant": 2,
    "outFile": "behavior/meethi_madam/hi/interrupt_ack_2.mp3",
    "synthesisMode": "direct",
    "text": "ठीक है, आगे चलते हैं।"
  },
  {
    "id": "beh_meethi_madam_en_hint_look_1",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "en",
    "key": "hint_look",
    "variant": 1,
    "outFile": "behavior/meethi_madam/en/hint_look_1.mp3",
    "synthesisMode": "direct",
    "text": "No hurry at all. Have another gentle look."
  },
  {
    "id": "beh_meethi_madam_en_hint_look_2",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "en",
    "key": "hint_look",
    "variant": 2,
    "outFile": "behavior/meethi_madam/en/hint_look_2.mp3",
    "synthesisMode": "direct",
    "text": "Look carefully. You can do this."
  },
  {
    "id": "beh_meethi_madam_en_hint_together_1",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "en",
    "key": "hint_together",
    "variant": 1,
    "outFile": "behavior/meethi_madam/en/hint_together_1.mp3",
    "synthesisMode": "direct",
    "text": "Let's think about it, you and me."
  },
  {
    "id": "beh_meethi_madam_en_hint_together_2",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "en",
    "key": "hint_together",
    "variant": 2,
    "outFile": "behavior/meethi_madam/en/hint_together_2.mp3",
    "synthesisMode": "direct",
    "text": "I'm right here. We'll take it slowly."
  },
  {
    "id": "beh_meethi_madam_en_one_extra",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "en",
    "key": "one_extra",
    "variant": 1,
    "outFile": "behavior/meethi_madam/en/one_extra.mp3",
    "synthesisMode": "direct",
    "text": "Lovely try! That's just one too many."
  },
  {
    "id": "beh_meethi_madam_en_one_short",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "en",
    "key": "one_short",
    "variant": 1,
    "outFile": "behavior/meethi_madam/en/one_short.mp3",
    "synthesisMode": "direct",
    "text": "Lovely try! We need just one more."
  },
  {
    "id": "beh_meethi_madam_en_memory_win_1",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "en",
    "key": "memory_win",
    "variant": 1,
    "outFile": "behavior/meethi_madam/en/memory_win_1.mp3",
    "synthesisMode": "direct",
    "text": "This felt hard last time. Today you did it!"
  },
  {
    "id": "beh_meethi_madam_en_memory_win_2",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "en",
    "key": "memory_win",
    "variant": 2,
    "outFile": "behavior/meethi_madam/en/memory_win_2.mp3",
    "synthesisMode": "direct",
    "text": "Oh, wonderful! All that practice worked."
  },
  {
    "id": "beh_meethi_madam_en_memory_retry",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "en",
    "key": "memory_retry",
    "variant": 1,
    "outFile": "behavior/meethi_madam/en/memory_retry.mp3",
    "synthesisMode": "direct",
    "text": "Remember this question? Let's try it again."
  },
  {
    "id": "beh_meethi_madam_en_interrupt_ack_1",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "en",
    "key": "interrupt_ack",
    "variant": 1,
    "outFile": "behavior/meethi_madam/en/interrupt_ack_1.mp3",
    "synthesisMode": "direct",
    "text": "Yes, dear, I'm listening."
  },
  {
    "id": "beh_meethi_madam_en_interrupt_ack_2",
    "set": "A_behavior",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "en",
    "key": "interrupt_ack",
    "variant": 2,
    "outFile": "behavior/meethi_madam/en/interrupt_ack_2.mp3",
    "synthesisMode": "direct",
    "text": "All right, let's move along."
  },
  {
    "id": "beh_scientist_hi_hint_look_1",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "hi",
    "key": "hint_look",
    "variant": 1,
    "outFile": "behavior/scientist/hi/hint_look_1.mp3",
    "synthesisMode": "direct",
    "text": "रुको, रुको! एक बार और जाँच करते हैं।"
  },
  {
    "id": "beh_scientist_hi_hint_look_2",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "hi",
    "key": "hint_look",
    "variant": 2,
    "outFile": "behavior/scientist/hi/hint_look_2.mp3",
    "synthesisMode": "direct",
    "text": "वैज्ञानिक पहले ध्यान से देखते हैं। तुम भी देखो!"
  },
  {
    "id": "beh_scientist_hi_hint_together_1",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "hi",
    "key": "hint_together",
    "variant": 1,
    "outFile": "behavior/scientist/hi/hint_together_1.mp3",
    "synthesisMode": "direct",
    "text": "चलो, मिलकर एक प्रयोग करते हैं!"
  },
  {
    "id": "beh_scientist_hi_hint_together_2",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "hi",
    "key": "hint_together",
    "variant": 2,
    "outFile": "behavior/scientist/hi/hint_together_2.mp3",
    "synthesisMode": "direct",
    "text": "मेरी लैब में हम साथ-साथ सोचते हैं।"
  },
  {
    "id": "beh_scientist_hi_one_extra",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "hi",
    "key": "one_extra",
    "variant": 1,
    "outFile": "behavior/scientist/hi/one_extra.mp3",
    "synthesisMode": "direct",
    "text": "अरे, बस एक ज़्यादा! प्रयोग लगभग सफल।"
  },
  {
    "id": "beh_scientist_hi_one_short",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "hi",
    "key": "one_short",
    "variant": 1,
    "outFile": "behavior/scientist/hi/one_short.mp3",
    "synthesisMode": "direct",
    "text": "अरे, बस एक कम! एक और जोड़कर देखो।"
  },
  {
    "id": "beh_scientist_hi_memory_win_1",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "hi",
    "key": "memory_win",
    "variant": 1,
    "outFile": "behavior/scientist/hi/memory_win_1.mp3",
    "synthesisMode": "direct",
    "text": "पिछली बार ये पहेली थी। आज तुमने सुलझा दी!"
  },
  {
    "id": "beh_scientist_hi_memory_win_2",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "hi",
    "key": "memory_win",
    "variant": 2,
    "outFile": "behavior/scientist/hi/memory_win_2.mp3",
    "synthesisMode": "direct",
    "text": "एंटीना चमक उठा! आज ये सही हो गया।"
  },
  {
    "id": "beh_scientist_hi_memory_retry",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "hi",
    "key": "memory_retry",
    "variant": 1,
    "outFile": "behavior/scientist/hi/memory_retry.mp3",
    "synthesisMode": "direct",
    "text": "ये प्रयोग याद है? चलो दोबारा करते हैं!"
  },
  {
    "id": "beh_scientist_hi_interrupt_ack_1",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "hi",
    "key": "interrupt_ack",
    "variant": 1,
    "outFile": "behavior/scientist/hi/interrupt_ack_1.mp3",
    "synthesisMode": "direct",
    "text": "हाँ-हाँ, बताओ!"
  },
  {
    "id": "beh_scientist_hi_interrupt_ack_2",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "hi",
    "key": "interrupt_ack",
    "variant": 2,
    "outFile": "behavior/scientist/hi/interrupt_ack_2.mp3",
    "synthesisMode": "direct",
    "text": "ठीक है! अगला प्रयोग!"
  },
  {
    "id": "beh_scientist_en_hint_look_1",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "en",
    "key": "hint_look",
    "variant": 1,
    "outFile": "behavior/scientist/en/hint_look_1.mp3",
    "synthesisMode": "direct",
    "text": "Hold on! Let's check that once more."
  },
  {
    "id": "beh_scientist_en_hint_look_2",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "en",
    "key": "hint_look",
    "variant": 2,
    "outFile": "behavior/scientist/en/hint_look_2.mp3",
    "synthesisMode": "direct",
    "text": "Scientists look closely first. Your turn!"
  },
  {
    "id": "beh_scientist_en_hint_together_1",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "en",
    "key": "hint_together",
    "variant": 1,
    "outFile": "behavior/scientist/en/hint_together_1.mp3",
    "synthesisMode": "direct",
    "text": "Let's run a little experiment together!"
  },
  {
    "id": "beh_scientist_en_hint_together_2",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "en",
    "key": "hint_together",
    "variant": 2,
    "outFile": "behavior/scientist/en/hint_together_2.mp3",
    "synthesisMode": "direct",
    "text": "In my lab, we think as a team."
  },
  {
    "id": "beh_scientist_en_one_extra",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "en",
    "key": "one_extra",
    "variant": 1,
    "outFile": "behavior/scientist/en/one_extra.mp3",
    "synthesisMode": "direct",
    "text": "Oh, just one too many! Almost there."
  },
  {
    "id": "beh_scientist_en_one_short",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "en",
    "key": "one_short",
    "variant": 1,
    "outFile": "behavior/scientist/en/one_short.mp3",
    "synthesisMode": "direct",
    "text": "Oh, just one short! Try adding one more."
  },
  {
    "id": "beh_scientist_en_memory_win_1",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "en",
    "key": "memory_win",
    "variant": 1,
    "outFile": "behavior/scientist/en/memory_win_1.mp3",
    "synthesisMode": "direct",
    "text": "This was a puzzle last time. Today you solved it!"
  },
  {
    "id": "beh_scientist_en_memory_win_2",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "en",
    "key": "memory_win",
    "variant": 2,
    "outFile": "behavior/scientist/en/memory_win_2.mp3",
    "synthesisMode": "direct",
    "text": "My antenna is glowing! You got it today."
  },
  {
    "id": "beh_scientist_en_memory_retry",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "en",
    "key": "memory_retry",
    "variant": 1,
    "outFile": "behavior/scientist/en/memory_retry.mp3",
    "synthesisMode": "direct",
    "text": "Remember this experiment? Let's try it again!"
  },
  {
    "id": "beh_scientist_en_interrupt_ack_1",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "en",
    "key": "interrupt_ack",
    "variant": 1,
    "outFile": "behavior/scientist/en/interrupt_ack_1.mp3",
    "synthesisMode": "direct",
    "text": "Yes, yes, go ahead!"
  },
  {
    "id": "beh_scientist_en_interrupt_ack_2",
    "set": "A_behavior",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "en",
    "key": "interrupt_ack",
    "variant": 2,
    "outFile": "behavior/scientist/en/interrupt_ack_2.mp3",
    "synthesisMode": "direct",
    "text": "Right! Next experiment!"
  },
  {
    "id": "touch_sheru_nose_hi",
    "set": "B_sheru_touch",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "key": "touch_sheru_nose_hi",
    "outFile": "v/sheru/hi/touch_sheru_nose_hi.mp3",
    "synthesisMode": "direct",
    "text": "अरे! मेरी नाक मत दबाओ, कहीं ग़लती से म्याऊँ निकल गया तो? चलो सवाल हल करते हैं!"
  },
  {
    "id": "touch_sheru_nose_en",
    "set": "B_sheru_touch",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "key": "touch_sheru_nose_en",
    "outFile": "v/sheru/en/touch_sheru_nose_en.mp3",
    "synthesisMode": "direct",
    "text": "Hey! Don't boop my nose, or I might let out a meow by mistake! Let's solve the quiz!"
  },
  {
    "id": "touch_sheru_head_hi",
    "set": "B_sheru_touch",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "key": "touch_sheru_head_hi",
    "outFile": "v/sheru/hi/touch_sheru_head_hi.mp3",
    "synthesisMode": "direct",
    "text": "वाह! मेरे बाल सही कर दिए और चश्मा भी चमका दिया! अब दिमाग़ की दहाड़ दिखाओ!"
  },
  {
    "id": "touch_sheru_head_en",
    "set": "B_sheru_touch",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "key": "touch_sheru_head_en",
    "outFile": "v/sheru/en/touch_sheru_head_en.mp3",
    "synthesisMode": "direct",
    "text": "Hey, you fixed my mane and shined my shades! Now show me that lion-level brain!"
  },
  {
    "id": "touch_sheru_body_hi",
    "set": "B_sheru_touch",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "hi",
    "key": "touch_sheru_body_hi",
    "outFile": "v/sheru/hi/touch_sheru_body_hi.mp3",
    "synthesisMode": "direct",
    "text": "हा-हा! मुझे गुदगुदी मत करो दोस्त, वरना शेर नाच पड़ेगा! चलो अगला सवाल देखते हैं!"
  },
  {
    "id": "touch_sheru_body_en",
    "set": "B_sheru_touch",
    "teacher": "sheru",
    "voice": "Ritvik",
    "lang": "en",
    "key": "touch_sheru_body_en",
    "outFile": "v/sheru/en/touch_sheru_body_en.mp3",
    "synthesisMode": "direct",
    "text": "Ha-ha! Don't tickle me, friend, or this lion will start dancing! Ready for the next question?"
  },
  {
    "id": "en_opt_m_ebd556e6df",
    "set": "C_en_word_fixes",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "en",
    "key": "en_opt_m_ebd556e6df",
    "outFile": "fixes/en_opt_m_ebd556e6df.mp3",
    "carrierRawFile": "fixes/carrier_raw/en_opt_m_ebd556e6df_carrier.mp3",
    "synthesisMode": "carrierPhrase",
    "text": "Sun",
    "ttsPrompt": "In the morning sky, we see the bright, sun.",
    "carrierHint": "Previously misread bare 'Sun' as Hindi 'सुन'. Trim to final word 'sun'; full carrier sentence also saved in carrierRawFile."
  },
  {
    "id": "en_opt_m_f3f58ee455",
    "set": "C_en_word_fixes",
    "teacher": "scientist",
    "voice": "Satvik",
    "lang": "en",
    "key": "en_opt_m_f3f58ee455",
    "outFile": "fixes/en_opt_m_f3f58ee455.mp3",
    "carrierRawFile": "fixes/carrier_raw/en_opt_m_f3f58ee455_carrier.mp3",
    "synthesisMode": "carrierPhrase",
    "text": "Cup",
    "ttsPrompt": "I drink warm milk from a clean, cup.",
    "carrierHint": "Previously misread bare 'Cup' as Hindi 'कप'. Trim to final word 'cup'; full carrier sentence also saved in carrierRawFile."
  },
  {
    "id": "en_opt_ebd556e6df",
    "set": "C_en_word_fixes",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "en",
    "key": "en_opt_ebd556e6df",
    "outFile": "fixes/en_opt_ebd556e6df.mp3",
    "carrierRawFile": "fixes/carrier_raw/en_opt_ebd556e6df_carrier.mp3",
    "synthesisMode": "carrierPhrase",
    "text": "Sun",
    "ttsPrompt": "In the morning sky, we see the bright, sun.",
    "carrierHint": "Previously misread bare 'Sun' as 'सनी'. Trim to final word 'sun'; full carrier sentence also saved in carrierRawFile."
  },
  {
    "id": "en_opt_f3f58ee455",
    "set": "C_en_word_fixes",
    "teacher": "meethi_madam",
    "voice": "Ahana",
    "lang": "en",
    "key": "en_opt_f3f58ee455",
    "outFile": "fixes/en_opt_f3f58ee455.mp3",
    "carrierRawFile": "fixes/carrier_raw/en_opt_f3f58ee455_carrier.mp3",
    "synthesisMode": "carrierPhrase",
    "text": "Cup",
    "ttsPrompt": "I drink warm milk from a clean, cup.",
    "carrierHint": "Previously misread bare 'Cup' as 'कपप'. Trim to final word 'cup'; full carrier sentence also saved in carrierRawFile."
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


def clip_signature(item: dict) -> str:
    prompt = (item.get("ttsPrompt") or item["text"]).strip()
    mode = item.get("synthesisMode", "direct")
    payload = (
        f"{MODEL_REPO}|{MODEL_REVISION}|{item['voice']}|{item['lang']}|"
        f"{mode}|{FFMPEG_MASTER_FILTER}|{prompt}"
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
                print(f"WARN: Drive mount skipped ({exc}); using /content/behavior_and_fixes", flush=True)
        if mount_drive and (drive_root / "MyDrive").is_dir():
            base = drive_root / "MyDrive" / "teacher_app_audio" / "behavior_and_fixes"
            return "colab-drive", base, Path("/content") / ZIP_NAME
        return "colab-local", Path("/content/behavior_and_fixes"), Path("/content") / ZIP_NAME
    base = Path.cwd() / "audio-staging" / "behavior_and_fixes"
    return "local", base, base / ZIP_NAME


def load_clips(spec_arg: Optional[str]) -> tuple[list[dict], str]:
    candidates: list[Path] = []
    if spec_arg:
        candidates.append(Path(spec_arg))
    if "__file__" in globals():
        here = Path(__file__).resolve().parent
        candidates.append(here / "batches" / "2027-01-01_behavior_and_fixes_colab.json")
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
        if mode == "carrierPhrase" and not c.get("ttsPrompt"):
            errors.append(f"carrierPhrase clip {cid} missing ttsPrompt")

        # Validate touch key shard routing (Set B)
        if set_name == "B_sheru_touch":
            is_en_id = cid.startswith("en_") or cid.endswith("_en")
            if (lang == "en" and not is_en_id) or (lang == "hi" and is_en_id):
                errors.append(f"Touch shard naming violation: {cid} lang={lang}")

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
    p = argparse.ArgumentParser(description="Google Colab T4 runner for Batch #2 (behavior + Sheru touch + EN fixes)")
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

    print("=== Batch #2: Behavior + Sheru Touch + EN Word Fixes ===", flush=True)
    print(f"Source  : {source}", flush=True)
    print(f"Clips   : {len(clips)} total | byLang={summary['byLang']}", flush=True)
    print(f"Sets    : {summary['bySet']}", flush=True)
    print(f"Voices  : {summary['byVoice']}", flush=True)
    print(f"Filter  : {FFMPEG_MASTER_FILTER}", flush=True)
    print(f"ZIP Out : {ZIP_NAME}", flush=True)

    if args.dry_check:
        print("DRY-CHECK PASSED: spec, voice locks, paths, carrier prompts, and kid-safety OK.", flush=True)
        return

    if not is_colab() and os.environ.get("FORCE_PIP_INSTALL") != "1":
        print(
            "\nNot running on Google Colab GPU. Use --dry-check locally, or run inside Colab T4.",
            flush=True,
        )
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

    def rms_db(arr: np.ndarray) -> float:
        if len(arr) == 0:
            return -120.0
        val = float(np.sqrt(np.mean(np.square(arr.astype(np.float64)))))
        return 20.0 * float(np.log10(max(val, 1e-9)))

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

    def isolate_final_word(y: np.ndarray) -> tuple[Optional[np.ndarray], float]:
        """
        Locate the quietest pause trough right before the final word in a short English
        carrier sentence (searching 0.18s..1.25s back from the end).
        Returns (isolated_segment_or_None, best_trough_db).
        """
        win = int(0.02 * SR)
        hop = int(0.01 * SR)
        if len(y) < int(0.9 * SR):
            return None, 0.0

        energies = [rms_db(y[s : s + win]) for s in range(0, max(1, len(y) - win), hop)]
        # Search for silence trough strictly before the final word
        lo = max(int(0.45 * len(energies)), len(energies) - int(1.25 / 0.01))
        hi = max(lo + 1, len(energies) - int(0.22 / 0.01))
        window = list(range(lo, hi))
        if not window:
            return None, 0.0

        quiet_idxs = [i for i in window if energies[i] < -34.0]
        if not quiet_idxs:
            return None, min(energies[i] for i in window)

        best_idx = max(quiet_idxs)  # rightmost quiet trough right before final word
        cut_sample = max(0, best_idx * hop - int(0.02 * SR))
        seg = y[cut_sample:].copy()
        dur = len(seg) / SR
        if 0.22 <= dur <= 1.25:
            return seg, energies[best_idx]
        return None, energies[best_idx]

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
        print("All 76 clips already checkpointed! Skipping GPU load.", flush=True)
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
                    tail_db = rms_db(y[-int(0.03 * SR) :])

                    if mode == "carrierPhrase":
                        iso, _ = isolate_final_word(y)
                        ok = tail_db < TAIL_CLIP_DB_THRESHOLD and iso is not None
                        if ok:
                            best_full, best_iso, best_tail_db, best_seed = y, iso, tail_db, seed
                            passed_qa = True
                            break
                        if best_full is None or (iso is not None and best_iso is None) or tail_db < best_tail_db:
                            best_full, best_iso, best_tail_db, best_seed = y, iso, tail_db, seed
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
                    raw_rel = item.get("carrierRawFile")
                    if raw_rel:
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
                                "reason": "no_clean_pre_word_pause_saved_full_carrier",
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
                    "key": item["key"],
                    "text": item["text"],
                    "ttsPrompt": prompt,
                    "synthesisMode": mode,
                    "trimStatus": trim_status,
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
                print(
                    f"  {tag:<22} [{idx}/{len(pending)}] {item['outFile']} "
                    f"({dur_sec:.2f}s, {out_mp3.stat().st_size}B)",
                    flush=True,
                )
        finally:
            if hasattr(tts, "close"):
                tts.close()

    # Build manifest_report.json
    ready_items = [checkpoint[c["id"]] for c in clips if c["id"] in checkpoint and (work_dir / c["outFile"]).is_file()]
    report = {
        "batchId": BATCH_ID,
        "zipName": ZIP_NAME,
        "model": MODEL_REPO,
        "modelRevision": MODEL_REVISION,
        "ffmpegFilter": FFMPEG_MASTER_FILTER,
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

    # Package ZIP preserving exact behavior/, v/sheru/, and fixes/ directory layout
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

    print("\n================ BATCH #2 FINAL REPORT ================", flush=True)
    print(f"READY : {len(ready_items)}/{len(clips)} (generated={generated}, resumed={skipped}, review={len(manual_review)})", flush=True)
    print(f"ZIP   : {zip_path} ({zip_path.stat().st_size} bytes)", flush=True)
    print("Run the NEXT notebook cell (Cell 5) to download the ZIP via Colab.", flush=True)
    print("=======================================================", flush=True)


if __name__ == "__main__":
    main()
