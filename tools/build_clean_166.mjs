import fs from "node:fs";

const re = /(एक|दो|तीन|चार|पाँच|पांच|छह|सात|आठ|नौ|दस),?\s*(वन|टू|थ्री|फ़ोर|फोर|फ़ाइव|फाइव|सिक्स|सेवन|एट|नाइन|टेन)/g;
const m = JSON.parse(fs.readFileSync("D:/teacher-app/public/audio/manifest.json", "utf8"));

const out = [];
for (const [id, e] of Object.entries(m)) {
  const t = String(e.text || "");
  if (re.test(t) || /\b\d+\s+(one|two|three|four|five|six|seven|eight|nine|ten)\b/i.test(t)) {
    re.lastIndex = 0;
    const cleanText = t
      .replace(re, "$1")
      .replace(/\b(\d+)\s+(one|two|three|four|five|six|seven|eight|nine|ten)\b/gi, "$1")
      .replace(/\s+/g, " ")
      .trim();
    const isFemale = id.startsWith("mq_") || id.startsWith("mexp_") || id.startsWith("mcount_") || id.startsWith("meethi_");
    out.push({
      id,
      lang: "hi",
      voice: isFemale ? "Ahana" : "Satvik",
      text: cleanText,
    });
  }
}

const dirty = out.filter((it) => {
  re.lastIndex = 0;
  return re.test(it.text);
});

fs.writeFileSync("D:/teacher-app/tools/clean_166_all_no_dup.json", JSON.stringify(out, null, 2), "utf8");
console.log("WROTE clean_166_all_no_dup.json:", out.length, "items | STILL_DIRTY:", dirty.length);
console.log("SAMPLES:", out.slice(0, 6));
