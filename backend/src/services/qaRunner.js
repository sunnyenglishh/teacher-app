import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, "..", "..");
const APP_ROOT = path.resolve(BACKEND_ROOT, "..");
const QA_RUNS_FILE = path.join(BACKEND_ROOT, "storage", "qa_runs.json");
const MAX_STORED_RUNS = 20;
const MAX_LOG_CHARS = 80_000;

export const QA_SUITES = {
  smoke: {
    id: "smoke",
    name: "⚡ झटपट जाँच",
    description: "ऐप की सबसे ज़रूरी चीज़ें ठीक हैं? बोर्ड कहीं जवाब तो नहीं दिखा रहा?",
    techDetails: "Core 13 rules, 3D boards framing, anti-spoiler audit, adaptive scheduler",
    estimatedSec: 10,
    steps: [
      { label: "Core Unit & Guardrails", cmd: process.execPath, args: ["tools/run_tests.mjs"] },
      { label: "3D Boards & Framing Gate", cmd: process.execPath, args: ["tools/audit_3d_boards.mjs"] },
      { label: "Board & Voice Spoiler Audit", cmd: process.execPath, args: ["tools/audit_board_and_voice.mjs"] },
      { label: "Adaptive Scheduler", cmd: process.execPath, args: ["tools/test_adaptive_scheduler.mjs"] },
    ],
  },
  scenarios: {
    id: "scenarios",
    name: "📚 सवाल और कंटेंट जाँच",
    description: "हर सवाल, टीचर और भाषा का डेटा, आवाज़ और चित्र मौजूद हैं?",
    techDetails: "3,312 Q×Teacher×Lang combos, 45 CountTray pairs, 63 Slate glyphs, 12 shards, 1,104 bilingual answers, artwork",
    estimatedSec: 15,
    steps: [
      { label: "Offline Dry-Run Engine (L1+L2)", cmd: process.execPath, args: ["tools/test_dry_run_engine.mjs"] },
      { label: "Bilingual Voice Matching (1104 slots)", cmd: process.execPath, args: ["tools/audit_voice_matching.mjs"] },
      { label: "Option Artwork Zero-Default Gate", cmd: process.execPath, args: ["tools/audit_option_artwork.mjs"] },
    ],
  },
  audio_cutoffs: {
    id: "audio_cutoffs",
    name: "🔊 ऑडियो फ़ाइल जाँच",
    description: "कोई फ़ाइल अधूरी, गायब या गलत टीचर की तो नहीं? (उच्चारण और \"टुक\" की आवाज़ इसमें नहीं जाँची जाती।)",
    techDetails: "4,801 MP3 duration/manifest checks + single-voice pack isolation",
    estimatedSec: 20,
    steps: [
      { label: "Audio Cutoff Pipeline (4,801 MP3s)", cmd: process.execPath, args: ["tools/audit_audio_cutoffs.mjs"] },
      { label: "Single-Voice Pack Release Gate", cmd: process.execPath, args: ["tools/verify_voice_packs.mjs"] },
    ],
  },
  full: {
    id: "full",
    name: "🚀 रिलीज़ से पहले पूरी जाँच",
    description: "बड़ा अपडेट भेजने से पहले इसे एक बार पूरा चलाएँ।",
    techDetails: "Complete 12/12 verify:all suite including TypeScript",
    estimatedSec: 45,
    steps: [
      { label: "Global Verify Suite (12/12)", cmd: process.execPath, args: ["tools/verify_all.mjs"] },
    ],
  },
  deep_audio_asr: {
    id: "deep_audio_asr",
    name: "👂 उच्चारण और \"टुक\" जाँच (धीमी)",
    description: "कंप्यूटर खुद आवाज़ सुनकर संदिग्ध क्लिप की सूची बनाता है। सेटअप बाकी होने पर यह स्किप होती है।",
    techDetails: "Python tools/audio_qa.py (requires faster-whisper; fast on Colab T4)",
    estimatedSec: 120,
    steps: [
      { label: "Python Pronunciation & Click Audit", cmd: "python", args: ["tools/audio_qa.py", "--limit", "50"] },
    ],
  },
  real_browser_e2e: {
    id: "real_browser_e2e",
    name: "🌐 असली ऐप ब्राउज़र जाँच (Playwright)",
    description: "असली मोबाइल ब्राउज़र में ऐप खोलकर 404, कंसोल एरर, जंगल रूम और शेरू का चश्मा सच में हिला या नहीं — यह जाँचती है।",
    techDetails: "Playwright headless Chromium (390x844) + window.__qa.point() against localhost:3000",
    estimatedSec: 30,
    steps: [
      { label: "Real-Browser Playwright E2E (Mobile)", cmd: process.execPath, args: ["tools/e2e_real_app.mjs"] },
    ],
  },
};

