import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const CHECKS = [
  { name: "TypeScript (tsc --noEmit)", cmd: process.platform === "win32" ? "npx.cmd" : "npx", args: ["tsc", "--noEmit"] },
  { name: "Core Unit & Guardrail Suite", cmd: process.execPath, args: ["tools/run_tests.mjs"] },
  { name: "3D Boards & Framing Gate", cmd: process.execPath, args: ["tools/audit_3d_boards.mjs"] },
  { name: "Audio Cutoffs Audit", cmd: process.execPath, args: ["tools/audit_audio_cutoffs.mjs"] },
  { name: "Board & Voice Spoiler Audit", cmd: process.execPath, args: ["tools/audit_board_and_voice.mjs"] },
  { name: "Option Artwork Audit", cmd: process.execPath, args: ["tools/audit_option_artwork.mjs"] },
  { name: "SSOT All Scenarios Audit", cmd: process.execPath, args: ["tools/audit_ssot_all_scenarios.mjs"] },
  { name: "Voice Matching Audit", cmd: process.execPath, args: ["tools/audit_voice_matching.mjs"] },
  { name: "Adaptive Scheduler Tests", cmd: process.execPath, args: ["tools/test_adaptive_scheduler.mjs"] },
  { name: "Offline Dry-Run Engine (L1+L2)", cmd: process.execPath, args: ["tools/test_dry_run_engine.mjs"] },
  { name: "Validate All Questions", cmd: process.execPath, args: ["tools/validate_all_256.mjs"] },
  { name: "Verify Voice Packs", cmd: process.execPath, args: ["tools/verify_voice_packs.mjs"] },
];

let passed = 0;
const failures = [];

for (const check of CHECKS) {
  process.stdout.write(`\n[VERIFY] ${check.name}...\n`);
  const res = spawnSync(check.cmd, check.args, {
    cwd: ROOT,
    stdio: "inherit",
    shell: process.platform === "win32" && check.cmd.endsWith(".cmd"),
  });
  if (res.status === 0) {
    passed++;
  } else {
    failures.push({ name: check.name, status: res.status ?? 1 });
  }
}

console.log(`\n========================================`);
console.log(`GLOBAL VERIFY SUMMARY: ${passed}/${CHECKS.length} passed`);
if (failures.length > 0) {
  console.error("FAILED CHECKS:");
  for (const f of failures) {
    console.error(`  - ${f.name} (exit ${f.status})`);
  }
  process.exit(1);
}
console.log("ALL EXISTING CHECKS PASSED!");
