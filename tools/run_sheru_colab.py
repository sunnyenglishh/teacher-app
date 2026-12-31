#!/usr/bin/env python3
"""
Google Colab T4 Runner — Sheru Sir (`sheru`) Bilingual Audio Batch (HI + EN)
=============================================================================
Generates Sheru Sir's distinct Maya 2 Native voice pack (default voice: Ritvik)
with click-free mastering, resumable per-clip checkpointing, and auto-zip download.

Target platform : Google Colab (Runtime -> Change runtime type -> T4 GPU)
Model           : maya-research/maya2-native (max_seats=1, no fallback engine)
Voice           : Ritvik (in MAYA2_VOICE_CATALOG & data/voice_profiles.json; distinct from Satvik)
Clips           : 52 total (26 Hindi -> v/sheru/hi/, 26 English -> v/sheru/en/)
Mastering       : -14 LUFS loudnorm, 8ms fade-in, 30ms fade-out, 80ms trailing silence pad,
                  mono 24kHz 64kbps MP3
Output ZIP      : 2026-12-31_sheru_sir_ritvik_hi_en.zip

How to run on Google Colab:
  1. Upload `tools/sheru_sir_colab_batch.ipynb` (OR paste this script into a Colab cell).
  2. Set Runtime -> Change runtime type -> T4 GPU.
  3. Run all cells — progress checkpoints after every clip; ZIP downloads automatically.

Local dry check (no GPU / pip required):
  python tools/run_sheru_colab.py --dry-check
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

BATCH_ID = "2026-12-31_sheru_lion_hi_en_colab"
SPEAKER = "sheru"
DEFAULT_VOICE = "Ritvik"
MODEL_REPO = "maya-research/maya2-native"
MODEL_REVISION = os.environ.get("MAYA2_REVISION", "main")
MAYA3_GIT_SPEC = "maya3[server] @ git+https://github.com/MayaResearch/maya2-native"

SR = 24000
MP3_BITRATE = "64k"
FADE_IN_SEC = 0.008
FADE_OUT_SEC = 0.030
TAIL_PAD_SEC = 0.080
TAIL_CLIP_DB_THRESHOLD = -35.0
SEEDS = [101, 202, 303, 404, 505, 606]

# Anti-click mastering filter chain:
#   1) -14 LUFS loudness normalization (before trailing silence pad)
#   2) 8 ms fade-in to kill start pops
#   3) 30 ms fade-out on actual tail via reverse -> fade-in -> reverse
#   4) 80 ms trailing pure silence pad so Web Audio / HTMLAudio never cuts off or pops ("टुक!")
FFMPEG_MASTER_FILTER = (
    f"loudnorm=I=-14:TP=-1.5:LRA=11,"
    f"afade=t=in:st=0:d={FADE_IN_SEC:.3f},"
    f"areverse,afade=t=in:st=0:d={FADE_OUT_SEC:.3f},areverse,"
    f"apad=pad_dur={TAIL_PAD_SEC:.3f}"
)

ZIP_NAME_TEMPLATE = "2026-12-31_sheru_sir_{voice_lower}_hi_en.zip"

ALLOWED_MALE_VOICES = {
    "Ritvik",
    "Abhay",
    "Akshat",
    "Siddhant",
    "Nakul",
    "Satvik",
    "Vasant",
    "Anirban",
    "Sreekar",
    "Shaunak",
}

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

# Embedded standalone fallback copy of tools/batches/2026-12-31_sheru_lion_hi_en_colab.json
# so this script runs cleanly even when pasted directly into a Colab cell without uploading files.
EMBEDDED_SPEC_PATH = Path("tools/batches/2026-12-31_sheru_lion_hi_en_colab.json")
EMBEDDED_CLIPS_JSON = r"""
[
  {"id": "sheru_welcome_1", "lang": "hi", "speaker": "sheru", "category": "welcome", "type": "sentence", "text": "साइड हो जाओ सवालों, शेरू आ गया! नमस्ते दोस्त, मैं हूँ शेरू सर, तुम्हारा नया सीखने वाला साथी!"},
  {"id": "en_sheru_welcome", "lang": "en", "speaker": "sheru", "category": "welcome", "type": "sentence", "text": "Make way, questions! Sheru is here! Hi friend, I am Sheru Sir, your new learning buddy!"},
  {"id": "pick_sheru_hi", "lang": "hi", "speaker": "sheru", "category": "pick", "type": "sentence", "text": "वाह! तुमने शेर को चुना? क्या कमाल की पसंद है! चलो, दिमाग़ की दहाड़ शुरू करें!"},
  {"id": "pick_sheru_en", "lang": "en", "speaker": "sheru", "category": "pick", "type": "sentence", "text": "You picked the lion? Excellent choice! Let's make those brains roar!"},
  {"id": "sheru_correct_1", "lang": "hi", "speaker": "sheru", "category": "correct", "type": "sentence", "text": "धड़ाम-धूम, दिमाग़ बूम! बिल्कुल सही!"},
  {"id": "sheru_correct_2", "lang": "hi", "speaker": "sheru", "category": "correct", "type": "sentence", "text": "वाह! ये तो शेर वाली सोच है! पंजा मिलाओ!"},
  {"id": "sheru_correct_3", "lang": "hi", "speaker": "sheru", "category": "correct", "type": "sentence", "text": "बिल्कुल सही! मेरा चश्मा उड़ गया!"},
  {"id": "en_sheru_ok_1", "lang": "en", "speaker": "sheru", "category": "correct", "type": "sentence", "text": "Ka-boom, brain zoom! Spot on!"},
  {"id": "en_sheru_ok_2", "lang": "en", "speaker": "sheru", "category": "correct", "type": "sentence", "text": "Wow, that is lion-level thinking! Paw five!"},
  {"id": "en_sheru_ok_3", "lang": "en", "speaker": "sheru", "category": "correct", "type": "sentence", "text": "Spot on! You blew my shades right off!"},
  {"id": "sheru_wrong_1", "lang": "hi", "speaker": "sheru", "category": "wrong", "type": "sentence", "text": "एक और ट्राय, शेर वाला ट्राय! तुम कर सकते हो!"},
  {"id": "sheru_wrong_2", "lang": "hi", "speaker": "sheru", "category": "wrong", "type": "sentence", "text": "कोई बात नहीं, ग़लती से ही रास्ता दिखता है। फिर से देखो!"},
  {"id": "sheru_wrong_3", "lang": "hi", "speaker": "sheru", "category": "wrong", "type": "sentence", "text": "ये वाला सवाल थोड़ा चालाक है! चलो साथ मिलकर हल करते हैं!"},
  {"id": "en_sheru_wrong_1", "lang": "en", "speaker": "sheru", "category": "wrong", "type": "sentence", "text": "One more try, lion style! You have got this!"},
  {"id": "en_sheru_wrong_2", "lang": "en", "speaker": "sheru", "category": "wrong", "type": "sentence", "text": "Not yet! Mistakes show us the way, let's look again!"},
  {"id": "en_sheru_wrong_3", "lang": "en", "speaker": "sheru", "category": "wrong", "type": "sentence", "text": "This one is a tricky fellow! Let's crack it together!"},
  {"id": "sheru_farewell_1", "lang": "hi", "speaker": "sheru", "category": "farewell", "type": "sentence", "text": "दहाड़ कल, कमाल कल! अब आँखों को आराम दो और बाहर खेलो!"},
  {"id": "en_sheru_farewell", "lang": "en", "speaker": "sheru", "category": "farewell", "type": "sentence", "text": "Roar again tomorrow! Rest your eyes and go play!"},
  {"id": "sheru_break_hi", "lang": "hi", "speaker": "sheru", "category": "farewell", "type": "sentence", "text": "शेरू की दहाड़ छुट्टी! पानी पियो, आँखों को आराम दो और बाहर खेलो!"},
  {"id": "en_sheru_break", "lang": "en", "speaker": "sheru", "category": "farewell", "type": "sentence", "text": "Sheru's roaring break time! Drink some water, rest your eyes, and go play!"},
  {"id": "sheru_bye_mission_hi", "lang": "hi", "speaker": "sheru", "category": "farewell", "type": "sentence", "text": "आँखों को आराम, बाहर खेलो! आज का मिशन कमाल था, दोस्त!"},
  {"id": "en_sheru_bye_mission", "lang": "en", "speaker": "sheru", "category": "farewell", "type": "sentence", "text": "Eyes rested, time to play outside! Awesome mission today, friend!"},
  {"id": "sheru_funny_meow", "lang": "hi", "speaker": "sheru", "category": "catchphrase", "type": "sentence", "text": "मेरी दहाड़ सुनो... म्याऊँ! अरे, ग़लत वाली!"},
  {"id": "en_sheru_funny_meow", "lang": "en", "speaker": "sheru", "category": "catchphrase", "type": "sentence", "text": "Hear my mighty roar... meow! Oops, wrong one!"},
  {"id": "sheru_challenge_1", "lang": "hi", "speaker": "sheru", "category": "catchphrase", "type": "sentence", "text": "दिमाग़ की बोली लगाओ! घर में तीन गोल चीज़ें ढूँढो!"},
  {"id": "en_sheru_challenge_1", "lang": "en", "speaker": "sheru", "category": "catchphrase", "type": "sentence", "text": "Place your brain bid! Go find three round things at home!"},
  {"id": "sheru_joke_math", "lang": "hi", "speaker": "sheru", "category": "joke", "type": "sentence", "text": "मैंने कहा दो और दो पाँच? पकड़ो मुझे, मेरा दिमाग़ फ़िसल गया!"},
  {"id": "en_sheru_joke_math", "lang": "en", "speaker": "sheru", "category": "joke", "type": "sentence", "text": "Did I just say two plus two is five? Catch me, my brain slipped!"},
  {"id": "sheru_effort_praise", "lang": "hi", "speaker": "sheru", "category": "encouragement", "type": "sentence", "text": "तुमने मेहनत की, अटके, फिर भी कोशिश की। यही है शेर वाली बात!"},
  {"id": "en_sheru_effort_praise", "lang": "en", "speaker": "sheru", "category": "encouragement", "type": "sentence", "text": "You worked hard, got stuck, and still tried again. That is the real lion spirit!"},
  {"id": "sheru_streak_3", "lang": "hi", "speaker": "sheru", "category": "streak", "type": "sentence", "text": "वाह भाई वाह! लगातार तीन सही! धड़ाम-धूम, दिमाग़ बूम!"},
  {"id": "en_sheru_streak_3", "lang": "en", "speaker": "sheru", "category": "streak", "type": "sentence", "text": "Three in a row! Ka-boom, brain zoom! You are unstoppable!"},
  {"id": "sheru_wait_hi", "lang": "hi", "speaker": "sheru", "category": "wait", "type": "sentence", "text": "आराम से सोचो दोस्त, शेरू सर यहीं इंतज़ार कर रहे हैं!"},
  {"id": "en_sheru_wait", "lang": "en", "speaker": "sheru", "category": "wait", "type": "sentence", "text": "Take your time, friend! Sheru Sir is right here waiting!"},
  {"id": "subintro_sheru_math_hi", "lang": "hi", "speaker": "sheru", "category": "subject_intro", "type": "sentence", "text": "शेरू सर के साथ अब गणित का जादू खेलें!"},
  {"id": "subintro_sheru_math_en", "lang": "en", "speaker": "sheru", "category": "subject_intro", "type": "sentence", "text": "Let us play fun math with Sheru Sir!"},
  {"id": "subintro_sheru_english_hi", "lang": "hi", "speaker": "sheru", "category": "subject_intro", "type": "sentence", "text": "आओ शेरू सर के साथ अंग्रेज़ी के शब्द सीखें!"},
  {"id": "subintro_sheru_english_en", "lang": "en", "speaker": "sheru", "category": "subject_intro", "type": "sentence", "text": "Let us learn fun English words with Sheru Sir!"},
  {"id": "subintro_sheru_hindi_hi", "lang": "hi", "speaker": "sheru", "category": "subject_intro", "type": "sentence", "text": "चलो शेरू सर के साथ प्यारी हिंदी पढ़ें!"},
  {"id": "subintro_sheru_hindi_en", "lang": "en", "speaker": "sheru", "category": "subject_intro", "type": "sentence", "text": "Let us learn cheerful Hindi with Sheru Sir!"},
  {"id": "subintro_sheru_science_hi", "lang": "hi", "speaker": "sheru", "category": "subject_intro", "type": "sentence", "text": "शेरू सर के साथ आज विज्ञान की खोज करें!"},
  {"id": "subintro_sheru_science_en", "lang": "en", "speaker": "sheru", "category": "subject_intro", "type": "sentence", "text": "Let us explore science together with Sheru Sir!"},
  {"id": "subintro_sheru_colors_hi", "lang": "hi", "speaker": "sheru", "category": "subject_intro", "type": "sentence", "text": "आओ शेरू सर के साथ रंगों की दुनिया देखें!"},
  {"id": "subintro_sheru_colors_en", "lang": "en", "speaker": "sheru", "category": "subject_intro", "type": "sentence", "text": "Let us explore colorful worlds with Sheru Sir!"},
  {"id": "subintro_sheru_writing_hi", "lang": "hi", "speaker": "sheru", "category": "subject_intro", "type": "sentence", "text": "चलो शेरू सर के साथ सुलेख लिखना सीखें!"},
  {"id": "subintro_sheru_writing_en", "lang": "en", "speaker": "sheru", "category": "subject_intro", "type": "sentence", "text": "Let us trace and write together with Sheru Sir!"},
  {"id": "slate_sheru_start_hi", "lang": "hi", "speaker": "sheru", "category": "slate_guide", "type": "sentence", "text": "आराम से पूरा अक्षर बनाओ, शेरू सर देख रहे हैं!"},
  {"id": "slate_sheru_start_en", "lang": "en", "speaker": "sheru", "category": "slate_guide", "type": "sentence", "text": "Take your time and draw the whole letter, Sheru style!"},
  {"id": "slate_sheru_retry_hi", "lang": "hi", "speaker": "sheru", "category": "slate_guide", "type": "sentence", "text": "एक और ट्राय, शेर वाला ट्राय! फिर से लाइन खींचो!"},
  {"id": "slate_sheru_retry_en", "lang": "en", "speaker": "sheru", "category": "slate_guide", "type": "sentence", "text": "One more try, lion style! Trace that stroke again!"},
  {"id": "slate_sheru_good_hi", "lang": "hi", "speaker": "sheru", "category": "slate_guide", "type": "sentence", "text": "धड़ाम-धूम! क्या सुंदर अक्षर लिखा, पंजा मिलाओ!"},
  {"id": "slate_sheru_good_en", "lang": "en", "speaker": "sheru", "category": "slate_guide", "type": "sentence", "text": "Ka-boom! Beautifully traced! Paw five!"}
]
"""


def is_colab() -> bool:
    return "COLAB_GPU" in os.environ or Path("/content").is_dir()


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def clip_signature(text: str, voice: str, lang: str) -> str:
    payload = f"{MODEL_REPO}|{MODEL_REVISION}|{voice}|{lang}|{FFMPEG_MASTER_FILTER}|{text.strip()}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:20]


def atomic_write_json(path: Path, data: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)


def resolve_out_dir(explicit: Optional[str], mount_drive: bool) -> tuple[str, Path]:
    if explicit:
        return "custom", Path(explicit).resolve()
    if is_colab():
        drive_root = Path("/content/drive")
        if mount_drive and not (drive_root / "MyDrive").is_dir():
            try:
                from google.colab import drive  # type: ignore

                print("Mounting Google Drive for crash-proof checkpoints...", flush=True)
                drive.mount(str(drive_root))
            except Exception as exc:
                print(f"WARN: Drive mount skipped ({exc}); using /content/sheru_sir_colab", flush=True)
        if (drive_root / "MyDrive").is_dir():
            return "colab-drive", drive_root / "MyDrive" / "teacher_app_audio" / "sheru_sir_colab"
        return "colab-local", Path("/content/sheru_sir_colab")
    return "local", Path.cwd() / "audio-staging" / "sheru_sir_colab"


def load_clips(spec_arg: Optional[str]) -> tuple[list[dict], str]:
    candidates: list[Path] = []
    if spec_arg:
        candidates.append(Path(spec_arg))
    if "__file__" in globals():
        here = Path(__file__).resolve().parent
        candidates.append(here / "batches" / "2026-12-31_sheru_lion_hi_en_colab.json")
    candidates.append(EMBEDDED_SPEC_PATH)

    for p in candidates:
        if p.is_file():
            raw = json.loads(p.read_text(encoding="utf-8"))
            clips = raw.get("clips") if isinstance(raw, dict) else raw
            if isinstance(clips, list) and clips:
                return clips, f"file:{p}"

    return json.loads(EMBEDDED_CLIPS_JSON), "embedded"


def validate_clips(clips: list[dict], voice: str) -> dict[str, int]:
    if voice not in ALLOWED_MALE_VOICES:
        raise ValueError(f"Unsupported male Maya 2 voice '{voice}'. Allowed: {sorted(ALLOWED_MALE_VOICES)}")
    seen_ids: set[str] = set()
    lang_counts = {"hi": 0, "en": 0}
    errors: list[str] = []

    for idx, c in enumerate(clips):
        cid = str(c.get("id", "")).strip()
        lang = str(c.get("lang", "")).strip()
        speaker = str(c.get("speaker", "")).strip()
        text = str(c.get("text", "")).strip()

        if not cid or not text:
            errors.append(f"Clip #{idx} missing id or text")
            continue
        if cid in seen_ids:
            errors.append(f"Duplicate clip id: {cid}")
        seen_ids.add(cid)

        if speaker != SPEAKER:
            errors.append(f"Speaker mismatch for {cid}: expected '{SPEAKER}', got '{speaker}'")
        if lang not in ("hi", "en"):
            errors.append(f"Invalid lang for {cid}: '{lang}'")
            continue
        lang_counts[lang] += 1

        # Match tools/build_audio_shards.mjs language routing rule:
        #   const isEn = id.startsWith("en_") || id.endsWith("_en");
        is_en_id = cid.startswith("en_") or cid.endswith("_en")
        if lang == "en" and not is_en_id:
            errors.append(f"Shard naming violation: EN clip '{cid}' must start with 'en_' or end with '_en'")
        if lang == "hi" and is_en_id:
            errors.append(f"Shard naming violation: HI clip '{cid}' must NOT start with 'en_' or end with '_en'")

        low_text = text.lower()
        for bad in FORBIDDEN_SUBSTRINGS:
            if bad in low_text:
                errors.append(f"Kid-safety violation in {cid}: contains '{bad}'")

    if errors:
        raise ValueError("Batch validation failed:\n  - " + "\n  - ".join(errors))
    return lang_counts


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
    p = argparse.ArgumentParser(description="Google Colab T4 runner for Sheru Sir HI/EN voice pack")
    p.add_argument("--spec", default=None, help="Optional path to batch JSON spec")
    p.add_argument("--voice", default=DEFAULT_VOICE, help=f"Maya 2 male voice (default: {DEFAULT_VOICE})")
    p.add_argument("--out-dir", default=None, help="Optional override output directory")
    p.add_argument("--mount-drive", action="store_true", help="Mount Google Drive on Colab for persistence")
    p.add_argument("--no-download", action="store_true", help="Skip google.colab.files.download()")
    p.add_argument("--dry-check", action="store_true", help="Validate spec, naming & safety locally without GPU")
    return p


def main() -> None:
    # Support pasting directly into a Colab cell (ignore Jupyter -f kernel args)
    if "ipykernel" in sys.modules:
        args = build_arg_parser().parse_args([])
    else:
        args = build_arg_parser().parse_args()

    voice = args.voice.strip()
    clips, source = load_clips(args.spec)
    lang_counts = validate_clips(clips, voice)
    zip_name = ZIP_NAME_TEMPLATE.format(voice_lower=voice.lower())

    print("=== Sheru Sir Google Colab Audio Batch ===", flush=True)
    print(f"Source  : {source}", flush=True)
    print(f"Voice   : {voice} (distinct from Satvik; Maya 2 native)", flush=True)
    print(f"Clips   : {len(clips)} total ({lang_counts['hi']} HI + {lang_counts['en']} EN)", flush=True)
    print(f"Filter  : {FFMPEG_MASTER_FILTER}", flush=True)
    print(f"ZIP Out : {zip_name}", flush=True)

    if args.dry_check:
        print("DRY-CHECK PASSED: spec, shard IDs, voice allowlist, and kid-safety guardrails OK.", flush=True)
        return

    if not is_colab() and os.environ.get("FORCE_PIP_INSTALL") != "1":
        print(
            "\nNot running on Google Colab GPU. Use --dry-check locally, or set "
            "FORCE_PIP_INSTALL=1 on a CUDA Linux machine.",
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

    env_name, work_dir = resolve_out_dir(args.out_dir, mount_drive=args.mount_drive)
    work_dir.mkdir(parents=True, exist_ok=True)
    ckpt_path = work_dir / "checkpoint.json"
    zip_path = work_dir / zip_name

    checkpoint: dict[str, dict] = {}
    if ckpt_path.exists():
        try:
            checkpoint = json.loads(ckpt_path.read_text(encoding="utf-8"))
        except Exception:
            checkpoint = {}

    print(f"Env     : {env_name} -> {work_dir}", flush=True)
    print(f"Resume  : {len(checkpoint)} checkpointed entry/entries found", flush=True)

    # Determine pending vs already completed clips before loading the GPU model
    pending: list[tuple[dict, str]] = []
    skipped_count = 0
    for item in clips:
        cid = item["id"]
        lang = item["lang"]
        text = item["text"].strip()
        sig = clip_signature(text, voice, lang)
        mp3_path = work_dir / "v" / SPEAKER / lang / f"{cid}.mp3"
        prev = checkpoint.get(cid)
        if prev and prev.get("sig") == sig and mp3_path.is_file() and mp3_path.stat().st_size > 1000:
            skipped_count += 1
        else:
            pending.append((item, sig))

    t_start = time.time()
    manual_review: list[dict] = []
    generated_count = 0

    if not pending:
        print("All clips already generated and checkpointed! Skipping model load.", flush=True)
    else:
        print(f"\nDownloading {MODEL_REPO}@{MODEL_REVISION} for {len(pending)} pending clips...", flush=True)
        model_path = snapshot_download(MODEL_REPO, revision=MODEL_REVISION)
        tts = Maya3TTS.from_pretrained(model_path, max_seats=1)
        gen_params = set(inspect.signature(tts.generate).parameters.keys())
        print(f"TTS READY | generate params: {sorted(gen_params)}", flush=True)

        def run_take(prompt: str, lang: str, seed: int) -> np.ndarray:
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
                text = item["text"].strip()
                out_dir = work_dir / "v" / SPEAKER / lang
                out_dir.mkdir(parents=True, exist_ok=True)
                mp3_path = out_dir / f"{cid}.mp3"

                best_audio = None
                best_tail_db = 0.0
                best_seed = SEEDS[0]
                passed_tail_qa = False

                for seed in SEEDS:
                    try:
                        y = run_take(text, lang, seed)
                    except Exception as exc:
                        print(f"  SEED_ERR {cid} seed={seed}: {exc}", flush=True)
                        continue
                    if len(y) < int(0.15 * SR):
                        continue
                    tail_db = rms_db(y[-int(0.03 * SR) :])
                    if best_audio is None or tail_db < best_tail_db:
                        best_audio = y
                        best_tail_db = tail_db
                        best_seed = seed
                    if tail_db < TAIL_CLIP_DB_THRESHOLD:
                        passed_tail_qa = True
                        break

                if best_audio is None:
                    entry = {
                        "id": cid,
                        "lang": lang,
                        "text": text,
                        "reason": "all_seeds_failed",
                    }
                    manual_review.append(entry)
                    print(f"  FAIL  [{idx}/{len(pending)}] {cid}: all seeds failed", flush=True)
                    continue

                if not passed_tail_qa:
                    manual_review.append(
                        {
                            "id": cid,
                            "lang": lang,
                            "text": text,
                            "reason": f"soft_tail_warning ({best_tail_db:.1f} dBFS > {TAIL_CLIP_DB_THRESHOLD} dBFS)",
                        }
                    )

                with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
                    tmp_wav = Path(tf.name)
                try:
                    sf.write(str(tmp_wav), best_audio, SR, subtype="FLOAT")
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
                            str(mp3_path),
                        ],
                        check=True,
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                    )
                finally:
                    tmp_wav.unlink(missing_ok=True)

                dur_sec = round(len(best_audio) / SR + TAIL_PAD_SEC, 3)
                digest = sha256_file(mp3_path)
                checkpoint[cid] = {
                    "key": cid,
                    "speaker": SPEAKER,
                    "lang": lang,
                    "voice": voice,
                    "category": item.get("category", "general"),
                    "type": item.get("type", "sentence"),
                    "text": text,
                    "file": f"{cid}.mp3",
                    "relPath": f"v/{SPEAKER}/{lang}/{cid}.mp3",
                    "sha256": digest,
                    "duration": dur_sec,
                    "seed": best_seed,
                    "tailDb": round(best_tail_db, 2),
                    "tailQaPass": passed_tail_qa,
                    "sig": sig,
                    "replace": True,
                }
                atomic_write_json(ckpt_path, checkpoint)
                generated_count += 1
                qa_tag = "OK" if passed_tail_qa else "WARN_TAIL"
                print(
                    f"  {qa_tag:<9} [{idx}/{len(pending)}] v/{SPEAKER}/{lang}/{cid}.mp3 "
                    f"({dur_sec:.2f}s, tail={best_tail_db:.1f}dB, {mp3_path.stat().st_size}B)",
                    flush=True,
                )
        finally:
            if hasattr(tts, "close"):
                tts.close()

    # Build per-language batch.json files matching tools/merge_audio_batch.mjs schema
    pack_reports = []
    for lang in ("hi", "en"):
        lang_dir = work_dir / "v" / SPEAKER / lang
        lang_dir.mkdir(parents=True, exist_ok=True)
        lang_clips = []
        lang_review = [m for m in manual_review if m["lang"] == lang]
        for item in clips:
            if item["lang"] != lang:
                continue
            cid = item["id"]
            rec = checkpoint.get(cid)
            mp3_path = lang_dir / f"{cid}.mp3"
            if rec and mp3_path.is_file():
                lang_clips.append(
                    {
                        "key": cid,
                        "text": rec["text"],
                        "file": rec["file"],
                        "sha256": rec["sha256"],
                        "duration": rec["duration"],
                        "type": rec["type"],
                        "category": rec["category"],
                        "replace": True,
                    }
                )
        batch_manifest = {
            "batchId": f"{BATCH_ID}_{lang}",
            "speaker": SPEAKER,
            "lang": lang,
            "ttsVoice": voice.lower(),
            "outFolder": f"v/{SPEAKER}/{lang}",
            "pitchSemitones": 0,
            "fadeInSec": FADE_IN_SEC,
            "fadeOutSec": FADE_OUT_SEC,
            "trailingSilencePadSec": TAIL_PAD_SEC,
            "targetLufs": -14,
            "ffmpegFilter": FFMPEG_MASTER_FILTER,
            "replace": True,
            "clips": lang_clips,
            "manualReview": lang_review,
        }
        atomic_write_json(lang_dir / "batch.json", batch_manifest)
        pack_reports.append(
            {
                "lang": lang,
                "outFolder": f"v/{SPEAKER}/{lang}",
                "expected": lang_counts[lang],
                "ready": len(lang_clips),
                "manualReview": len(lang_review),
            }
        )

    total_ready = sum(pr["ready"] for pr in pack_reports)
    manifest_report = {
        "batchId": BATCH_ID,
        "zipName": zip_name,
        "speaker": SPEAKER,
        "voice": voice,
        "model": MODEL_REPO,
        "modelRevision": MODEL_REVISION,
        "ffmpegFilter": FFMPEG_MASTER_FILTER,
        "createdAt": datetime.now(timezone.utc).isoformat(),
        "elapsedSeconds": round(time.time() - t_start, 2),
        "totals": {
            "expected": len(clips),
            "ready": total_ready,
            "generatedThisRun": generated_count,
            "resumedSkipped": skipped_count,
            "manualReview": len(manual_review),
        },
        "packs": pack_reports,
        "manualReview": manual_review,
    }
    report_path = work_dir / "manifest_report.json"
    atomic_write_json(report_path, manifest_report)

    # Package ZIP strictly isolating v/sheru/{hi,en}/
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.write(report_path, "manifest_report.json")
        zf.write(ckpt_path, "checkpoint.json")
        for lang in ("hi", "en"):
            lang_dir = work_dir / "v" / SPEAKER / lang
            bjson = lang_dir / "batch.json"
            if bjson.is_file():
                zf.write(bjson, f"v/{SPEAKER}/{lang}/batch.json")
            for item in clips:
                if item["lang"] != lang:
                    continue
                mp3_p = lang_dir / f"{item['id']}.mp3"
                if mp3_p.is_file():
                    zf.write(mp3_p, f"v/{SPEAKER}/{lang}/{item['id']}.mp3")

    print("\n================ SHERU SIR FINAL REPORT ================", flush=True)
    for pr in pack_reports:
        print(
            f"  {pr['outFolder']:<12} | ready={pr['ready']}/{pr['expected']} | manualReview={pr['manualReview']}",
            flush=True,
        )
    print(
        f"TOTAL READY: {total_ready}/{len(clips)} "
        f"(generated={generated_count}, resumed={skipped_count}, review={len(manual_review)})",
        flush=True,
    )
    print(f"ZIP: {zip_path} ({zip_path.stat().st_size} bytes)", flush=True)
    print("========================================================", flush=True)

    if is_colab() and not args.no_download:
        try:
            from google.colab import files  # type: ignore

            files.download(str(zip_path))
        except Exception as exc:
            print(f"WARN: Auto-download skipped ({exc}). Download manually from: {zip_path}", flush=True)


if __name__ == "__main__":
    main()
