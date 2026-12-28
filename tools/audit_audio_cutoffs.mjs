import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST_PATH = path.join(ROOT, "public/audio/manifest.json");
const SRC_DIR = path.join(ROOT, "src");

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf-8"));

// Minimal MPEG Layer III (MP3) duration reader — zero external deps!
const BITRATES_MPEG1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const BITRATES_MPEG2_L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
const SAMPLE_RATES = {
  3: [44100, 48000, 32000], // MPEG1
  2: [22050, 24000, 16000], // MPEG2
  0: [11025, 12000, 8000],  // MPEG2.5
};

function skipId3v2(buf) {
  if (buf.length >= 10 && buf.toString("ascii", 0, 3) === "ID3") {
    const size =
      ((buf[6] & 0x7f) << 21) |
      ((buf[7] & 0x7f) << 14) |
      ((buf[8] & 0x7f) << 7) |
      (buf[9] & 0x7f);
    return 10 + size;
  }
  return 0;
}

function getMp3DurationSec(buf) {
  let offset = skipId3v2(buf);
  let totalFrames = 0;
  let totalDuration = 0;

  while (offset + 4 < buf.length) {
    if (buf[offset] !== 0xff || (buf[offset + 1] & 0xe0) !== 0xe0) {
      offset++;
      continue;
    }
    const verBits = (buf[offset + 1] >> 3) & 0x03;
    const layerBits = (buf[offset + 1] >> 1) & 0x03;
    const brIdx = (buf[offset + 2] >> 4) & 0x0f;
    const srIdx = (buf[offset + 2] >> 2) & 0x03;
    const pad = (buf[offset + 2] >> 1) & 0x01;

    if (verBits === 1 || layerBits !== 1 || brIdx === 0 || brIdx === 15 || srIdx === 3) {
      offset++;
      continue;
    }

    const isMpeg1 = verBits === 3;
    const bitrate = (isMpeg1 ? BITRATES_MPEG1_L3[brIdx] : BITRATES_MPEG2_L3[brIdx]) * 1000;
    const sampleRate = SAMPLE_RATES[verBits][srIdx];
    const samplesPerFrame = isMpeg1 ? 1152 : 576;
    const frameLen = Math.floor(((samplesPerFrame / 8) * bitrate) / sampleRate) + pad;

    if (frameLen < 24 || offset + frameLen > buf.length) break;

    totalFrames++;
    totalDuration += samplesPerFrame / sampleRate;
    offset += frameLen;
  }

  return totalFrames > 0 ? totalDuration : null;
}

function classify(id) {
  if (id.startsWith("pick_")) return "pick";
  if (/^(intro|en_.*_intro|meethi_intro|.*welcome)/.test(id)) return "intro";
  if (/happy|correct|_ok_|streak|^name_/.test(id)) return "praise";
  if (/angry|wrong|_no_|rare_/.test(id)) return "wrong";
  if (/outro|farewell/.test(id)) return "farewell";
  if (/^touch_/.test(id)) return "touch";
  if (/count_/.test(id)) return "count";
  if (/^(en_)?m?q_\d+/.test(id)) return "question";
  if (/^(en_)?m?exp_\d+/.test(id)) return "explanation";
  if (/^(en_)?opt_/.test(id)) return "option";
  return "other";
}

function walkTsFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkTsFiles(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const errors = [];
const warnings = [];
const stats = {};
let checkedFiles = 0;

for (const [id, entry] of Object.entries(manifest)) {
  const cat = classify(id);
  if (!stats[cat]) stats[cat] = { count: 0, min: Infinity, max: 0, sum: 0, maxId: "", minId: "" };
  const d = Number(entry.duration ?? 0);
  stats[cat].count++;
  stats[cat].sum += d;
  if (d > stats[cat].max) {
    stats[cat].max = d;
    stats[cat].maxId = id;
  }
  if (d < stats[cat].min) {
    stats[cat].min = d;
    stats[cat].minId = id;
  }

  const rel = String(entry.file || "").replace(/^\/+/, "");
  const fullPath = path.join(ROOT, "public", rel);
  if (!fs.existsSync(fullPath)) {
    errors.push(`MISSING MP3: ${id} -> ${fullPath}`);
    continue;
  }
  const buf = fs.readFileSync(fullPath);
  if (buf.length < 500) {
    errors.push(`CORRUPT/TINY MP3: ${id} (${buf.length}B)`);
    continue;
  }
  checkedFiles++;

  const realSec = getMp3DurationSec(buf);
  if (realSec === null) {
    warnings.push(`UNPARSED MP3 HEADER: ${id} (${rel})`);
    continue;
  }

  // CRITICAL: if manifest duration is shorter than real MP3 by > 0.25s, duration-based caps could clip the end!
  if (d + 0.25 < realSec) {
    errors.push(
      `MANIFEST TOO SHORT (cutoff risk!): ${id} manifest=${d.toFixed(2)}s vs real=${realSec.toFixed(2)}s`
    );
  } else if (d - 2.0 > realSec) {
    warnings.push(
      `MANIFEST MUCH LONGER: ${id} manifest=${d.toFixed(2)}s vs real=${realSec.toFixed(2)}s`
    );
  }

  // Heuristic check for abnormally truncated TTS MP3 (very long text with ultra-short audio)
  const textLen = String(entry.text || "").trim().length;
  if (textLen >= 25 && realSec < Math.min(0.85, textLen * 0.02)) {
    warnings.push(
      `POSSIBLE TRUNCATED TTS: ${id} len=${textLen} chars but real=${realSec.toFixed(2)}s ("${entry.text.slice(0, 40)}")`
    );
  }
}

const globalMaxSec = Math.max(...Object.values(stats).map((s) => s.max));

// Static source-code gate: detect hardcoded Promise.race([audioEngine.playClip(...), sleep(N)])
for (const file of walkTsFiles(SRC_DIR)) {
  const src = fs.readFileSync(file, "utf-8");
  const rel = path.relative(ROOT, file).replace(/\\/g, "/");
  const raceRe = /Promise\.race\(\s*\[\s*audioEngine\.play(?:Clip|DirectUrl)\([^)]*\)\s*,\s*sleep\((\d+)\)/g;
  let m;
  while ((m = raceRe.exec(src)) !== null) {
    const capMs = Number(m[1]);
    const lineNo = src.slice(0, m.index).split("\n").length;
    if (capMs < globalMaxSec * 1000) {
      errors.push(
        `HARDCODED PLAYBACK CUTOFF: ${rel}:${lineNo} uses sleep(${capMs})ms which is shorter than longest clip (${globalMaxSec.toFixed(2)}s)!`
      );
    }
  }
}

// Verify audioEngine.ts safety timer has >= 500ms margin past buf.duration
const engineSrc = fs.readFileSync(path.join(ROOT, "src/lib/audioEngine.ts"), "utf-8");
const safetyMatch = engineSrc.match(/buf\.duration\s*\*\s*1000\)?\s*\+\s*(\d+)/);
if (!safetyMatch) {
  errors.push("MISSING DURATION-BASED SAFETY TIMER in src/lib/audioEngine.ts!");
} else if (Number(safetyMatch[1]) < 500) {
  errors.push(
    `SAFETY TIMER MARGIN TOO TIGHT in src/lib/audioEngine.ts: +${safetyMatch[1]}ms (need >= +500ms)`
  );
}

console.log("\n=== Offline Audio Cutoff Verification Pipeline ===\n");
console.log(`MP3 files checked: ${checkedFiles}/${Object.keys(manifest).length}`);
console.log(`Safety timer margin: +${safetyMatch ? safetyMatch[1] : "MISSING"}ms\n`);
console.log("Category       Count   Min      Avg      Max      Longest Clip");
console.log("--------------------------------------------------------------------");
for (const [cat, s] of Object.entries(stats).sort((a, b) => b[1].max - a[1].max)) {
  const avg = s.sum / s.count;
  console.log(
    `${cat.padEnd(14)} ${String(s.count).padEnd(7)} ${s.min.toFixed(2).padEnd(8)} ${avg.toFixed(2).padEnd(8)} ${s.max.toFixed(2).padEnd(8)} ${s.maxId}`
  );
}

if (warnings.length > 0) {
  console.log(`\nWarnings (${warnings.length}):`);
  for (const w of warnings.slice(0, 15)) console.log(`  WARN  ${w}`);
  if (warnings.length > 15) console.log(`  ... and ${warnings.length - 15} more`);
}

if (errors.length > 0) {
  console.error(`\nFAIL: ${errors.length} cutoff issue(s) found!`);
  for (const e of errors.slice(0, 30)) console.error(`  FAIL  ${e}`);
  if (errors.length > 30) console.error(`  ... and ${errors.length - 30} more`);
  process.exit(1);
}

console.log(`\nPASS: Zero code-level or manifest-duration audio cutoffs found! (Errors=0, Warnings=${warnings.length})\n`);
