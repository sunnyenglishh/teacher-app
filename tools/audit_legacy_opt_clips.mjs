#!/usr/bin/env node
/**
 * Audits ALL legacy `opt_*` / `en_opt_*` entries in `public/audio/manifest.json`
 * that do NOT point under `audio/v/`.
 *
 * Flags:
 *   1. Suspiciously short clips (`duration < 0.50s` — manifest or real MP3 duration)
 *   2. Numeric digit clips (`"0".."100"`) still pointing to legacy non-`v/` files
 *      instead of clean Batch 1 `count_*` / `mcount_*`
 *   3. Missing MP3 files on disk
 *
 * Usage:
 *   node D:\teacher-app\tools\audit_legacy_opt_clips.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST_PATH = path.join(ROOT, "public", "audio", "manifest.json");
const PUBLIC_DIR = path.join(ROOT, "public");
const SHORT_THRESHOLD_SEC = 0.5;

const BITRATES_MPEG1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const BITRATES_MPEG2_L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
const SAMPLE_RATES = {
  3: [44100, 48000, 32000],
  2: [22050, 24000, 16000],
  0: [11025, 12000, 8000],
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

function normalizeRel(filePath) {
  return String(filePath || "").replace(/\\/g, "/").replace(/^\/+/, "");
}

function isVersioned(filePath) {
  return normalizeRel(filePath).startsWith("audio/v/");
}

function isOptionKey(key) {
  return /^(en_)?opt_/.test(key);
}

function parseNumeric0To100(text) {
  const trimmed = String(text ?? "").trim();
  if (!/^(?:100|[1-9]?\d)$/.test(trimmed)) return null;
  return Number(trimmed);
}

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf-8"));
const entries = Object.entries(manifest);

// Index clean versioned Batch 1 count_* / mcount_* clips for replacement coverage lookup
const cleanCountKeys = new Map();
for (const [key, entry] of entries) {
  if (/^(en_)?m?count_\d+$/.test(key) && isVersioned(entry.file)) {
    cleanCountKeys.set(key, entry);
  }
}

const allOptEntries = entries.filter(([key]) => isOptionKey(key));
const versionedOptEntries = allOptEntries.filter(([, entry]) => isVersioned(entry.file));
const legacyOptEntries = allOptEntries.filter(([, entry]) => !isVersioned(entry.file));

const shortClips = [];
const numericClips = [];
const missingFiles = [];
const byLang = new Map();

for (const [key, entry] of legacyOptEntries) {
  const rel = normalizeRel(entry.file);
  const fullPath = path.join(PUBLIC_DIR, rel);
  const exists = Boolean(rel) && fs.existsSync(fullPath);
  const manifestDur = typeof entry.duration === "number" ? entry.duration : Number(entry.duration ?? NaN);
  const lang = String(entry.lang || (key.startsWith("en_") ? "en" : "hi"));
  const voice = String(entry.voice || entry.speaker || "unknown");
  const text = String(entry.text ?? "").trim();

  byLang.set(lang, (byLang.get(lang) || 0) + 1);

  let realDur = null;
  let byteSize = 0;
  if (exists) {
    const buf = fs.readFileSync(fullPath);
    byteSize = buf.length;
    realDur = getMp3DurationSec(buf);
  }

  const numVal = parseNumeric0To100(text);
  const isNumeric = numVal !== null;
  const isShortManifest = Number.isFinite(manifestDur) && manifestDur < SHORT_THRESHOLD_SEC;
  const isShortReal = realDur !== null && realDur < SHORT_THRESHOLD_SEC;
  const isShort = isShortManifest || isShortReal;

  const isMeethiKey = voice.toLowerCase() === "ahana" || /^(en_)?opt_f_/.test(key);
  let cleanReplacementKey = null;
  if (isNumeric && numVal >= 1 && numVal <= 100) {
    const candidate = `${lang === "en" ? "en_" : ""}${isMeethiKey ? "mcount_" : "count_"}${numVal}`;
    if (cleanCountKeys.has(candidate)) cleanReplacementKey = candidate;
  }

  const flags = [];
  if (!exists) flags.push("MISSING");
  if (isShort) flags.push("SHORT<0.50s");
  if (isNumeric) flags.push(`NUM(${numVal})`);

  const record = {
    key,
    file: rel,
    lang,
    voice,
    text,
    manifestDur: Number.isFinite(manifestDur) ? manifestDur : null,
    realDur: realDur !== null ? Number(realDur.toFixed(3)) : null,
    effectiveDur: Math.min(
      Number.isFinite(manifestDur) ? manifestDur : Infinity,
      realDur !== null ? realDur : Infinity,
    ),
    byteSize,
    exists,
    isShort,
    isNumeric,
    numVal,
    cleanReplacementKey,
    flags,
  };

  if (!exists) missingFiles.push(record);
  if (isShort) shortClips.push(record);
  if (isNumeric) numericClips.push(record);
}

shortClips.sort((a, b) => a.effectiveDur - b.effectiveDur || a.key.localeCompare(b.key));
numericClips.sort((a, b) => a.numVal - b.numVal || a.lang.localeCompare(b.lang) || a.key.localeCompare(b.key));

const numericWithCleanReplacement = numericClips.filter((c) => c.cleanReplacementKey !== null);
const numericZero = numericClips.filter((c) => c.numVal === 0);
const numericWithoutReplacement = numericClips.filter((c) => c.numVal > 0 && c.cleanReplacementKey === null);
const shortAndNumeric = shortClips.filter((c) => c.isNumeric);

console.log("=== Legacy Option Clip Audit (non-audio/v/) ===\n");
console.log(`Manifest path:                 ${MANIFEST_PATH}`);
console.log(`Total manifest entries:        ${entries.length}`);
console.log(`Total opt_* / en_opt_* keys:   ${allOptEntries.length}`);
console.log(`  Under audio/v/ (clean):      ${versionedOptEntries.length}`);
console.log(`  Legacy non-audio/v/:         ${legacyOptEntries.length}`);
console.log(
  `  By language:                 ${[...byLang.entries()].map(([k, v]) => `${k}=${v}`).join(", ")}`,
);
console.log(`Versioned count_*/mcount_*:    ${cleanCountKeys.size}`);
console.log("\n--- Flagged Counts ---");
console.log(`Suspiciously short (<0.50s):   ${shortClips.length}`);
console.log(`Numeric digits ("0".."100"):   ${numericClips.length}`);
console.log(`  With clean v/ replacement:   ${numericWithCleanReplacement.length}`);
console.log(`  Digit "0" (no count_0):      ${numericZero.length}`);
console.log(`  1..100 missing v/ count_*:   ${numericWithoutReplacement.length}`);
console.log(`Short AND numeric:             ${shortAndNumeric.length}`);
console.log(`Missing MP3 files on disk:     ${missingFiles.length}`);

console.log("\n--- Top 15 Shortest / Worst Legacy Option Clips ---");
const top15 = shortClips.length > 0 ? shortClips.slice(0, 15) : [...legacyOptEntries].slice(0, 15);
if (shortClips.length === 0) {
  console.log("  (None < 0.50s found!)");
} else {
  for (let i = 0; i < top15.length; i++) {
    const c = top15[i];
    const mStr = c.manifestDur !== null ? `${c.manifestDur.toFixed(2)}s` : "n/a";
    const rStr = c.realDur !== null ? `${c.realDur.toFixed(2)}s` : "n/a";
    const repl = c.cleanReplacementKey ? ` -> clean:${c.cleanReplacementKey}` : "";
    console.log(
      `  ${String(i + 1).padStart(2)}. ${c.key.padEnd(20)} | ${c.lang}/${c.voice.padEnd(7)} | ` +
      `dur=${mStr} (mp3=${rStr}) | text="${c.text}" | [${c.flags.join(", ")}]${repl}`,
    );
  }
}

console.log("\n--- Numeric \"0\"..\"100\" Legacy Option Summary (sample up to 20) ---");
if (numericClips.length === 0) {
  console.log("  (None found!)");
} else {
  for (const c of numericClips.slice(0, 20)) {
    const mStr = c.manifestDur !== null ? `${c.manifestDur.toFixed(2)}s` : "n/a";
    const repl = c.cleanReplacementKey ? ` -> clean:${c.cleanReplacementKey}` : " -> NO v/ replacement";
    console.log(
      `  ${c.key.padEnd(20)} | ${c.lang}/${c.voice.padEnd(7)} | num=${String(c.numVal).padStart(3)} | ` +
      `dur=${mStr} | [${c.flags.join(", ")}]${repl}`,
    );
  }
  if (numericClips.length > 20) {
    console.log(`  ... and ${numericClips.length - 20} more numeric legacy opt clips`);
  }
}

if (missingFiles.length > 0) {
  console.log("\n--- Missing MP3 Files on Disk ---");
  for (const c of missingFiles.slice(0, 20)) {
    console.log(`  MISSING ${c.key} -> ${c.file}`);
  }
  if (missingFiles.length > 20) {
    console.log(`  ... and ${missingFiles.length - 20} more missing files`);
  }
}
