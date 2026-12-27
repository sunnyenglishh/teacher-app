import fs from "node:fs";

const m = JSON.parse(fs.readFileSync("D:/teacher-app/public/audio/manifest.json", "utf8"));
const optMap = JSON.parse(fs.readFileSync("D:/teacher-app/data/option_audio_map_hi_female.json", "utf8"));

const seen = new Set();
const items = [];

// 1) All 11 non-Ahana Meethi HI intro/question/praise/wrong/late/streak/farewell clips
for (const [id, e] of Object.entries(m)) {
  if (id.startsWith("meethi_") || id.startsWith("mq_") || id.startsWith("mexp_") || id.startsWith("mcount_")) {
    if (e.engine !== "maya2" || e.voice !== "Ahana") {
      if (!seen.has(id)) {
        seen.add(id);
        items.push({ id, lang: "hi", voice: "Ahana", text: String(e.text || "").trim() });
      }
    }
  }
}

// 2) All 446 non-Ahana Meethi HI option clips (hi_opt_f_*)
for (const id of new Set(Object.values(optMap))) {
  const e = m[id];
  if (!e || e.engine !== "maya2" || e.voice !== "Ahana") {
    if (!seen.has(id) && e?.text) {
      seen.add(id);
      items.push({ id, lang: "hi", voice: "Ahana", text: String(e.text).trim() });
    }
  }
}

fs.writeFileSync("D:/teacher-app/tools/meethi_hi_remaining_457_ahana.json", JSON.stringify(items, null, 2), "utf8");
console.log("WROTE meethi_hi_remaining_457_ahana.json:", items.length, "clips (100% Ahana HI)");
console.log("FIRST 5:", items.slice(0, 5));
console.log("LAST 5:", items.slice(-5));
