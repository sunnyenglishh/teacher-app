import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC_AUDIO = path.join(ROOT, "public/audio");
const VERSIONED_DIR = path.join(PUBLIC_AUDIO, "v");
const MANIFEST_PATH = path.join(PUBLIC_AUDIO, "manifest.json");

const ALLOWED_SPEAKERS = new Set([
  "satvik",
  "meethi",
  "guddi",
  "gappu",
  "scientist",
  "aryabhata",
  "danda_sir",
]);
const ALLOWED_LANGS = new Set(["hi", "en"]);
const ALLOWED_TTS_VOICES = new Set(["satvik", "ahana"]);

// Strict voice rules: prevents accidental wrong-gender/persona batch merges
const SPEAKER_TTS_ALLOWLIST = {
  satvik: ["satvik"],
  scientist: ["satvik"],
  aryabhata: ["satvik"],
  danda_sir: ["satvik"],
  gappu: ["satvik"],
  meethi: ["ahana"],
  guddi: ["ahana"],
};

const BITRATES_MPEG1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const BITRATES_MPEG2_L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
const SAMPLE_RATES = {
  3: [44100, 48000, 32000],
  2: [22050, 24000, 16000],
  0: [11025, 12000, 8000],
};

function getMp3DurationSec(buf) {
  let offset = 0;
  if (buf.length >= 10 && buf.toString("ascii", 0, 3) === "ID3") {
    const size =
      ((buf[6] & 0x7f) << 21) |
      ((buf[7] & 0x7f) << 14) |
      ((buf[8] & 0x7f) << 7) |
      (buf[9] & 0x7f);
    offset = 10 + size;
  }
  let frames = 0;
  let dur = 0;
  while (offset + 4 < buf.length) {
    if (buf[offset] !== 0xff || (buf[offset + 1] & 0xe0) !== 0xe0) {
      offset++;
      continue;
    }
    const ver = (buf[offset + 1] >> 3) & 0x03;
    const layer = (buf[offset + 1] >> 1) & 0x03;
    const brIdx = (buf[offset + 2] >> 4) & 0x0f;
    const srIdx = (buf[offset + 2] >> 2) & 0x03;
    const pad = (buf[offset + 2] >> 1) & 0x01;
    if (ver === 1 || layer !== 1 || brIdx === 0 || brIdx === 15 || srIdx === 3) {
      offset++;
      continue;
    }
    const isM1 = ver === 3;
    const br = (isM1 ? BITRATES_MPEG1_L3[brIdx] : BITRATES_MPEG2_L3[brIdx]) * 1000;
    const sr = SAMPLE_RATES[ver][srIdx];
    const spf = isM1 ? 1152 : 576;
    const len = Math.floor(((spf / 8) * br) / sr) + pad;
    if (len < 24 || offset + len > buf.length) break;
    frames++;
    dur += spf / sr;
    offset += len;
  }
  return frames > 0 ? dur : null;
}

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function collectExistingSpeakerHashes() {
  const map = new Map(); // sha256 -> { speaker, file }
  if (!fs.existsSync(VERSIONED_DIR)) return map;
  for (const speaker of fs.readdirSync(VERSIONED_DIR)) {
    const spDir = path.join(VERSIONED_DIR, speaker);
    if (!fs.statSync(spDir).isDirectory()) continue;
    for (const lang of fs.readdirSync(spDir)) {
      const langDir = path.join(spDir, lang);
      if (!fs.statSync(langDir).isDirectory()) continue;
      for (const f of fs.readdirSync(langDir)) {
        if (!f.endsWith(".mp3")) continue;
        const full = path.join(langDir, f);
        const h = sha256(fs.readFileSync(full));
        map.set(h, { speaker, file: `v/${speaker}/${lang}/${f}` });
      }
    }
  }
  return map;
}

