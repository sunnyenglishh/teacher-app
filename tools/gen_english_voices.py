"""
Fast parallel generator for COMPLETE English Voiceover Pack:
- Distinct Indian-English voices for ALL 4 teachers:
  * Scientist Uncle: en-IN-PrabhatNeural (+8Hz, +4%) — playful lively male
  * Aryabhata Ji:    en-IN-PrabhatNeural (-4Hz, -6%) — calm wise male
  * Danda Sir:       en-IN-PrabhatNeural (-12Hz, -2%) — deep booming strict male
  * Meethi Madam:    en-IN-NeerjaNeural  (+6Hz, -4%) — sweet warm Indian FEMALE!
- Generates:
  1. Per-character English Welcome, Correct (x3), Wrong Satire (x3), Streak, Farewell
  2. English Counting (en_count_1..10)
  3. All 220 English Questions for male teachers (en_q_1..220) AND Meethi Madam female (en_mq_1..220)
  4. All 220 English Explanations (en_exp_1..220)
- Outputs loudnorm MP3 + Opus and merges cleanly into public/audio/manifest.json
  WITHOUT touching any Hindi clips!
"""
import asyncio, json, re, subprocess
from pathlib import Path
import edge_tts, imageio_ffmpeg

ROOT = Path(__file__).resolve().parent.parent
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
AUDIO_DIR = ROOT / "public" / "audio"
OPUS_DIR = AUDIO_DIR / "opus"
MANIFEST_PATH = AUDIO_DIR / "manifest.json"

manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
questions = json.loads((ROOT / "data" / "questions.json").read_text(encoding="utf-8"))

VOICES = {
    "scientist": ("en-IN-PrabhatNeural", "+8Hz", "+4%"),
    "aryabhata": ("en-IN-PrabhatNeural", "-4Hz", "-6%"),
    "danda_sir": ("en-IN-PrabhatNeural", "-12Hz", "-2%"),
    "meethi_madam": ("en-IN-NeerjaNeural", "+6Hz", "-4%"),
}