function loadHistory() {
  try {
    if (!fs.existsSync(QA_RUNS_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(QA_RUNS_FILE, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistory(runs) {
  try {
    fs.mkdirSync(path.dirname(QA_RUNS_FILE), { recursive: true });
    const tmp = `${QA_RUNS_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(runs.slice(0, MAX_STORED_RUNS), null, 2), "utf8");
    fs.renameSync(tmp, QA_RUNS_FILE);
  } catch {
    // Non-fatal
  }
}

class QARunner {
  constructor() {
    this.runs = loadHistory().map((r) =>
      r.status === "RUNNING" ? { ...r, status: "CANCELLED", finishedAt: new Date().toISOString() } : r
    );
    this.activeChild = null;
    this.activeRunId = null;
    this.cancelRequested = false;
  }

  listSuites() {
    return Object.values(QA_SUITES).map(({ id, name, description, techDetails, estimatedSec, steps }) => ({
      id,
      name,
      description,
      techDetails: techDetails || "",
      estimatedSec,
      stepCount: steps.length,
    }));
  }

  listRuns() {
    return this.runs.map(({ logs, ...meta }) => ({
      ...meta,
      logLines: logs ? logs.split("\n").length : 0,
    }));
  }

  getRun(id) {
    return this.runs.find((r) => r.id === id) || null;
  }

  startRun(suiteId) {
    const suite = QA_SUITES[suiteId];
    if (!suite) {
      return { ok: false, status: 400, error: `Unknown QA suite: ${suiteId}` };
    }
    if (this.activeRunId) {
      return { ok: false, status: 409, error: "A QA test run is already in progress. Wait or cancel it first." };
    }

    const run = {
      id: `qa_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      suiteId: suite.id,
      suiteName: suite.name,
      status: "RUNNING",
      startedAt: new Date().toISOString(),
      finishedAt: null,
      passedSteps: 0,
      failedSteps: 0,
      skippedSteps: 0,
      totalSteps: suite.steps.length,
      logs: `[QA] Starting suite: ${suite.name} (${suite.steps.length} step(s))\n`,
    };

    this.runs.unshift(run);
    if (this.runs.length > MAX_STORED_RUNS) this.runs.length = MAX_STORED_RUNS;
    this.activeRunId = run.id;
    this.cancelRequested = false;
    saveHistory(this.runs);

    void this._executeSuite(run, suite);
    return { ok: true, status: 202, run };
  }

  cancelRun(id) {
    if (!this.activeRunId || (id && id !== this.activeRunId)) {
      return { ok: false, status: 404, error: "No matching active QA run to cancel." };
    }
    this.cancelRequested = true;
    const run = this.getRun(this.activeRunId);
    if (run) {
      this._appendLog(run, "\n[QA] Cancel requested by admin...\n");
    }
    if (this.activeChild) {
      try {
        this.activeChild.kill("SIGTERM");
      } catch {
        // ignore
      }
    }
    return { ok: true, status: 200, message: "Cancellation signal sent." };
  }

  _appendLog(run, chunk) {
    run.logs += chunk;
    if (run.logs.length > MAX_LOG_CHARS) {
      run.logs = `...(truncated older logs)...\n${run.logs.slice(-MAX_LOG_CHARS)}`;
    }
  }

  async _executeSuite(run, suite) {
    try {
      for (const step of suite.steps) {
        if (this.cancelRequested) break;
        this._appendLog(run, `\n=== [STEP] ${step.label} ===\n`);
        const code = await this._runStep(run, step, 180_000);
        if (this.cancelRequested) break;
        if (code === 0) {
          run.passedSteps += 1;
        } else if (code === 2) {
          // Exit code 2 from audio_qa.py means optional Python deps missing -> honest SKIPPED, never fake PASS
          run.skippedSteps += 1;
        } else {
          run.failedSteps += 1;
        }
        saveHistory(this.runs);
      }

      if (this.cancelRequested) {
        run.status = "CANCELLED";
      } else if (run.failedSteps > 0) {
        run.status = "FAIL";
      } else if (run.skippedSteps > 0) {
        run.status = "SKIPPED";
      } else {
        run.status = "PASS";
      }
    } catch (err) {
      this._appendLog(run, `\n[QA ERROR] ${err?.message || String(err)}\n`);
      run.status = "FAIL";
    } finally {
      run.finishedAt = new Date().toISOString();
      this.activeChild = null;
      this.activeRunId = null;
      this.cancelRequested = false;
      this._appendLog(run, `\n[QA] Finished with status: ${run.status}\n`);
      saveHistory(this.runs);
    }
  }

  _runStep(run, step, timeoutMs) {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (code) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.activeChild = null;
        resolve(code);
      };

      const child = spawn(step.cmd, step.args, {
        cwd: APP_ROOT,
        windowsHide: true,
        shell: false,
      });
      this.activeChild = child;

      const timer = setTimeout(() => {
        this._appendLog(run, `\n[QA TIMEOUT] Step "${step.label}" exceeded ${timeoutMs / 1000}s.\n`);
        try {
          child.kill("SIGTERM");
        } catch {
          // ignore
        }
        finish(124);
      }, timeoutMs);

      child.stdout?.on("data", (buf) => this._appendLog(run, buf.toString("utf8")));
      child.stderr?.on("data", (buf) => this._appendLog(run, buf.toString("utf8")));
      child.on("error", (err) => {
        this._appendLog(run, `[SPAWN ERROR] ${err.message}\n`);
        finish(2);
      });
      child.on("close", (code) => finish(typeof code === "number" ? code : 1));
    });
  }
}

export const qaRunner = new QARunner();
