import fs from "node:fs";
import path from "node:path";

const ROOT = "D:\\teacher-app";
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "public", "audio", "manifest.json"), "utf8"));
const qs = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "questions.json"), "utf8"));
const hq = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "hard_questions.json"), "utf8"));
const allQs = [...qs, ...hq];

const optMaps = {
  male_hi: JSON.parse(fs.readFileSync(path.join(ROOT, "data", "option_audio_map.json"), "utf8")),
  female_hi: JSON.parse(fs.readFileSync(path.join(ROOT, "data", "option_audio_map_hi_female.json"), "utf8")),
  male_en: JSON.parse(fs.readFileSync(path.join(ROOT, "data", "option_audio_map_en_male.json"), "utf8")),
  female_en: JSON.parse(fs.readFileSync(path.join(ROOT, "data", "option_audio_map_en.json"), "utf8")),
};

const TEACHERS = [
  { id: "meethi_madam", voice: "Ahana", isMeethi: true },
  { id: "scientist", voice: "Satvik", isMeethi: false },
  { id: "aryabhata", voice: "Satvik", isMeethi: false },
  { id: "danda_sir", voice: "Satvik", isMeethi: false },
  { id: "gappu_robot", voice: "Satvik", isMeethi: false },
];

function checkClip(id, targetVoice) {
  const e = manifest[id];
  if (!e || !e.file) return "missing";
  const abs = path.join(ROOT, "public", String(e.file).replace(/^\/+/, ""));
  if (!fs.existsSync(abs) || fs.statSync(abs).size <= 512) return "missing_disk";
  if (e.engine !== "maya2" || e.voice !== targetVoice) return `mismatch(${e.voice || e.engine || "legacy"})`;
  return "ok";
}

function summarizeIds(ids, targetVoice) {
  let ok = 0;
  let bad = 0;
  const badSamples = [];
  for (const id of ids) {
    const r = checkClip(id, targetVoice);
    if (r === "ok") ok++;
    else {
      bad++;
      if (badSamples.length < 5) badSamples.push(`${id}:${r}`);
    }
  }
  return { ok, total: ids.length, bad, badSamples };
}

console.log("=== ALL-SCENARIOS SINGLE SOURCE OF TRUTH (SSOT) AUDIT ===\n");

for (const lang of ["hi", "en"]) {
  console.log(`--- LANGUAGE: ${lang.toUpperCase()} ---`);
  for (const t of TEACHERS) {
    const qP = lang === "en" ? (t.isMeethi ? "en_mq_" : "en_q_") : (t.isMeethi ? "mq_" : "q_");
    const eP = lang === "en" ? (t.isMeethi ? "en_mexp_" : "en_exp_") : (t.isMeethi ? "mexp_" : "exp_");
    const cP = lang === "en" ? (t.isMeethi ? "en_mcount_" : "en_count_") : (t.isMeethi ? "mcount_" : "count_");

    const reactions =
      lang === "en"
        ? [`en_${t.id}_intro`, `en_${t.id}_happy_1`, `en_${t.id}_wrong_1`, `en_${t.id}_farewell`]
        : t.isMeethi
          ? ["meethi_intro", "meethi_happy_1", "meethi_wrong_1", "meethi_farewell_1"]
          : t.id === "scientist" || t.id === "gappu_robot"
            ? ["intro", "happy_1", "angry_1", "farewell_good"]
            : t.id === "aryabhata"
              ? ["intro_aryabhata", "arya_happy_1", "arya_wrong_1", "farewell_good"]
              : ["intro_danda", "danda_happy_1", "danda_wrong_1", "farewell_good"];

    const touches = ["nose", "head", "body"].map((z) => `touch_${t.id}_${z}_${lang}`);

    const map = optMaps[`${t.isMeethi ? "female" : "male"}_${lang}`];
    let optOk = 0;
    let optTotal = 0;
    let optMissingMap = 0;
    let optMismatch = 0;
    for (const q of allQs) {
      const arr = lang === "en" ? (q.optionsEn || q.options || []) : (q.options || []);
      for (const label of arr) {
        optTotal++;
        const k = map[label];
        if (!k) {
          optMissingMap++;
        } else {
          const r = checkClip(k, t.voice);
          if (r === "ok") optOk++;
          else optMismatch++;
        }
      }
    }

    const qRes = summarizeIds(allQs.map((q) => `${qP}${q.id}`), t.voice);
    const eRes = summarizeIds(allQs.map((q) => `${eP}${q.id}`), t.voice);
    const cRes = summarizeIds(Array.from({ length: 10 }, (_, i) => `${cP}${i + 1}`), t.voice);
    const rRes = summarizeIds(reactions, t.voice);
    const tRes = summarizeIds(touches, t.voice);

    const allGreen = qRes.bad === 0 && eRes.bad === 0 && cRes.bad === 0 && rRes.bad === 0 && tRes.bad === 0 && optOk === optTotal;
    console.log(
      `${allGreen ? "PASS" : "WAIT"} ${t.id.padEnd(13)} (${t.voice.padEnd(6)}) | Q:${qRes.ok}/${qRes.total} | Exp:${eRes.ok}/${eRes.total} | Opt:${optOk}/${optTotal} (noMap:${optMissingMap},mis:${optMismatch}) | Cnt:${cRes.ok}/${cRes.total} | React:${rRes.ok}/${rRes.total} | Touch:${tRes.ok}/${tRes.total}`
    );
  }
  console.log("");
}