def strip_emoji(s: str) -> str:
    # Remove emojis & parenthetical Hindi script so English TTS reads super cleanly
    s = re.sub(r"\([^)]*[\u0900-\u097F][^)]*\)", "", s)
    s = re.sub(r"[\u0900-\u097F]+", "", s)
    s = re.sub(r"[^\x00-\x7F]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()

JOBS = []

# 1. Per-character English dialogues & satire
CHAR_LINES = {
    "scientist": {
        "welcome": "Hello kids! I am Scientist Uncle! Welcome to my 3D lab! Let us play a super fun quiz!",
        "ok_1": "BOOM! Genius alert! Even my lab hair is cheering for you! Fantastic!",
        "ok_2": "Brilliant! You solved it faster than my super-computer! Golden star for you!",
        "ok_3": "Awesome job, champ! My telescope cannot see anyone smarter than you!",
        "no_1": "Whoa! My lab hair just stood straight up! Let us look closely and try again!",
        "no_2": "Oh my bubbling beaker! Almost blew up the lab! Give it another smart shot!",
        "no_3": "Oopsie! My glasses nearly spun off! Do not worry, let us check together!",
        "streak": "WOW! Three in a row! You are an unstoppable Science Superstar!",
        "farewell": "Amazing job today, little scientist! See you next time in the lab!",
    },
    "aryabhata": {
        "welcome": "Namaste young scholar! I am Aryabhata! Let us explore wisdom and numbers together!",
        "ok_1": "Magnificent! Your bright mind shines brighter than the stars in the sky!",
        "ok_2": "Bravo, young scholar! Pure wisdom and pinpoint accuracy!",
        "ok_3": "Splendid answer! You make the Gurukul very proud today!",
        "no_1": "Aha! Even the stars winked at that answer! Let us pause and think calmly!",
        "no_2": "Close, young scholar! Look once more with focus and wisdom!",
        "no_3": "Not quite yet! Remember, every great thinker learns by trying again!",
        "streak": "Incredible! Three wise answers in a row! Truly brilliant!",
        "farewell": "Well played, young scholar! May your curiosity always shine bright!",
    },
    "danda_sir": {
        "welcome": "Attention class! I am Danda Sir! Answer sharply, or my wooden stick starts tapping!",
        "ok_1": "Hmph! Not bad at all! You escaped my stick today! Bravo!",
        "ok_2": "Sharp mind! Even strict Danda Sir has to clap for that answer!",
        "ok_3": "Excellent discipline! Keep answering like a true champion!",
        "no_1": "Aha! My wooden stick is already twitching! Focus and tap the right answer!",
        "no_2": "Whoa there! That wrong answer nearly bent my cane! Look carefully!",
        "no_3": "Wake up, champ! Danda Sir is watching! Listen and pick the right one!",
        "streak": "Three in a row! Impossible! You actually impressed Danda Sir!",
        "farewell": "Class dismissed! You did great today, superstar! Do not forget to revise!",
    },
    "meethi_madam": {
        "welcome": "Hello sweethearts! I am your Meethi Madam! Come, let us learn and play together!",
        "ok_1": "Yay! What a sweet, spot-on answer! A shiny Golden Star for you!",
        "ok_2": "Wonderful job, sweetheart! Madam is so proud of how smart you are!",
        "ok_3": "Amazing! Keep shining bright like a little star!",
        "no_1": "Aww, no worries sweetheart! Take a deep breath and try once more!",
        "no_2": "So close, dear! Madam is right here with you, let us look again!",
        "no_3": "It is totally okay! Even superstars learn by trying one more time!",
        "streak": "Oh wow! Three right answers in a row! You are the class superstar!",
        "farewell": "You played so nicely, sweetheart! Rest a little, see you tomorrow!",
    },
}

for char_id, lines in CHAR_LINES.items():
    v, p, r = VOICES[char_id]
    for key, text in lines.items():
        JOBS.append((f"en_{char_id}_{key}", text, v, p, r))

# 2. English Counting 1..10 (lively clear voice)
NUM_WORDS = ["One!", "Two!", "Three!", "Four!", "Five!", "Six!", "Seven!", "Eight!", "Nine!", "Ten!"]
for i, word in enumerate(NUM_WORDS, 1):
    JOBS.append((f"en_count_{i}", word, "en-IN-PrabhatNeural", "+6Hz", "+0%"))

# 3. All 220 English Questions (male + Meethi Madam female) & English Explanations
for q in questions:
    qid = q["id"]
    p_en = strip_emoji(q.get("promptEn") or q["prompt"])
    # Make math read naturally: "2 + 2 = ?" -> "What is 2 plus 2?"
    if q["category"] == "math" and isinstance(q.get("a"), int) and isinstance(q.get("b"), int):
        p_en = f"Tell me, what is {q['a']} plus {q['b']}?"
    ans_idx = q["options"].index(q["answer"]) if q["answer"] in q["options"] else 0
    ans_en = strip_emoji((q.get("optionsEn") or q["options"])[ans_idx]) or strip_emoji(q["answer"])
    exp_en = f"The right answer is {ans_en}!"

    # Male teachers English question
    JOBS.append((f"en_q_{qid}", p_en, "en-IN-PrabhatNeural", "+4Hz", "+0%"))
    # Meethi Madam FEMALE English question
    JOBS.append((f"en_mq_{qid}", p_en, "en-IN-NeerjaNeural", "+6Hz", "-4%"))
    # Concise English explanation (male & female)
    JOBS.append((f"en_exp_{qid}", exp_en, "en-IN-PrabhatNeural", "+4Hz", "+0%"))
    JOBS.append((f"en_mexp_{qid}", exp_en, "en-IN-NeerjaNeural", "+6Hz", "-4%"))

sem = asyncio.Semaphore(14)
done_count = 0
total_jobs = len(JOBS)

async def run_job(cid, text, voice, pitch, rate):
    global done_count
    mp3 = AUDIO_DIR / f"{cid}.mp3"
    opus = OPUS_DIR / f"{cid}.opus"
    raw = AUDIO_DIR / f"_{cid}_raw.mp3"

    if mp3.exists() and opus.exists() and mp3.stat().st_size > 1200:
        manifest[cid] = {
            "file": f"/audio/{cid}.mp3",
            "opus": f"/audio/opus/{cid}.opus",
            "text": text,
            "voice": f"{voice}_{pitch}_{rate}",
        }
        done_count += 1
        return

    async with sem:
        for attempt in range(3):
            try:
                comm = edge_tts.Communicate(text, voice, pitch=pitch, rate=rate)
                await comm.save(str(raw))
                await asyncio.to_thread(
                    subprocess.run,
                    [FFMPEG, "-y", "-i", str(raw), "-af", "loudnorm=I=-13:TP=-1.0:LRA=7", "-b:a", "96k", str(mp3)],
                    check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                )
                await asyncio.to_thread(
                    subprocess.run,
                    [FFMPEG, "-y", "-i", str(raw), "-af", "loudnorm=I=-13:TP=-1.0:LRA=7", "-c:a", "libopus", "-b:a", "32k", str(opus)],
                    check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                )
                if raw.exists():
                    raw.unlink()
                manifest[cid] = {
                    "file": f"/audio/{cid}.mp3",
                    "opus": f"/audio/opus/{cid}.opus",
                    "text": text,
                    "voice": f"{voice}_{pitch}_{rate}",
                }
                done_count += 1
                if done_count % 100 == 0 or done_count == total_jobs:
                    print(f"English Voiceover Progress: {done_count}/{total_jobs}", flush=True)
                return
            except Exception as e:
                if attempt == 2:
                    print(f"Failed {cid}: {e}", flush=True)
                await asyncio.sleep(0.8)

async def main():
    print(f"Starting English Voiceover Pack ({total_jobs} clips across 4 distinct character voices)...", flush=True)
    await asyncio.gather(*(run_job(*j) for j in JOBS))
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"ALL DONE! English Voiceover Pack complete: {done_count}/{total_jobs} clips! Manifest total: {len(manifest)}")

if __name__ == "__main__":
    asyncio.run(main())
