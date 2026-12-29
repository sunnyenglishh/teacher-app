/**
 * One-command extractor & merger for the 4 Batch 1 Kaggle/Colab zip archives:
 *   - 2027-01-batch1-satvik-hi.zip
 *   - 2027-01-batch1-satvik-en.zip
 *   - 2027-01-batch1-meethi-hi.zip
 *   - 2027-01-batch1-meethi-en.zip
 *
 * Looks inside audio-staging/ (or C:\Users\Admin\Downloads) for those zips,
 * extracts each into audio-staging/<batchId>/, validates via merge_audio_batch.mjs --dry-run,
 * and (when run without --dry-run) merges into public/audio/v/ + manifest.json.
 *
 * Usage:
 *   node tools/merge_batch1_zips.mjs --dry-run
 *   node tools/merge_batch1_zips.mjs
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STAGING = path.join(ROOT, "audio-staging");
const DOWNLOADS = path.join(process.env.USERPROFILE || "C:\\Users\\Admin", "Downloads");
const MERGE_SCRIPT = path.join(ROOT, "tools/merge_audio_batch.mjs");

const EXPECTED_BATCHES = [
  "2027-01-batch1-satvik-hi",
  "2027-01-batch1-satvik-en",
  "2027-01-batch1-meethi-hi",
  "2027-01-batch1-meethi-en",
];

const dryRun = process.argv.includes("--dry-run");
fs.mkdirSync(STAGING, { recursive: true });

let found = 0;
let merged = 0;
const missing = [];

for (const batchId of EXPECTED_BATCHES) {
  const targetDir = path.join(STAGING, batchId);
  const candidates = [
    path.join(STAGING, `${batchId}.zip`),
    path.join(DOWNLOADS, `${batchId}.zip`),
  ];
  const zipPath = candidates.find((p) => fs.existsSync(p));

  if (!zipPath && !fs.existsSync(path.join(targetDir, "batch.json"))) {
    missing.push(batchId);
    continue;
  }

  found++;
  if (zipPath) {
    fs.rmSync(targetDir, { recursive: true, force: true });
    fs.mkdirSync(targetDir, { recursive: true });
    console.log(`\nExtracting ${path.basename(zipPath)} -> ${targetDir}`);
    execFileSync(
      "powershell",
      ["-NoProfile", "-Command", `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${targetDir.replace(/'/g, "''")}' -Force`],
      { stdio: "inherit" },
    );
  }

  const batchJson = JSON.parse(fs.readFileSync(path.join(targetDir, "batch.json"), "utf8").replace(/^\uFEFF/, ""));
  console.log(
    `Batch ${batchId}: ${batchJson.clips?.length ?? 0} mastered, ${batchJson.manualReview?.length ?? 0} manualReview`,
  );
  if (batchJson.manualReview?.length) {
    console.log(`  Review keys: ${batchJson.manualReview.map((x) => x.key).join(", ")}`);
  }

  const args = [MERGE_SCRIPT, targetDir];
  if (dryRun) args.push("--dry-run");
  execFileSync(process.execPath, args, { stdio: "inherit", cwd: ROOT });
  merged++;
}

console.log(`\n=== SUMMARY (${dryRun ? "DRY-RUN" : "MERGE"}) ===`);
console.log(`Found & processed: ${merged}/${EXPECTED_BATCHES.length}`);
if (missing.length) {
  console.log(`Missing zips: ${missing.join(", ")}`);
  console.log(`Place downloaded zips into ${STAGING} or ${DOWNLOADS} and re-run.`);
}
