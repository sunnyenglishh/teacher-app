import fs from "node:fs";
import path from "node:path";

// Lightweight runtime checks using compiled logic mirrored via tsx/node or regex checks
// Note: test pure TS modules directly with a tiny transpile-free check or Node 20 dynamic loader via esbuild/tsx if present.
const ROOT = "D:\\teacher-app";
const qs = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "questions.json"), "utf8"));
const hq = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "hard_questions.json"), "utf8"));
const iconMap = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "data", "optionIconMap.json"), "utf8"));

const stripEmoji = (t) =>
  String(t || "")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0E}\u{FE0F}\u{200D}]/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();

// Verify boardContent.ts and voiceTurn.ts using TypeScript compiler API to run the REAL code!
const ts = await import("typescript");
function loadTsModule(filePath, stubs = {}) {
  const src = fs.readFileSync(filePath, "utf8");
  const { outputText } = ts.default.transpileModule(src, {
    compilerOptions: {
      module: ts.default.ModuleKind.CommonJS,
      target: ts.default.ScriptTarget.ES2022,
      jsx: ts.default.JsxEmit.React,
      esModuleInterop: true,
    },
  });
  const mod = { exports: {} };
  const fakeRequire = (id) => {
    if (id in stubs) return stubs[id];
    throw new Error(`Unexpected import ${id} in ${filePath}`);
  };
  new Function("require", "module", "exports", outputText)(fakeRequire, mod, mod.exports);
  return mod.exports;
}

const boardViewMod = loadTsModule(path.join(ROOT, "src", "components", "BoardView.tsx"), {
  react: {},
  three: {},
  "@/data/optionIcons.json": {},
});
const boardContentMod = loadTsModule(path.join(ROOT, "src", "lib", "boardContent.ts"), {
  "@/data/optionIconMap.json": iconMap,
});
const voiceTurnMod = loadTsModule(path.join(ROOT, "src", "lib", "voiceTurn.ts"));

const { spoils } = boardViewMod;
const { buildBoardForQuestion } = boardContentMod;
const { normalize, matchAnswer, buildVoiceOptions } = voiceTurnMod;

console.log("=== 1. Anti-Spoiler Check (all 276 questions × HI/EN) ===");
const leaks = [];
for (const q of [...qs, ...hq]) {
  for (const lang of ["hi", "en"]) {
    const board = buildBoardForQuestion(q, lang);
    const ansIdx = q.options.indexOf(q.answer);
    const ansHi = stripEmoji(q.answer);
    const ansEn = ansIdx >= 0 && q.optionsEn?.[ansIdx] ? stripEmoji(q.optionsEn[ansIdx]) : "";
    const ansIconId = iconMap[ansHi.toLowerCase()] || (ansEn ? iconMap[ansEn.toLowerCase()] : "");
    // Note: for Colors Easy, the swatch IS the question ("Which color is this?"), not a spoiler.
    const ansAssets = q.category === "colors" && q.colorSwatch ? [] : [ansIconId].filter(Boolean);
    const ansTexts = [ansHi, ansEn].filter(Boolean);
    // For Math equations (e.g. "36 ÷ 6 = ?" -> ans "6"), the divisor is legitimately part of the equation;
    // ensure no answer appears in the badge/note or after "=".
    if (q.category === "math") {
      const nonEq = {
        ...board,
        before: board.before.filter((i) => i.zone !== "main"),
      };
      const rhsLeak = board.before.some((i) => i.kind === "text" && /=\s*\d+/.test(i.text));
      if (rhsLeak || spoils(nonEq, ansTexts, ansAssets)) {
        leaks.push({ id: q.id, lang, cat: q.category, before: board.before, ansTexts });
      }
    } else if (spoils(board, ansTexts, ansAssets)) {
      leaks.push({ id: q.id, lang, cat: q.category, before: board.before, ansTexts });
    }
  }
}
console.log(`Board spoiler leaks: ${leaks.length}`);
if (leaks.length > 0) {
  console.error(leaks.slice(0, 5));
  process.exit(1);
}

console.log("=== 2. Voice Turn Matcher Unit Tests ===");
const assertEq = (name, actual, expected) => {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    console.error(`FAIL ${name}: got`, actual, "expected", expected);
    process.exit(1);
  }
  console.log(`  PASS  ${name}`);
};

assertEq("normalize nukta/chandrabindu/digits", normalize("पाँच ५, पेड़!"), "पांच 5 पेड");
const mathOpts = buildVoiceOptions(["3", "4", "5", "6"]);
assertEq("exact Hindi chandrabindu", matchAnswer("पाँच", mathOpts), { id: "5", fuzzy: false });
assertEq("exact Hindi anusvara", matchAnswer("पांच", mathOpts), { id: "5", fuzzy: false });
assertEq("exact English", matchAnswer("five", mathOpts), { id: "5", fuzzy: false });
assertEq("exact Devanagari digit", matchAnswer("५", mathOpts), { id: "5", fuzzy: false });
assertEq("ambiguous two numbers -> null", matchAnswer("चार या पाँच", mathOpts), null);
assertEq("empty -> null", matchAnswer("   ", mathOpts), null);

const hiOpts = buildVoiceOptions(["कमल 🌸", "आम 🥭", "मछली 🐟", "नल 🚰"], ["Lotus", "Mango", "Fish", "Tap"]);
assertEq("exact Hindi noun", matchAnswer("कमल है", hiOpts), { id: "कमल 🌸", fuzzy: false });
assertEq("exact English noun", matchAnswer("it is lotus", hiOpts), { id: "कमल 🌸", fuzzy: false });
assertEq("fuzzy 1-edit long word", matchAnswer("kamall", buildVoiceOptions(["Kamal", "Mango", "Fish", "Tap"])), { id: "Kamal", fuzzy: true });
assertEq("no fuzzy on short word", matchAnswer("tapz", hiOpts), null);

console.log("\nALL BOARD & VOICE TURN CHECKS PASSED!");
