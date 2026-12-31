import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sceneSrc = fs.readFileSync(path.join(ROOT, "src/components/LabScene3D.tsx"), "utf-8");
const boardSrc = fs.readFileSync(path.join(ROOT, "src/components/BoardView.tsx"), "utf-8");
const layoutSrc = fs.readFileSync(path.join(ROOT, "src/lib/countingBoardLayout.ts"), "utf-8");
const storeSrc = fs.readFileSync(path.join(ROOT, "src/store/gameStore.ts"), "utf-8");

// 1. lab.glb forward BlackboardFrame (z=-0.35) MUST stay hidden so sticks & BoardView show
assert.ok(
  /obj\.name\s*===\s*"BlackboardFrame"\)\s*obj\.visible\s*=\s*false/.test(sceneSrc),
  "LabScene3D must hide lab.glb's forward BlackboardFrame (z=-0.35)!"
);

// 2. ALL 6 teacher rooms (incl. Sheru Sir's JungleWaterfallProps) MUST mount a green board frame at z = -1.52 with surface at +0.045 (-1.475)
const roomCount = (sceneSrc.match(/position=\{\[0,\s*1\.8[0-9],\s*-1\.52\]\}/g) || []).length;
assert.equal(
  roomCount,
  6,
  `Expected all 6 teacher rooms to have a board at z=-1.52, found ${roomCount}!`
);

const surfaceMatch = boardSrc.match(/position=\{\[0\.57,\s*1\.775,\s*(-?\d+\.\d+)\]\}/);
assert.ok(surfaceMatch, "Missing BoardView z position!");
const boardZ = Number(surfaceMatch[1]);
assert.ok(boardZ > -1.475, `BoardView z (${boardZ}) must sit in front of board surface (-1.475)!`);

const stickMatch = layoutSrc.match(/BOARD_STICK_Z\s*=\s*(-?\d+\.\d+)/);
assert.ok(stickMatch, "Missing BOARD_STICK_Z!");
const stickZ = Number(stickMatch[1]);
assert.ok(stickZ > boardZ, `CountingBoard3D z (${stickZ}) must sit in front of BoardView (${boardZ})!`);

// 3. Narrow portrait camera pullback guard (prevents slicing teacher face & sticks on iPhone!)
assert.ok(
  sceneSrc.includes("isNarrow") && sceneSrc.includes("aspect < 0.75"),
  "CameraRig must handle narrow portrait phone framing (aspect < 0.75)!"
);

// 4. Intro clip MUST NOT be cut off mid-sentence by a 2000ms Promise.race!
assert.ok(
  !/Promise\.race\(\[audioEngine\.playClip\(introId\),\s*sleep\(2000\)\]/.test(storeSrc),
  "startGame must play the FULL teacher intro without cutting it off at 2000ms!"
);

console.log(
  `PASS: 3D Boards & Framing Gate — 6/6 rooms aligned at z=-1.52 (surface -1.475 < BoardView ${boardZ} < Sticks ${stickZ}), lab.glb forward frame hidden, portrait camera guarded, full intro enabled!`
);
