import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST_PATH = path.join(ROOT, "public/audio/manifest.json");
const LIPSYNC_DIR = path.join(ROOT, "public/audio/lipsync");
const SHARDS_DIR = path.join(ROOT, "public/audio/shards");
const INDEX_PATH = path.join(ROOT, "public/audio/index.json");

const TEACHERS = ["scientist", "aryabhata", "danda_sir", "meethi_madam", "gappu_robot", "guddi", "sheru"];
const LANGS = ["hi", "en"];

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf-8"));
const existingLipsync = new Set(
  fs.existsSync(LIPSYNC_DIR)
    ? fs.readdirSync(LIPSYNC_DIR).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5))
    : []
);

const optMaps = {
  male_hi: JSON.parse(fs.readFileSync(path.join(ROOT, "data/option_audio_map.json"), "utf-8")),
  female_hi: JSON.parse(fs.readFileSync(path.join(ROOT, "data/option_audio_map_hi_female.json"), "utf-8")),
  male_en: JSON.parse(fs.readFileSync(path.join(ROOT, "data/option_audio_map_en_male.json"), "utf-8")),
  female_en: JSON.parse(fs.readFileSync(path.join(ROOT, "data/option_audio_map_en.json"), "utf-8")),
};

fs.mkdirSync(SHARDS_DIR, { recursive: true });

const version = "v13";
const index = { version, shards: {} };

for (const teacher of TEACHERS) {
  const isFemale = teacher === "meethi_madam" || teacher === "guddi";
  const isGuddi = teacher === "guddi";
  for (const lang of LANGS) {
    const shard = {};
    const optMap = optMaps[`${isFemale ? "female" : "male"}_${lang}`];
    const optIds = new Set(Object.values(optMap));

    for (const [id, entry] of Object.entries(manifest)) {
      if (!entry || !entry.file) continue;

      const isEn = id.startsWith("beh_")
        ? entry.lang === "en"
        : id.startsWith("en_") || id.endsWith("_en");
      if (lang === "en" && !isEn && !optIds.has(id)) continue;
      if (lang === "hi" && isEn && !optIds.has(id)) continue;

      // Teacher-specific behavior clips stay strictly isolated per teacher
      if (id.startsWith("beh_") && !id.startsWith(`beh_${teacher}_`)) continue;

      // Teacher-specific subject intros & slate guidance stay isolated per speaker/teacher
      if (id.startsWith("subintro_") && !id.startsWith(`subintro_${teacher}_`)) continue;
      if (id.startsWith("slate_")) {
        const wantSlate = isGuddi
          ? "slate_guddi_"
          : teacher === "sheru"
            ? "slate_sheru_"
            : isFemale
              ? "slate_meethi_"
              : "slate_satvik_";
        if (!id.startsWith(wantSlate)) continue;
      }

      // Keep teacher-specific isolation (zero unused clips in shard!)
      if (isFemale) {
        if (
          id.startsWith("q_") ||
          id.startsWith("exp_") ||
          id.startsWith("count_") ||
          id.startsWith("angry_") ||
          id.startsWith("happy_") ||
          id.startsWith("arya_") ||
          id.startsWith("danda_") ||
          id.startsWith("rare_") ||
          id.startsWith("intro") ||
          id.startsWith("outro_") ||
          id === "sneeze" ||
          id === "streak_3"
        ) {
          continue;
        }
        if (id.startsWith("touch_") && !id.startsWith(`touch_${teacher}_`)) continue;
        if (id.startsWith("pick_") && !id.startsWith(`pick_${teacher}_`)) continue;
        if (!isGuddi && (id.startsWith("guddi_") || id.startsWith("en_guddi_"))) continue;
        if (isGuddi && (id.startsWith("meethi_") || id.startsWith("en_meethi_"))) continue;
        if (id.startsWith("en_q_") || id.startsWith("en_exp_") || id.startsWith("en_count_")) continue;
      } else {
        if (
          id.startsWith("mq_") ||
          id.startsWith("mexp_") ||
          id.startsWith("mcount_") ||
          id.startsWith("meethi_") ||
          id.startsWith("en_meethi_") ||
          id.startsWith("guddi_") ||
          id.startsWith("en_guddi_") ||
          id.startsWith("hi_opt_f_") ||
          id.startsWith("en_mq_") ||
          id.startsWith("en_mexp_") ||
          id.startsWith("en_mcount_")
        ) {
          continue;
        }
        if (id.startsWith("en_opt_") && !id.startsWith("en_opt_m_")) continue;
        if (id.startsWith("touch_") && !id.startsWith(`touch_${teacher}_`)) continue;
        if (id.startsWith("pick_") && !id.startsWith(`pick_${teacher}_`)) continue;
        if (teacher !== "aryabhata" && (id.startsWith("arya_") || id === "intro_aryabhata")) continue;
        if (teacher !== "danda_sir" && id.startsWith("danda_")) continue;
        if (teacher !== "sheru" && (id.startsWith("sheru_") || id.startsWith("en_sheru_"))) continue;
        if (isFemale && (id.startsWith("sheru_") || id.startsWith("en_sheru_"))) continue;
      }

      const filePath = entry.file.startsWith("/") ? entry.file : `/${entry.file}`;
      const hasLs = existingLipsync.has(id);
      shard[id] = {
        file: filePath,
        text: entry.text || "",
        duration: entry.duration || 1.2,
        ...(hasLs ? { rhubarb: `/audio/lipsync/${id}.json` } : {}),
        ...(entry.mood ? { mood: entry.mood } : {}),
      };
    }

    const outName = `${teacher}_${lang}.json`;
    const outPath = path.join(SHARDS_DIR, outName);
    const json = JSON.stringify(shard);
    fs.writeFileSync(outPath, json, "utf-8");
    index.shards[`${teacher}_${lang}`] = {
      path: `/audio/shards/${outName}`,
      count: Object.keys(shard).length,
      bytes: Buffer.byteLength(json),
    };
  }
}

fs.writeFileSync(INDEX_PATH, JSON.stringify(index, null, 2) + "\n", "utf-8");
console.log("Built audio shards:", Object.entries(index.shards).map(([k, v]) => `${k}: ${v.count} clips (${Math.round(v.bytes / 1024)} KB)`).join("\n"));
