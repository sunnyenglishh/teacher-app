import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const ROOT = "D:\\teacher-app";
const AUDIO_DIR = path.join(ROOT, "public", "audio");
const MANIFEST_PATH = path.join(AUDIO_DIR, "manifest.json");
const SCRATCH = path.join(
  "C:\\Users\\Admin\\.gemini\\antigravity\\brain\\5ecac9c6-8436-48b2-915e-4e1b15e5352a\\scratch",
  "merge_tmp"
);

const zips = process.argv.slice(2);
if (zips.length === 0) {
  console.error("Usage: node tools/merge_voice_zip.mjs <zip1> [zip2 ...]");
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
let totalAdded = 0;
let totalUpdated = 0;
let totalErrors = 0;

for (const zipPath of zips) {
  const tag = path.basename(zipPath, ".zip");
  const extractDir = path.join(SCRATCH, tag);
  fs.rmSync(extractDir, { recursive: true, force: true });
  fs.mkdirSync(extractDir, { recursive: true });

  console.log(`\nExtracting ${path.basename(zipPath)}...`);
  execFileSync(
    "powershell",
    [
      "-NoProfile",
      "-Command",
      `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${extractDir.replace(/'/g, "''")}' -Force`,
    ],
    { stdio: "inherit" }
  );

  // Locate meta.json (may be at root or inside subfolder)
  let metaPath = path.join(extractDir, "meta.json");
  if (!fs.existsSync(metaPath)) {
    const sub = fs.readdirSync(extractDir).find((d) => fs.existsSync(path.join(extractDir, d, "meta.json")));
    if (sub) metaPath = path.join(extractDir, sub, "meta.json");
  }
  if (!fs.existsSync(metaPath)) {
    throw new Error(`meta.json not found in ${zipPath}`);
  }
  const baseDir = path.dirname(metaPath);
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));

  let merged = 0;
  let skipped = 0;
  for (const item of meta) {
    if (item.error) {
      totalErrors++;
      console.warn(`  SKIP ERROR ${item.id}: ${item.error}`);
      skipped++;
      continue;
    }
    const srcMp3 = path.join(baseDir, "mp3", `${item.id}.mp3`);
    if (!fs.existsSync(srcMp3)) {
      totalErrors++;
      console.warn(`  MISSING MP3 ${item.id}`);
      skipped++;
      continue;
    }
    const destMp3 = path.join(AUDIO_DIR, `${item.id}.mp3`);
    const buf = fs.readFileSync(srcMp3);
    const sha256 = crypto.createHash("sha256").update(buf).digest("hex");
    fs.writeFileSync(destMp3, buf);

    const existed = Boolean(manifest[item.id]);
    manifest[item.id] = {
      file: `audio/${item.id}.mp3`,
      text: item.text,
      duration: typeof item.duration === "number" && item.duration > 0 ? Number(item.duration.toFixed(2)) : (manifest[item.id]?.duration ?? 0),
      lang: item.lang || "hi",
      voice: item.voice || "Satvik",
      engine: "maya2",
      model: "maya2-native",
      lufs: -14,
      sha256,
    };
    if (existed) totalUpdated++;
    else totalAdded++;
    merged++;
  }
  console.log(`  Merged ${merged} clips from ${tag} (skipped=${skipped})`);
}

fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log(`\nDONE! Added=${totalAdded} | Updated=${totalUpdated} | Errors=${totalErrors} | Total manifest keys=${Object.keys(manifest).length}`);
