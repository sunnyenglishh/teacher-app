import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tsSrc = fs.readFileSync(path.resolve(__dirname, "../src/lib/adaptiveScheduler.ts"), "utf-8");
const jsOut = ts.transpileModule(tsSrc, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText;
const mod = await import(`data:text/javascript;base64,${Buffer.from(jsOut).toString("base64")}`);
const {
  REVIEW_INTERVAL_DAYS,
  createEmptyProfile,
  getSkillMasteryPct,
  nextQuestion,
  recordAnswer,
  startNewSession,
} = mod;

// Deterministic RNG helper
const fixedRng = () => 0;

function makePool() {
  return [
    { id: "m_e1", skillId: "math.add10", difficulty: 0 },
    { id: "m_e2", skillId: "math.add10", difficulty: 0 },
    { id: "m_m1", skillId: "math.add10", difficulty: 1 },
    { id: "m_m2", skillId: "math.add10", difficulty: 1 },
    { id: "m_h1", skillId: "math.add10", difficulty: 2 },
    { id: "c_e1", skillId: "colors.basic", difficulty: 0 },
  ];
}

let passed = 0;
function test(name, fn) {
  fn();
  console.log(`  PASS  ${name}`);
  passed++;
}

console.log("\n=== Adaptive Scheduler Unit Tests ===\n");

test("Promotion: 4 of last 5 right levels up ONCE per session and resets window", () => {
  let s = createEmptyProfile("p1", "5-6");
  const today = 20800;
  for (let i = 0; i < 4; i++) {
    s = recordAnswer(s, { itemId: `q${i}`, skillId: "math.add10", firstTryUnhinted: true, wasDueReview: false }, today);
  }
  s = recordAnswer(s, { itemId: "q4", skillId: "math.add10", firstTryUnhinted: false, wasDueReview: false }, today);
  assert.equal(s.skills["math.add10"].lvl, 2);
  assert.equal(s.skills["math.add10"].win, "");
  assert.equal(s.skills["math.add10"].changedThisSession, true);

  // Even 5 more rights in the SAME session must NOT change level again
  s = { ...s, skills: { "math.add10": { ...s.skills["math.add10"], lvl: 1 } } };
  for (let i = 5; i < 10; i++) {
    s = recordAnswer(s, { itemId: `q${i}`, skillId: "math.add10", firstTryUnhinted: true, wasDueReview: false }, today);
  }
  assert.equal(s.skills["math.add10"].lvl, 1);

  // New session resets changedThisSession lock
  s = startNewSession(s);
  assert.equal(s.skills["math.add10"].changedThisSession, false);
});

test("Demotion: 2 of last 3 wrong drops level down by 1", () => {
  let s = createEmptyProfile("p1", "5-6");
  const today = 20800;
  s = recordAnswer(s, { itemId: "a", skillId: "math.add10", firstTryUnhinted: false, wasDueReview: false }, today);
  s = recordAnswer(s, { itemId: "b", skillId: "math.add10", firstTryUnhinted: true, wasDueReview: false }, today);
  s = recordAnswer(s, { itemId: "c", skillId: "math.add10", firstTryUnhinted: false, wasDueReview: false }, today);
  assert.equal(s.skills["math.add10"].lvl, 0);
  assert.equal(s.skills["math.add10"].win, "");
});

test("Two-wrong rescue serves an easy win next", () => {
  let s = createEmptyProfile("p1", "5-6");
  const today = 20800;
  s = recordAnswer(s, { itemId: "x1", skillId: "math.add10", firstTryUnhinted: false, wasDueReview: false }, today);
  s = recordAnswer(s, { itemId: "x2", skillId: "math.add10", firstTryUnhinted: false, wasDueReview: false }, today);
  const pick = nextQuestion(s, makePool(), today, fixedRng);
  assert.equal(pick.reason, "rescue_easy");
  assert.equal(pick.item?.difficulty, 0);
});

test("Spaced review box increments +1 on right and drops -2 on wrong (min 0)", () => {
  let s = createEmptyProfile("p1", "5-6");
  const today = 20800;
  s = recordAnswer(s, { itemId: "r1", skillId: "math.add10", firstTryUnhinted: true, wasDueReview: true }, today);
  assert.equal(s.skills["math.add10"].box, 1);
  assert.equal(s.skills["math.add10"].due, today + REVIEW_INTERVAL_DAYS[1]);

  s = recordAnswer(s, { itemId: "r2", skillId: "math.add10", firstTryUnhinted: true, wasDueReview: true }, today + 2);
  assert.equal(s.skills["math.add10"].box, 2);

  s = recordAnswer(s, { itemId: "r3", skillId: "math.add10", firstTryUnhinted: false, wasDueReview: true }, today + 6);
  assert.equal(s.skills["math.add10"].box, 0);
});

test("Avoids repeating recent items, and relaxes gracefully when pool is tiny", () => {
  let s = createEmptyProfile("p1", "5-6");
  s = { ...s, recent: ["only1"], cycleIdx: 1 };
  const tinyPool = [{ id: "only1", skillId: "math.add10", difficulty: 1 }];
  const pick = nextQuestion(s, tinyPool, 20800, fixedRng);
  assert.equal(pick.item?.id, "only1");

  const pairPool = [
    { id: "m_m1", skillId: "math.add10", difficulty: 1 },
    { id: "m_m2", skillId: "math.add10", difficulty: 1 },
  ];
  s = { ...s, recent: ["m_m1"], cycleIdx: 1 };
  const pick2 = nextQuestion(s, pairPool, 20800, fixedRng);
  assert.equal(pick2.item?.id, "m_m2");
});

test("Backward phone clock does not crash or trigger false due storm", () => {
  let s = createEmptyProfile("p1", "5-6");
  const today = 20800;
  s = recordAnswer(s, { itemId: "k1", skillId: "math.add10", firstTryUnhinted: true, wasDueReview: true }, today);
  const pastDay = 20000;
  const pick = nextQuestion({ ...s, cycleIdx: 0 }, makePool(), pastDay, fixedRng);
  assert.notEqual(pick.reason, "due_review");
});

test("Mastery percentage returns null below 10 attempts", () => {
  let s = createEmptyProfile("p1", "5-6");
  for (let i = 0; i < 9; i++) {
    s = recordAnswer(s, { itemId: `m${i}`, skillId: "math.add10", firstTryUnhinted: true, wasDueReview: false }, 20800);
  }
  assert.equal(getSkillMasteryPct(s.skills["math.add10"]), null);
  s = recordAnswer(s, { itemId: "m9", skillId: "math.add10", firstTryUnhinted: false, wasDueReview: false }, 20800);
  assert.equal(getSkillMasteryPct(s.skills["math.add10"]), 90);
});

console.log(`\nResult: ${passed} passed, 0 failed\n`);
