"""Generate -> cut -> encode -> verify -> zip. Nothing is zipped unless EVERY clip passes.

Colab (Python 3.10-3.12, T4):
  pip install "maya3 @ git+https://github.com/MayaResearch/maya2-native" faster-whisper soundfile \
      --extra-index-url https://download.pytorch.org/whl/cu128
  python tts_forge.py calibrate known_bad/          # old broken opt_num_*.mp3: all must FAIL
  python tts_forge.py gen   --male Ritvik --female <VOICE>
  python tts_forge.py check --male Ritvik --female <VOICE>
Gen and check run as separate processes so Maya and Whisper never share the GPU.
"""
import argparse, gc, hashlib, json, re, subprocess, sys, unicodedata, zipfile
from pathlib import Path
import numpy as np

_W = """ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस
छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस
इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरेपन चौवन पचपन
छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर
इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी""".split()
NUMS = {11 + i: w for i, w in enumerate(_W)}
NUMS.update({106: "एक सौ छह", 150: "एक सौ पचास", 206: "दो सौ छह", 306: "तीन सौ छह"})
assert NUMS[27] == "सत्ताईस" and NUMS[85] == "पचासी"

CARRIER = {"hi": "सही जवाब है।", "en": "The answer is."}
TAKES, SR = 4, 24000
RAW, OUT = Path("takes"), Path("passed")


def clips(a):
    for n, word in NUMS.items():
        yield dict(id=f"opt_num_{n}", lang="hi", voice=a.male, text=word, digits=str(n))
        yield dict(id=f"hi_opt_f_num_{n}", lang="hi", voice=a.female, text=word, digits=str(n))
    # Short words: add rows here, e.g. Cup with an English-trained voice.
    yield dict(id="opt_word_cup", lang="en", voice="Satvik", text="Cup", digits=None)


def gen(a):
    import soundfile as sf
    from maya3 import Maya3TTS
    RAW.mkdir(exist_ok=True)
    tts = Maya3TTS.from_pretrained("maya-research/maya2-native", max_seats=1)
    try:
        for c in clips(a):
            for k in range(TAKES):
                wav = tts.generate(f"{CARRIER[c['lang']]} {c['text']}।" if c["lang"] == "hi"
                                   else f"{CARRIER[c['lang']]} {c['text']}.",
                                   lang=c["lang"], voice=c["voice"], normalize=True)
                sf.write(RAW / f"{c['id']}__{k}.wav", wav, SR)
    finally:
        tts.close()


def voiced(x, sr):
    hop = sr // 100                                   # 10 ms frames
    rms = np.array([np.sqrt(np.mean(x[i:i + hop] ** 2)) for i in range(0, len(x) - hop, hop)])
    # Low threshold on purpose: soft onsets (स, फ, ह) are easy to trim away.
    return rms > max(rms.max() * 10 ** (-45 / 20), 1e-4), hop


def cut_target(x, sr):
    """Drop the carrier: split at the longest internal pause (>=120 ms)."""
    v, hop = voiced(x, sr)
    idx = np.flatnonzero(v)
    if len(idx) < 2:
        return None
    gaps = np.diff(idx)
    g = int(np.argmax(gaps))
    if gaps[g] < 12:
        return None
    start = max(idx[g + 1] - 8, idx[g] + 2) * hop      # keep up to 80 ms before onset
    end = (idx[-1] + 12) * hop
    pad = np.zeros(int(0.12 * sr), dtype=x.dtype)
    seg = x[start:end].copy()
    seg -= seg.mean()                                  # a DC offset clicks at the splice
    n = min(int(0.008 * sr), len(seg) // 2)
    ramp = np.linspace(0, 1, n, dtype=seg.dtype)
    seg[:n] *= ramp
    seg[len(seg) - n:] *= ramp[::-1]
    return np.concatenate([pad, seg, pad])


def norm(s):
    s = unicodedata.normalize("NFD", s.lower()).replace("\u093c", "").replace("\u0901", "\u0902")
    return " ".join(re.sub(r"[।,.!?…\"'\-]", " ", s).split())


def load_asr():
    from faster_whisper import WhisperModel
    return WhisperModel("large-v3", device="cuda", compute_type="float16")


def verify(asr, path, c):
    """Judge the final MP3, i.e. the exact bytes that ship."""
    from faster_whisper import decode_audio
    x = decode_audio(str(path), sampling_rate=16000)
    v, hop = voiced(x, 16000)
    idx = np.flatnonzero(v)
    if not len(idx):
        return False, "silent"
    lead, tail = idx[0] * hop / 16000, (len(x) - (idx[-1] + 1) * hop) / 16000
    dur = (idx[-1] - idx[0] + 1) * hop / 16000
    if lead < 0.05 or tail < 0.05:
        return False, f"clipped edge lead={lead:.2f} tail={tail:.2f}"
    if not 0.2 <= dur <= 2.5:
        return False, f"duration {dur:.2f}s"
    segs, _ = asr.transcribe(x, language=c["lang"], temperature=0.0,
                             condition_on_previous_text=False, vad_filter=False)
    heard = norm(" ".join(s.text for s in segs))
    ok = heard in {norm(c["text"]), c["digits"]}       # exact match, no fuzzy
    return ok, heard


def check(a):
    import soundfile as sf
    asr = load_asr()
    OUT.mkdir(exist_ok=True)
    manifest, failed = [], []
    for c in clips(a):
        reasons = []
        for k in range(TAKES):
            y = cut_target(*sf.read(RAW / f"{c['id']}__{k}.wav", dtype="float32"))
            if y is None:
                reasons.append("no pause after carrier")
                continue
            sf.write("tmp.wav", y, SR)
            mp3 = OUT / f"{c['id']}.mp3"
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "tmp.wav",
                            "-c:a", "libmp3lame", "-b:a", "96k", str(mp3)], check=True)
            ok, why = verify(asr, mp3, c)
            if ok:
                sha = hashlib.sha256(mp3.read_bytes()).hexdigest()
                manifest.append({**c, "file": mp3.name, "sha256": sha, "heard": why})
                break
            reasons.append(why)
            mp3.unlink()
        else:
            failed.append({**c, "reasons": reasons})
    Path("failed.json").write_text(json.dumps(failed, ensure_ascii=False, indent=1))
    if failed:
        sys.exit(f"{len(failed)} clips failed, see failed.json. NO ZIP produced.")
    Path("audio_manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=1))
    with zipfile.ZipFile("audio_verified.zip", "w") as z:
        z.write("audio_manifest.json")
        for m in manifest:
            z.write(OUT / m["file"], m["file"])
    print(f"{len(manifest)} clips passed -> audio_verified.zip")


def calibrate(folder):
    """The gate is only trustworthy if it rejects the files you KNOW are broken."""
    asr, leaked = load_asr(), []
    files = sorted(Path(folder).glob("*.mp3"))
    for f in files:
        n = int(re.search(r"(\d+)$", f.stem).group(1))
        ok, heard = verify(asr, f, dict(lang="hi", text=NUMS[n], digits=str(n)))
        print(f.name, "PASSED (bad!)" if ok else "rejected", heard)
        if ok:
            leaked.append(f.name)
    if not files or leaked:
        sys.exit(f"Calibration failed: {leaked or 'no files found'}")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("cmd", choices=["gen", "check", "calibrate"])
    p.add_argument("folder", nargs="?")
    p.add_argument("--male")
    p.add_argument("--female")
    a = p.parse_args()
    if a.cmd == "calibrate":
        calibrate(a.folder)
    else:
        if not (a.male and a.female):
            p.error("--male and --female are required")
        {"gen": gen, "check": check}[a.cmd](a)
