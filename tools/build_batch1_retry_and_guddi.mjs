#!/usr/bin/env node
/**
 * Generates timestamped Maya 2 batch specs for:
 *   1. All 13 remaining Batch 1 manualReview clips (Satvik HI/EN + Ahana HI/EN)
 *   2. Dedicated Guddi the Elephant intro/pick/farewell/praise/wrong clips
 *      (Ahana voice isolated in v/guddi/ so she stops saying "मैं मीठी मैडम हूँ"!)
 *
 * Usage: node tools/build_batch1_retry_and_guddi.mjs
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const now = new Date();
const pad = (n) => String(n).padStart(2, "0");
const STAMP = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
const OUT_DIR = path.join(ROOT, "tools", "batches");
fs.mkdirSync(OUT_DIR, { recursive: true });

const satvikHi = [
  { id: "count_29", text: "उनतीस", lang: "hi", speaker: "satvik", type: "word" },
  { id: "count_49", text: "उनचास", lang: "hi", speaker: "satvik", type: "word" },
];

const satvikEn = [
  { id: "en_q_211", text: "Which animal says meow?", lang: "en", speaker: "satvik", type: "sentence" },
  { id: "en_exp_216", text: "Green light means go safely on the road!", lang: "en", speaker: "satvik", type: "sentence" },
  { id: "en_gappu_robot_welcome", text: "Beep boop! Hello friend, I am Gappu Robot! Let us play and learn!", lang: "en", speaker: "satvik", type: "sentence" },
  { id: "en_gappu_robot_streak", text: "Turbo beep! Three in a row! You charged my superpower battery!", lang: "en", speaker: "satvik", type: "sentence" },
  { id: "en_gappu_robot_ok_1", text: "Beep boop! Correct answer! High five!", lang: "en", speaker: "satvik", type: "sentence" },
  { id: "en_gappu_robot_ok_2", text: "Awesome job! My circuits are dancing!", lang: "en", speaker: "satvik", type: "sentence" },
  { id: "en_gappu_robot_ok_3", text: "Super smart! You nailed it!", lang: "en", speaker: "satvik", type: "sentence" },
  { id: "en_gappu_robot_no_1", text: "Oops, my bolt wiggled! Let us try once more!", lang: "en", speaker: "satvik", type: "sentence" },
  { id: "en_gappu_robot_no_3", text: "No worries friend! Let us check carefully together!", lang: "en", speaker: "satvik", type: "sentence" },
];

const meethiHi = [
  { id: "mcount_49", text: "उनचास", lang: "hi", speaker: "meethi", type: "word" },
];

const meethiEn = [
  { id: "en_mcount_11", text: "eleven", lang: "en", speaker: "meethi", type: "word" },
];

const guddiHi = [
  { id: "guddi_welcome_1", text: "सूँड़ उठाओ! मैं गुड्डी हाथी हूँ! चलो खेलते-खेलते सीखें!", lang: "hi", speaker: "guddi", type: "sentence" },
  { id: "pick_guddi_hi", text: "चलो दोस्त! मैं गुड्डी हाथी तुम्हारे साथ खेलूँगी!", lang: "hi", speaker: "guddi", type: "sentence" },
  { id: "guddi_farewell_1", text: "शाबाश दोस्त! आज बहुत मज़ा आया, फिर मिलते हैं!", lang: "hi", speaker: "guddi", type: "sentence" },
  { id: "guddi_correct_1", text: "वाह! सूँड़ उठाकर डांस! बिल्कुल सही जवाब!", lang: "hi", speaker: "guddi", type: "sentence" },
  { id: "guddi_correct_2", text: "शाबाश दोस्त! तुमने तो कमाल कर दिया!", lang: "hi", speaker: "guddi", type: "sentence" },
  { id: "guddi_wrong_1", text: "कोई बात नहीं दोस्त, चलो साथ में फिर से देखें!", lang: "hi", speaker: "guddi", type: "sentence" },
  { id: "guddi_wrong_2", text: "सूँड़ हिलाओ और एक बार फिर कोशिश करो!", lang: "hi", speaker: "guddi", type: "sentence" },
];

const guddiEn = [
  { id: "en_guddi_welcome", text: "Trunks up! I am Guddi the Elephant! Let us play and learn together!", lang: "en", speaker: "guddi", type: "sentence" },
  { id: "pick_guddi_en", text: "Yay friend! I am Guddi the Elephant, ready to play with you!", lang: "en", speaker: "guddi", type: "sentence" },
  { id: "en_guddi_farewell", text: "Great job friend! We had so much fun, see you soon!", lang: "en", speaker: "guddi", type: "sentence" },
  { id: "en_guddi_ok_1", text: "Trunks up! Happy little dance, awesome answer!", lang: "en", speaker: "guddi", type: "sentence" },
  { id: "en_guddi_ok_2", text: "Yay! You got it right, superstar friend!", lang: "en", speaker: "guddi", type: "sentence" },
  { id: "en_guddi_no_1", text: "No worries friend, let us check together!", lang: "en", speaker: "guddi", type: "sentence" },
  { id: "en_guddi_no_2", text: "Trunks up, try again! You have got this!", lang: "en", speaker: "guddi", type: "sentence" },
];

const packs = [
  { name: `${STAMP}_retry_satvik_hi`, voice: "Satvik", outFolder: "v/satvik/hi", items: satvikHi },
  { name: `${STAMP}_retry_satvik_en`, voice: "Satvik", outFolder: "v/satvik/en", items: satvikEn },
  { name: `${STAMP}_retry_meethi_hi`, voice: "Ahana", outFolder: "v/meethi/hi", items: meethiHi },
  { name: `${STAMP}_retry_meethi_en`, voice: "Ahana", outFolder: "v/meethi/en", items: meethiEn },
  { name: `${STAMP}_guddi_ahana_hi`, voice: "Ahana", outFolder: "v/guddi/hi", items: guddiHi },
  { name: `${STAMP}_guddi_ahana_en`, voice: "Ahana", outFolder: "v/guddi/en", items: guddiEn },
];

for (const p of packs) {
  const file = path.join(OUT_DIR, `${p.name}.json`);
  fs.writeFileSync(file, JSON.stringify({ ...p, createdAt: now.toISOString() }, null, 2));
  console.log(`Wrote ${p.name}.json (${p.items.length} clips)`);
}

const total = packs.reduce((sum, p) => sum + p.items.length, 0);
console.log(`\nTotal clips queued: ${total} (13 Batch 1 retries + 14 dedicated Guddi clips)`);
console.log(`Timestamp prefix: ${STAMP}`);
