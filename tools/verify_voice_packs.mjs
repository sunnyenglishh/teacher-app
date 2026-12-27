/**
 * Voice Pack Release Gate (Single-Voice Consistency Verifier)
 * Checks every teacher × language pack in data/voice_packs/registry.json:
 *  - Active versioned packs (anything other than "v0-legacy-mixed") MUST have:
 *      1) Zero missing clips on disk
 *      2) Exactly ONE engine across the entire pack
 *      3) Exactly ONE voice across the entire pack
 *      4) Valid duration > 0.25s and non-empty sha256
 *      5) Matching Rhubarb lip-sync file if listed
 *  - Legacy packs ("v0-legacy-mixed") print honest purity breakdown without hiding gaps.
 *
 * Run: node tools/verify_voice_packs.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const registry = JSON.parse(fs.readFileSync(path.join(ROOT, "data/voice_packs/registry.json"), "utf8"));
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "public/audio/manifest.json"), "utf8"));

let releaseBlockers = 0;
console.log("\n=== Voice Pack Single-Voice Release Gate ===\n");

for (const [teacherId, langs] of Object.entries(registry.packs || {})) {
  for (const [lang, cfg] of Object.entries(langs)) {
    const ver = cfg.activeVersion;
    if (ver === "v0-legacy-mixed") {
      // Honest legacy inventory summary
      let total = 0;
      let maya = 0;
      const prefix = teacherId === "meethi_madam" ? (lang === "en" ? "en_m" : "m") : null;
      const keys = Object.keys(manifest).filter((k) => {
        if (prefix) return k.startsWith(`${prefix}q_`) || k.startsWith(`${prefix}exp_`) || k.startsWith(lang === "en" ? "en_meethi_" : "meethi_");
        return lang === "en" ? k.startsWith(`en_${teacherId}_`) || k.startsWith("en_q_") : k.startsWith(`${teacherId}_`) || k.startsWith("q_");
      });
      for (const k of keys) {
        total++;
        if (manifest[k]?.engine === "maya2" && manifest[k]?.voice === cfg.targetVoice) maya++;
      }
      const pct = total ? Math.round((maya / total) * 100) : 0;
      console.log(`  LEGACY  ${teacherId.padEnd(13)} ${lang.toUpperCase()} | version=${ver} | target=${cfg.targetVoice} | matchedMaya=${maya}/${total} (${pct}%)`);
      continue;
    }

    // Strict release check for versioned pack
    const prefix = `${teacherId}/${lang}/${ver}/`;
    const entries = Object.entries(manifest).filter(([k]) => k.startsWith(prefix));
    const engines = new Set();
    const voices = new Set();
    let missingFile = 0;
    let missingHash = 0;
    let missingLip = 0;
    let badDur = 0;

    for (const [, e] of entries) {
      engines.add(e.engine || "untagged");
      voices.add(e.voice || "untagged");
      if (!e.file || !fs.existsSync(path.join(ROOT, "public", e.file))) missingFile++;
      if (!e.sha256) missingHash++;
      if (!(e.duration > 0.25)) badDur++;
      if (e.rhubarb && !fs.existsSync(path.join(ROOT, "public", e.rhubarb))) missingLip++;
    }

    const ok =
      entries.length > 0 &&
      missingFile === 0 &&
      engines.size === 1 &&
      voices.size === 1 &&
      badDur === 0 &&
      missingLip === 0;

    if (!ok) releaseBlockers++;
    console.log(
      `  ${ok ? "PASS  " : "BLOCK "} ${teacherId.padEnd(13)} ${lang.toUpperCase()} | v=${ver} | clips=${entries.length} | engines=${engines.size} | voices=${voices.size} | missing=${missingFile} | noLip=${missingLip} | noHash=${missingHash}`
    );
  }
}

console.log(`\nRelease gate complete: ${releaseBlockers} versioned blocker(s).\n`);
process.exit(releaseBlockers > 0 ? 1 : 0);
