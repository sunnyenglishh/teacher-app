import fs from "node:fs";

const p = "D:/teacher-app/tools/clean_163_no_dup_numbers_batch.json";
const d = JSON.parse(fs.readFileSync(p, "utf8"));
const items = Array.isArray(d) ? d : d.items || [];

const re = /(एक|दो|तीन|चार|पाँच|पांच|छह|सात|आठ|नौ|दस),?\s*(वन|टू|थ्री|फ़ोर|फोर|फ़ाइव|फाइव|सिक्स|सेवन|एट|नाइन|टेन)/g;
let fixed = 0;
for (const it of items) {
  const next = String(it.text || "").replace(re, "$1");
  if (next !== it.text) {
    it.text = next;
    fixed++;
  }
}
const stillDirty = items.filter((it) => new RegExp(re.source).test(String(it.text || "")));
fs.writeFileSync(p, JSON.stringify(Array.isArray(d) ? items : { ...d, items }, null, 2), "utf8");
console.log("CLEAN_163 TOTAL:", items.length, "| FIXED:", fixed, "| STILL_DIRTY:", stillDirty.length);

// Also check ALL manifest entries (count_, mcount_, q_, mq_, exp_, mexp_) for bilingual duplicate numbers!
const m = JSON.parse(fs.readFileSync("D:/teacher-app/public/audio/manifest.json", "utf8"));
const dupInManifest = [];
for (const [id, e] of Object.entries(m)) {
  const t = String(e.text || "");
  if (new RegExp(re.source).test(t) || /\b\d+\s+(one|two|three|four|five|six|seven|eight|nine|ten)\b/i.test(t)) {
    dupInManifest.push({ id, voice: e.voice || "untagged", engine: e.engine || "untagged", text: t });
  }
}
console.log("MANIFEST TOTAL WITH DUP NUMBERS:", dupInManifest.length);
console.log("SAMPLES:", dupInManifest.slice(0, 12).map((x) => `${x.id} [${x.engine}/${x.voice}]: ${x.text}`));
