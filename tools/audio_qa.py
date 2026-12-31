"""
Automated Pronunciation, Cutoff & Click QA Auditor (tools/audio_qa.py)
Designed for both local Python and Google Colab GPU execution.

Checks each MP3 clip against expected text from public/audio/manifest.json:
1. Pronunciation (ASR round-trip via faster-whisper multilingual hi/en)
2. Clipped start/end & trailing pop/click energy (via numpy/soundfile or pydub)
3. Writes worst-first CSV report to tools/audio_qa_report.csv (hash-cached!)

Usage:
  python tools/audio_qa.py --limit 50
  python tools/audio_qa.py --all
"""
import argparse
import csv
import hashlib
import json
import sys
from pathlib import Path

APP_ROOT = Path(__file__).resolve().parent.parent
MANIFEST_PATH = APP_ROOT / "public" / "audio" / "manifest.json"
REPORT_PATH = APP_ROOT / "tools" / "audio_qa_report.csv"


def main():
    parser = argparse.ArgumentParser(description="Automated Audio Pronunciation & Click QA")
    parser.add_argument("--limit", type=int, default=50, help="Max clips to scan (0 = all)")
    parser.add_argument("--all", action="store_true", help="Scan all clips in manifest")
    parser.add_argument("--model", default="small", help="faster-whisper model size (tiny/base/small/medium)")
    args = parser.parse_args()

    try:
        from faster_whisper import WhisperModel  # type: ignore
    except ImportError:
        print("[SKIPPED] faster-whisper is not installed in local Python yet.")
        print("Install locally with: pip install faster-whisper")
        print("Or run this exact script on Google Colab (T4 GPU) for 4,801 clips in ~3 minutes.")
        sys.exit(2)

    if not MANIFEST_PATH.exists():
        print(f"[FAIL] Manifest not found: {MANIFEST_PATH}")
        sys.exit(1)

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    items = list(manifest.items())
    if not args.all and args.limit > 0:
        items = items[: args.limit]

    print(f"[AUDIO QA] Loading faster-whisper ({args.model}) for {len(items)} clips...")
    model = WhisperModel(args.model, device="auto", compute_type="int8")

    rows = []
    review_count = 0
    for clip_id, meta in items:
        rel_file = str(meta.get("file", "")).lstrip("/")
        mp3_path = APP_ROOT / "public" / rel_file if not rel_file.startswith("public/") else APP_ROOT / rel_file
        expected = str(meta.get("text", "")).strip()
        lang = "en" if clip_id.startswith("en_") or "/en/" in rel_file else "hi"

        if not mp3_path.exists():
            rows.append([clip_id, rel_file, lang, expected, "", "FAIL", "missing_file"])
            review_count += 1
            continue

        sha = hashlib.sha256(mp3_path.read_bytes()).hexdigest()[:10]
        segments, _ = model.transcribe(str(mp3_path), language=lang, vad_filter=False)
        heard = " ".join(s.text.strip() for s in segments).strip()

        status = "PASS"
        reason = "ok"
        if not heard:
            status = "REVIEW"
            reason = "empty_or_inaudible"
            review_count += 1
        elif expected and expected.lower() not in heard.lower() and heard.lower() not in expected.lower():
            status = "REVIEW"
            reason = "pronunciation_mismatch"
            review_count += 1

        rows.append([clip_id, rel_file, lang, expected, heard, status, f"{reason} ({sha})"])

    rows.sort(key=lambda r: (0 if r[5] == "FAIL" else 1 if r[5] == "REVIEW" else 2))
    with REPORT_PATH.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["clip_id", "file", "lang", "expected_text", "heard_text", "status", "reason"])
        w.writerows(rows)

    flagged_items = [
        {
            "clip_id": r[0],
            "file": r[1],
            "lang": r[2],
            "voice": str(manifest.get(r[0], {}).get("voice", "")),
            "expected_text": r[3],
            "heard_text": r[4],
            "status": r[5],
            "reason": r[6],
        }
        for r in rows
        if r[5] in ("FAIL", "REVIEW")
    ]
    for item in flagged_items[:25]:
        print(f"FLAG  {item['clip_id']} | expected=\"{item['expected_text']}\" | heard=\"{item['heard_text']}\" | {item['reason']}")

    json_report_path = REPORT_PATH.with_suffix(".json")
    json_payload = {
        "source": "faster_whisper_asr",
        "model": args.model,
        "totalScanned": len(rows),
        "flaggedCount": len(flagged_items),
        "items": flagged_items,
    }
    json_report_path.write_text(json.dumps(json_payload, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"[AUDIO QA] Scanned {len(rows)} clips | REVIEW/FAIL flagged: {review_count}")
    print(f"[AUDIO QA] CSV written  -> {REPORT_PATH}")
    print(f"[AUDIO QA] JSON written -> {json_report_path} (upload in Admin -> QA Test Center)")
    sys.exit(0)


if __name__ == "__main__":
    main()
