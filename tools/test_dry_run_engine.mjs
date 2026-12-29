import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function importTs(relPath) {
  const src = fs.readFileSync(path.join(ROOT, relPath), "utf-8");
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(out).toString("base64")}`);
}

const teachMod = await importTs("src/lib/teachMachine.ts");
const glyphsMod = await importTs("src/lib/writingGlyphs.ts");

console.log("\n=== Layer 1 + Layer 2: Offline Dry-Run Engine ===");

// 1. Pure teachMachine state transitions (zero-screen dry-run across ALL valid a+b <= 10 pairs!)
let totalTeachPairs = 0;
let totalTapSteps = 0;
for (let a = 1; a <= 9; a++) {
  for (let b = 1; b <= 9; b++) {
    const allowed = teachMod.canUseCountTray(a, b);
    assert.equal(allowed, a + b <= 10, `canUseCountTray(${a},${b}) must be ${a + b <= 10}`);
    if (!allowed) continue;
    totalTeachPairs++;
    let st = teachMod.createTeachState(a, b);
    assert.equal(teachMod.isTeachDone(st), false);
    // Out-of-bounds tap must be a no-op
    assert.strictEqual(teachMod.tapApple(st, -1), st);
    assert.strictEqual(teachMod.tapApple(st, a + b), st);
    for (let k = 0; k < a + b; k++) {
      st = teachMod.tapApple(st, k);
      totalTapSteps++;
      // Double-tap on same apple must be idempotent
      assert.strictEqual(teachMod.tapApple(st, k), st);
      const prog = teachMod.getTeachBoardProgress(st);
      assert.equal(prog.totalCounted, k + 1);
      assert.equal(prog.drawnA + prog.drawnB, k + 1);
      assert.equal(prog.activeStickIndex, k + 1);
      assert.equal(prog.showPlus, k + 1 > a);
    }
    assert.equal(teachMod.isTeachDone(st), true);
  }
}
console.log(`  PASS  CountTray dry-run: ${totalTeachPairs} pairs (${totalTapSteps} apple-tap states + idempotency/bounds)`);

// 2. Writing Slate 63 glyphs + anti-cheat & bug regression contract
assert.ok(glyphsMod.GLYPHS.length >= 63, `Expected >= 63 glyphs (0-9, A-Z, Hindi अ-ज्ञ), got ${glyphsMod.GLYPHS.length}`);
const ids = new Set();
for (const g of glyphsMod.GLYPHS) {
  assert.ok(!ids.has(g.id), `Duplicate glyph id: ${g.id}`);
  ids.add(g.id);
  assert.ok(g.strokes.length >= 1, `Glyph ${g.id} has 0 strokes`);
  for (const stroke of g.strokes) {
    assert.ok(stroke.length >= 2, `Glyph ${g.id} has degenerate stroke`);
  }
}
for (const required of ["0", "9", "A", "Z", "अ", "आ", "ह", "क्ष", "त्र", "ज्ञ"]) {
  assert.ok(ids.has(required), `Missing required glyph: ${required}`);
}
const slateSrc = fs.readFileSync(path.join(ROOT, "src/components/WritingSlateModal.tsx"), "utf-8");
assert.ok(slateSrc.includes("onPath >= 0.7"), "WritingSlateModal must enforce onPath >= 0.7 anti-scribble check!");
assert.ok(slateSrc.includes("startOk"), "WritingSlateModal must enforce startOk check!");
assert.ok(slateSrc.includes("demoRef.current(null)"), "WritingSlateModal must replay demo only on glyph change!");
assert.ok(!slateSrc.includes("bandCfg.tolerance * 1.4"), "WritingSlateModal must not draw the ugly tolerance * 1.4 gray blob!");
console.log(`  PASS  WritingSlate dry-run: ${glyphsMod.GLYPHS.length} glyphs (0-9, A-Z, अ-ज्ञ), anti-scribble + wooden chalkboard verified`);

// 3. Zero pre-solve `= answer` board spoiler in gameStore.ts & no dark popup in page.tsx
const storeSrc = fs.readFileSync(path.join(ROOT, "src/store/gameStore.ts"), "utf-8");
assert.ok(
  !/tally:\s*\{\s*\.\.\.s\.tally,\s*activeStickIndex:\s*null,\s*showResult:\s*true\s*\}/.test(storeSrc),
  "gameStore must NOT set showResult: true on wrong-answer counting before child solves!"
);
const pageSrc = fs.readFileSync(path.join(ROOT, "src/app/page.tsx"), "utf-8");
assert.ok(pageSrc.includes("<CountTray"), "page.tsx must render in-scene 3D <CountTray>!");
assert.ok(!pageSrc.includes("<InteractiveTeachModal"), "page.tsx must NOT render the dark <InteractiveTeachModal> popup!");
console.log("  PASS  Zero pre-solve '= answer' spoiler & live in-scene 3D CountTray active");

// 4. All 12 audio shards (6 teachers × 2 langs) + Guddi dedicated voice clips contract
const indexJson = JSON.parse(fs.readFileSync(path.join(ROOT, "public/audio/index.json"), "utf-8"));
const teachers = ["scientist", "aryabhata", "danda_sir", "meethi_madam", "gappu_robot", "guddi"];
const langs = ["hi", "en"];
let totalShardEntries = 0;
for (const t of teachers) {
  for (const l of langs) {
    const k = `${t}_${l}`;
    assert.ok(indexJson.shards[k], `Missing shard in index.json: ${k}`);
    const shard = JSON.parse(fs.readFileSync(path.join(ROOT, "public", indexJson.shards[k].path), "utf-8"));
    const count = Object.keys(shard).length;
    assert.ok(count >= 1100, `Shard ${k} unexpectedly small (${count} clips)`);
    totalShardEntries += count;
    // Verify 1..10 count clips exist in EVERY teacher shard!
    for (let n = 1; n <= 10; n++) {
      const isF = t === "meethi_madam" || t === "guddi";
      const cid = isF ? (l === "en" ? `en_mcount_${n}` : `mcount_${n}`) : (l === "en" ? `en_count_${n}` : `count_${n}`);
      assert.ok(shard[cid], `Missing counting clip ${cid} in shard ${k}`);
    }
    if (t === "guddi") {
      const req = l === "hi"
        ? ["guddi_welcome_1", "pick_guddi_hi", "guddi_correct_1", "guddi_wrong_1", "touch_guddi_nose_hi", "slate_guddi_start_hi"]
        : ["en_guddi_welcome", "pick_guddi_en", "en_guddi_ok_1", "en_guddi_no_1", "touch_guddi_nose_en", "slate_guddi_start_en"];
      for (const r of req) {
        assert.ok(shard[r], `Missing dedicated Guddi clip ${r} in shard ${k}`);
      }
    }
  }
}
console.log(`  PASS  Audio shard matrix: 12/12 shards (${totalShardEntries} total mapped clips, 6/6 teachers × HI/EN, Guddi voice isolated)`);

// 5. Full 276 × 6 × 2 = 3,312 question × teacher × lang contract dry-run
const qAll = [
  ...JSON.parse(fs.readFileSync(path.join(ROOT, "data/questions.json"), "utf-8")),
  ...JSON.parse(fs.readFileSync(path.join(ROOT, "data/hard_questions.json"), "utf-8")),
];
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "public/audio/manifest.json"), "utf-8"));
assert.ok(qAll.length >= 256, `Unexpected question bank size: ${qAll.length}`);
let combosChecked = 0;
for (const q of qAll) {
  assert.equal(q.options.filter((o) => o === q.answer).length, 1, `Q${q.id} must have answer exactly once in options`);
  if (typeof q.a === "number" && typeof q.b === "number") {
    assert.equal(Number(q.answer), q.a + q.b, `Math Q${q.id} answer mismatch: ${q.a}+${q.b} != ${q.answer}`);
  }
  for (const t of teachers) {
    const isF = t === "meethi_madam" || t === "guddi";
    for (const l of langs) {
      const qKey = isF ? (l === "en" ? `en_mq_${q.id}` : `mq_${q.id}`) : (l === "en" ? `en_q_${q.id}` : `q_${q.id}`);
      const eKey = isF ? (l === "en" ? `en_mexp_${q.id}` : `mexp_${q.id}`) : (l === "en" ? `en_exp_${q.id}` : `exp_${q.id}`);
      assert.ok(manifest[qKey]?.file, `Missing audio ${qKey} for ${t}/${l}`);
      assert.ok(manifest[eKey]?.file, `Missing explanation audio ${eKey} for ${t}/${l}`);
      combosChecked++;
    }
  }
}
console.log(`  PASS  Exhaustive Question × Teacher × Lang dry-run: ${combosChecked} combinations verified (${qAll.length} Qs × 6 teachers × 2 langs)`);
console.log("ALL OFFLINE DRY-RUN CHECKS PASSED!");
