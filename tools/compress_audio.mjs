import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const AUDIO_DIR = path.join(process.cwd(), "public", "audio");
const OPUS_DIR = path.join(AUDIO_DIR, "opus");

const CONCURRENCY = Math.max(2, Math.min(os.cpus().length || 4, 6));

async function encodeOne(fileName) {
  const inputPath = path.join(AUDIO_DIR, fileName);
  const outName = fileName.replace(/\.mp3$/i, ".opus");
  const outputPath = path.join(OPUS_DIR, outName);

  const inStat = fs.statSync(inputPath);
  if (fs.existsSync(outputPath)) {
    const outStat = fs.statSync(outputPath);
    if (outStat.mtimeMs >= inStat.mtimeMs && outStat.size > 0) {
      return { skipped: true, inBytes: inStat.size, outBytes: outStat.size };
    }
  }

  const isBgm = fileName === "bgm.mp3";
  const args = [
    "-y",
    "-v",
    "error",
    "-i",
    inputPath,
    "-map_metadata",
    "-1",
    "-vn",
    "-ac",
    "1",
    "-ar",
    "24000",
    "-af",
    isBgm ? "loudnorm=I=-20:TP=-2.0:LRA=9" : "loudnorm=I=-16:TP=-1.5:LRA=11",
    "-c:a",
    "libopus",
    "-b:a",
    isBgm ? "32k" : "24k",
    "-vbr",
    "on",
    "-compression_level",
    "10",
    "-application",
    isBgm ? "audio" : "voip",
    outputPath,
  ];

  await execFileAsync("ffmpeg", args);
  const outStat = fs.statSync(outputPath);
  return { skipped: false, inBytes: inStat.size, outBytes: outStat.size };
}

async function main() {
  fs.mkdirSync(OPUS_DIR, { recursive: true });
  const files = fs.readdirSync(AUDIO_DIR).filter((f) => f.toLowerCase().endsWith(".mp3")).sort();

  let index = 0;
  let totalIn = 0;
  let totalOut = 0;
  let encoded = 0;
  let skipped = 0;

  async function worker() {
    while (true) {
      const i = index++;
      if (i >= files.length) break;
      const f = files[i];
      const res = await encodeOne(f);
      totalIn += res.inBytes;
      totalOut += res.outBytes;
      if (res.skipped) skipped++;
      else encoded++;
    }
  }

  const t0 = Date.now();
  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
  const pct = totalIn > 0 ? (((totalIn - totalOut) / totalIn) * 100).toFixed(1) : "0";

  console.log(
    `Opus encoding complete in ${elapsed}s | files=${files.length} (encoded=${encoded}, skipped=${skipped})`
  );
  console.log(
    `Size: ${(totalIn / 1048576).toFixed(2)} MB (MP3) -> ${(totalOut / 1048576).toFixed(2)} MB (Opus) | saved ${pct}%`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
