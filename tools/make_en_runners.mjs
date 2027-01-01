import fs from "node:fs";
import path from "node:path";

const ROOT = "D:\\teacher-app\\tools";
const BATCHES = [
  "meethi_ssot_en_ahana_part1",
  "meethi_ssot_en_ahana_part2",
  "male_ssot_en_satvik_part1",
  "male_ssot_en_satvik_part2",
];

for (const name of BATCHES) {
  const arr = JSON.parse(fs.readFileSync(path.join(ROOT, `${name}.json`), "utf8"));
  const b64Items = Buffer.from(JSON.stringify(arr), "utf8").toString("base64");
  const py = `import base64, json, os, subprocess, time, zipfile, soundfile as sf
ITEMS = json.loads(base64.b64decode("${b64Items}").decode("utf-8"))
OUT = "/tmp/${name}"
os.makedirs(OUT + "/mp3", exist_ok=True)
print(f"Loaded {len(ITEMS)} clips for ${name}", flush=True)
meta = []
t0 = time.time()
for idx, it in enumerate(ITEMS, 1):
    cid, voice, lang, text = it["id"], it["voice"], it["lang"], it["text"].strip()
    wav_p, mp3_p = f"{OUT}/{cid}.wav", f"{OUT}/mp3/{cid}.mp3"
    try:
        if not (os.path.exists(mp3_p) and os.path.getsize(mp3_p) > 512):
            audio = tts.generate(text=text, voice=voice, max_new_tokens=512)
            sf.write(wav_p, audio, 24000)
            subprocess.run(["ffmpeg","-y","-loglevel","error","-i",wav_p,"-af","loudnorm=I=-14:TP=-1.5:LRA=11","-ar","24000","-b:a","96k",mp3_p], check=True)
        info = sf.info(wav_p) if os.path.exists(wav_p) else None
        dur = round(float(info.duration), 2) if info else 0.0
        meta.append({"id": cid, "voice": voice, "lang": lang, "text": text, "duration": dur})
    except Exception as e:
        meta.append({"id": cid, "voice": voice, "lang": lang, "text": text, "error": str(e)})
        print(f"FAIL {cid}: {e}", flush=True)
    if idx % 50 == 0 or idx == len(ITEMS):
        print(f"[${name}] Progress {idx}/{len(ITEMS)} | elapsed={time.time()-t0:.1f}s", flush=True)
with open(OUT + "/meta.json", "w", encoding="utf-8") as f:
    json.dump(meta, f, ensure_ascii=False, indent=2)
zip_p = "/kaggle/working/${name}.zip" if os.path.isdir("/kaggle/working") else "/content/${name}.zip"
with zipfile.ZipFile(zip_p, "w", zipfile.ZIP_DEFLATED) as zf:
    zf.write(OUT + "/meta.json", "meta.json")
    for m in meta:
        if "error" not in m and os.path.exists(f"{OUT}/mp3/{m['id']}.mp3"):
            zf.write(f"{OUT}/mp3/{m['id']}.mp3", f"mp3/{m['id']}.mp3")
ok = sum(1 for m in meta if "error" not in m)
print(f"DONE! ok={ok}/{len(ITEMS)} | zip={zip_p} | size={os.path.getsize(zip_p)}", flush=True)
if not os.path.isdir("/kaggle/working"):
    from google.colab import files
    files.download(zip_p)
`;
  const outPy = path.join(ROOT, `run_${name}.py`);
  fs.writeFileSync(outPy, py, "utf8");
  console.log(`Wrote ${outPy} (${Math.round(py.length / 1024)} KB, ${arr.length} clips)`);
}