function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const batchDirArg = args.find((a) => !a.startsWith("--"));
  if (!batchDirArg) {
    console.error("Usage: node tools/merge_audio_batch.mjs <audio-staging/batchId> [--dry-run]");
    process.exit(1);
  }

  const batchDir = path.resolve(batchDirArg);
  const batchFile = path.join(batchDir, "batch.json");
  if (!fs.existsSync(batchFile)) {
    console.error(`FAIL: Missing ${batchFile}`);
    process.exit(1);
  }

  const batch = JSON.parse(fs.readFileSync(batchFile, "utf-8").replace(/^\uFEFF/, ""));
  const errors = [];

  if (!batch.batchId || typeof batch.batchId !== "string") errors.push("Missing batchId");
  if (!ALLOWED_SPEAKERS.has(batch.speaker)) errors.push(`Disallowed speaker: ${batch.speaker}`);
  if (!ALLOWED_LANGS.has(batch.lang)) errors.push(`Disallowed lang: ${batch.lang}`);
  if (!ALLOWED_TTS_VOICES.has(batch.ttsVoice)) errors.push(`Disallowed ttsVoice: ${batch.ttsVoice}`);
  if (
    ALLOWED_SPEAKERS.has(batch.speaker) &&
    ALLOWED_TTS_VOICES.has(batch.ttsVoice) &&
    !SPEAKER_TTS_ALLOWLIST[batch.speaker].includes(batch.ttsVoice)
  ) {
    errors.push(`Voice mismatch: speaker="${batch.speaker}" cannot use ttsVoice="${batch.ttsVoice}"`);
  }
  if (!Array.isArray(batch.clips) || batch.clips.length === 0) {
    errors.push("batch.clips must be a non-empty array");
  }

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf-8"));
  const existingHashes = collectExistingSpeakerHashes();
  const diskMp3s = new Set(fs.readdirSync(batchDir).filter((f) => f.endsWith(".mp3")));
  const listedFiles = new Set();
  const prepared = [];

  for (const clip of batch.clips || []) {
    if (!clip.key || !clip.file || !clip.text) {
      errors.push(`Invalid clip entry: ${JSON.stringify(clip)}`);
      continue;
    }
    listedFiles.add(clip.file);
    const srcPath = path.join(batchDir, clip.file);
    if (!fs.existsSync(srcPath)) {
      errors.push(`Missing file on disk: ${clip.file}`);
      continue;
    }
    const buf = fs.readFileSync(srcPath);
    if (buf.length < 500) {
      errors.push(`Corrupt/tiny MP3 (<500B): ${clip.file} (${buf.length}B)`);
      continue;
    }
    const h = sha256(buf);
    const h8 = h.slice(0, 8);
    if (clip.sha256 && clip.sha256 !== h) {
      errors.push(`SHA-256 mismatch for ${clip.file}: expected ${clip.sha256}, got ${h}`);
    }
    const dur = getMp3DurationSec(buf);
    if (dur === null || dur < 0.2) {
      errors.push(`Invalid MP3 duration for ${clip.file}: ${dur}`);
    }

    // Prevent identical audio bytes from appearing under two different speakers!
    const prevHashOwner = existingHashes.get(h);
    if (prevHashOwner && prevHashOwner.speaker !== batch.speaker) {
      errors.push(
        `CROSS-SPEAKER DUPLICATE HASH: ${clip.file} matches ${prevHashOwner.file} (speaker="${prevHashOwner.speaker}")`
      );
    }

    // Guddi isolation guard: shifted audio MUST differ from raw Ahana source & stay within ±60ms!
    if (batch.speaker === "guddi" && clip.sourceSha256) {
      if (h === clip.sourceSha256) {
        errors.push(`GUDDI UNSHIFTED AUDIO: ${clip.file} matches raw Ahana sourceSha256!`);
      }
      if (typeof clip.sourceDuration === "number" && dur !== null && Math.abs(dur - clip.sourceDuration) > 0.06) {
        errors.push(
          `GUDDI DURATION DRIFT > 60ms: ${clip.file} src=${clip.sourceDuration.toFixed(3)}s vs out=${dur.toFixed(3)}s`
        );
      }
    }

    // Prevent silent overwrite of an existing manifest key without explicit replace: true
    const manifestKey =
      batch.speaker === "guddi"
        ? `guddi_${batch.lang}_${clip.key}`
        : clip.key;
    if (manifest[manifestKey] && !clip.replace && !batch.replace) {
      errors.push(`Key already exists without replace:true -> ${manifestKey}`);
    }

    prepared.push({
      clip,
      srcPath,
      destRel: `audio/v/${batch.speaker}/${batch.lang}/${clip.key}.${h8}.mp3`,
      destAbs: path.join(VERSIONED_DIR, batch.speaker, batch.lang, `${clip.key}.${h8}.mp3`),
      manifestKey,
      hash: h,
      duration: dur ?? 0,
    });
  }

  for (const extra of diskMp3s) {
    if (!listedFiles.has(extra)) {
      errors.push(`Unlisted MP3 in staging folder: ${extra}`);
    }
  }

  if (errors.length > 0) {
    console.error(`\nFAIL: Batch "${batch.batchId}" rejected (${errors.length} error(s))!`);
    for (const e of errors.slice(0, 30)) console.error(`  FAIL  ${e}`);
    process.exit(1);
  }

  console.log(`\nPASS: Batch "${batch.batchId}" validated (${prepared.length} clips, speaker=${batch.speaker}, lang=${batch.lang}, ttsVoice=${batch.ttsVoice}).`);
  if (dryRun) {
    console.log("Dry-run mode: zero files copied or modified.\n");
    return;
  }

  for (const item of prepared) {
    fs.mkdirSync(path.dirname(item.destAbs), { recursive: true });
    fs.copyFileSync(item.srcPath, item.destAbs);
    manifest[item.manifestKey] = {
      file: item.destRel,
      text: item.clip.text,
      duration: Number(item.duration.toFixed(2)),
      speaker: batch.speaker,
      lang: batch.lang,
      sha256: item.hash,
      ...(item.clip.mood ? { mood: item.clip.mood } : {}),
    };
  }

  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n", "utf-8");
  console.log(`Merged ${prepared.length} clip(s) into public/audio/v/${batch.speaker}/${batch.lang}/ and updated manifest.json.\n`);
}

main();
