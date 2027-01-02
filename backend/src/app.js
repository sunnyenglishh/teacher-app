import fs from "node:fs";
import path from "node:path";
import { ENV } from "./config/env.js";
import { isSupabaseConfigured } from "./config/supabase.js";
import { isPgConfigured } from "./config/pgPool.js";
import { dataLoader } from "./services/dataLoader.js";
import { handleQuestionsRoute } from "./routes/questions.routes.js";
import { handleAudioAuditRoute, handleAudioManifestRoute } from "./routes/audio.routes.js";
import { handleTeachersRoute } from "./routes/teachers.routes.js";
import { handleGetDialoguePack } from "./routes/dialogues.routes.js";
import { handleGetProgress, handlePostProgress } from "./routes/progress.routes.js";
import { handlePostBugReport } from "./routes/reports.routes.js";
import { getSttStatus, handleSttRoute } from "./routes/stt.routes.js";
import {
  handleAdminActivateDialogue,
  handleAdminColabBatch,
  handleAdminCreateQuestion,
  handleAdminDeleteQuestion,
  handleAdminListDialogues,
  handleAdminListProgress,
  handleAdminListReports,
  handleAdminQaCancel,
  handleAdminQaGetRun,
  handleAdminQaStart,
  handleAdminQaSuites,
  handleAdminResolveReport,
  handleAdminSaveDialogue,
  handleAdminUpdateTeacherVoice,
  MAYA2_VOICE_CATALOG,
} from "./routes/admin.routes.js";
import { renderAdminHtml } from "./admin/adminHtml.js";
import {
  createAdminSession,
  destroyAdminSession,
  isAdminAuthenticated,
  renderLoginHtml,
} from "./admin/auth.js";

import {
  checkRateLimit,
  getSecurityHeaders,
  isValidChildId,
  resolveCorsOrigin,
} from "./middleware/security.js";

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    let tooLarge = false;
    req.on("data", (chunk) => {
      if (tooLarge) return;
      raw += chunk;
      if (raw.length > ENV.MAX_BODY_BYTES) {
        tooLarge = true;
        const err = new Error("Payload too large");
        err.statusCode = 413;
        reject(err);
      }
    });
    req.on("end", () => {
      if (tooLarge) return;
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        const err = new Error("Invalid JSON body");
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, payload, req = null, extraHeaders = {}) {
  const allowOrigin = req ? resolveCorsOrigin(req, ENV.ALLOWED_ORIGINS) : "";
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...getSecurityHeaders(),
    ...(allowOrigin ? { "Access-Control-Allow-Origin": allowOrigin, Vary: "Origin" } : {}),
    ...extraHeaders,
  };
  res.writeHead(status, headers);
  res.end(JSON.stringify(payload));
}

export async function handleRequest(req, res) {
  // Enforce request timeout to guard against slowloris/hung requests
  if (typeof req.setTimeout === "function") {
    req.setTimeout(ENV.REQUEST_TIMEOUT_MS);
  }
  const allowOrigin = resolveCorsOrigin(req, ENV.ALLOWED_ORIGINS);
  // Apply CORS once so every later writeHead/sendJson path inherits ACAO,
  // including routes that forget to pass req into sendJson.
  if (allowOrigin) {
    res.setHeader("Access-Control-Allow-Origin", allowOrigin);
    res.setHeader("Vary", "Origin");
  }

  if (req.method === "OPTIONS") {
    res.writeHead(allowOrigin || !req.headers?.origin ? 204 : 403, {
      ...getSecurityHeaders(),
      ...(allowOrigin ? { "Access-Control-Allow-Origin": allowOrigin, Vary: "Origin" } : {}),
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    res.end();
    return;
  }

  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const p = url.pathname.replace(/\/+$/, "") || "/";

  // Tiered rate limiting (returns 429 + Retry-After)
  const tier =
    p === "/api/admin/login"
      ? "login"
      : p.startsWith("/api/admin/") || p === "/admin"
        ? "admin"
        : req.method === "POST" || req.method === "DELETE"
          ? "write"
          : "read";
  const rl = await checkRateLimit(req, tier);
  if (!rl.allowed) {
    return sendJson(
      res,
      429,
      { ok: false, error: "Too many requests. Please slow down." },
      req,
      { "Retry-After": String(rl.retryAfterSec) }
    );
  }

  try {
    if (req.method === "POST" && p === "/api/admin/login") {
      const body = await readBody(req);
      const cookie = createAdminSession(body?.username, body?.password);
      if (!cookie) {
        return sendJson(res, 401, { ok: false, error: "Invalid username or password" });
      }
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Set-Cookie": cookie,
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === "POST" && p === "/api/admin/logout") {
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Set-Cookie": destroyAdminSession(req),
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === "GET" && (p === "/admin" || p.startsWith("/admin/"))) {
      const html = isAdminAuthenticated(req) ? renderAdminHtml() : renderLoginHtml();
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      res.end(html);
      return;
    }

    if (p.startsWith("/api/admin/") && !isAdminAuthenticated(req)) {
      return sendJson(res, 401, { ok: false, error: "Admin authentication required" });
    }

    if (req.method === "GET" && p === "/api/admin/voices") {
      return sendJson(res, 200, { ok: true, voices: MAYA2_VOICE_CATALOG });
    }

    if (req.method === "POST" && p.startsWith("/api/admin/teachers/") && p.endsWith("/voice")) {
      const teacherId = decodeURIComponent(p.slice("/api/admin/teachers/".length, -"/voice".length));
      const body = await readBody(req);
      const r = await handleAdminUpdateTeacherVoice(teacherId, body);
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "GET" && p.startsWith("/api/admin/colab-batch/")) {
      const teacherId = decodeURIComponent(p.slice("/api/admin/colab-batch/".length));
      const r = handleAdminColabBatch(teacherId, url);
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "GET" && p === "/api/admin/progress") {
      const r = await handleAdminListProgress();
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "GET" && p === "/api/admin/reports") {
      const r = await handleAdminListReports(url);
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "POST" && p === "/api/admin/reports/resolve") {
      const body = await readBody(req);
      const r = await handleAdminResolveReport(body);
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "GET" && p === "/api/admin/dialogues") {
      const r = handleAdminListDialogues(url);
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "POST" && p === "/api/admin/dialogues") {
      const body = await readBody(req);
      const r = handleAdminSaveDialogue(body);
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "POST" && p === "/api/admin/dialogues/activate") {
      const body = await readBody(req);
      const r = handleAdminActivateDialogue(body);
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "GET" && p === "/api/admin/qa/suites") {
      const r = handleAdminQaSuites();
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "GET" && p === "/api/admin/qa/audio-report") {
      const reportFile = path.resolve(ENV.PUBLIC_DIR, "..", "backend", "storage", "audio_qa_report.json");
      if (!fs.existsSync(reportFile)) {
        return sendJson(res, 200, { ok: true, report: { source: "none", totalScanned: 0, flaggedCount: 0, items: [] } });
      }
      const report = JSON.parse(fs.readFileSync(reportFile, "utf8"));
      return sendJson(res, 200, { ok: true, report });
    }

    if (req.method === "POST" && p === "/api/admin/qa/audio-report") {
      const body = await readBody(req);
      const items = Array.isArray(body?.items) ? body.items : null;
      if (!items) {
        return sendJson(res, 400, { ok: false, error: "Expected JSON with an items[] array from tools/audio_qa_report.json." });
      }
      const report = {
        generatedAt: new Date().toISOString(),
        source: String(body?.source || "uploaded_colab_json"),
        note: String(body?.note || "Google Colab ऑडियो जाँच से अपलोड की गई रिपोर्ट।"),
        totalScanned: Number(body?.totalScanned || items.length),
        flaggedCount: items.length,
        items: items.slice(0, 1000),
      };
      const reportFile = path.resolve(ENV.PUBLIC_DIR, "..", "backend", "storage", "audio_qa_report.json");
      fs.mkdirSync(path.dirname(reportFile), { recursive: true });
      fs.writeFileSync(reportFile, JSON.stringify(report, null, 2), "utf8");
      return sendJson(res, 200, { ok: true, report });
    }

    if (req.method === "GET" && p === "/api/admin/audio-file") {
      const rel = String(url.searchParams.get("file") || "").replace(/^\/+/, "");
      const audioRoot = path.resolve(ENV.PUBLIC_DIR, "audio");
      const target = path.resolve(ENV.PUBLIC_DIR, rel);
      if (!target.startsWith(audioRoot + path.sep) || !target.endsWith(".mp3") || !fs.existsSync(target)) {
        return sendJson(res, 404, { ok: false, error: "Audio file not found." });
      }
      res.writeHead(200, { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" });
      fs.createReadStream(target).pipe(res);
      return;
    }

    if (req.method === "POST" && p === "/api/admin/qa/runs") {
      const body = await readBody(req);
      const r = handleAdminQaStart(body);
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "POST" && p.startsWith("/api/admin/qa/runs/") && p.endsWith("/cancel")) {
      const runId = decodeURIComponent(p.slice("/api/admin/qa/runs/".length, -"/cancel".length));
      const r = handleAdminQaCancel(runId);
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "GET" && p.startsWith("/api/admin/qa/runs/")) {
      const runId = decodeURIComponent(p.slice("/api/admin/qa/runs/".length));
      const r = handleAdminQaGetRun(runId);
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "POST" && p === "/api/admin/questions") {
      const body = await readBody(req);
      const r = await handleAdminCreateQuestion(body);
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "DELETE" && p.startsWith("/api/admin/questions/")) {
      const idParam = decodeURIComponent(p.slice("/api/admin/questions/".length));
      const r = await handleAdminDeleteQuestion(idParam);
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "GET" && (p === "/" || p === "/api/health")) {
      return sendJson(res, 200, {
        ok: true,
        service: "teacher-app-backend",
        database: isSupabaseConfigured() || isPgConfigured() ? "supabase-postgres" : "local-json",
        stage: "ready",
        uptimeSec: Math.round(process.uptime()),
        stats: dataLoader.getStats(),
      });
    }

    if (req.method === "GET" && p === "/api/teachers") {
      const r = handleTeachersRoute();
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "GET" && p === "/api/dialogues") {
      const r = handleGetDialoguePack(url);
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "GET" && p === "/api/questions") {
      const r = await handleQuestionsRoute(url);
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "GET" && p.startsWith("/api/audio/sample/")) {
      const teacherId = decodeURIComponent(p.slice("/api/audio/sample/".length));
      const voiceParam = (url.searchParams.get("voice") || "").trim().toLowerCase();
      const auditionDir = path.resolve(ENV.PUBLIC_DIR, "..", "maya2_audition_48", "mp3");
      const auditionCandidates = voiceParam
        ? [
            `aud_${teacherId}_${voiceParam}_welcome.mp3`,
            `aud_meethi_madam_${voiceParam}_welcome.mp3`,
            `aud_scientist_${voiceParam}_welcome.mp3`,
            `aud_aryabhata_${voiceParam}_welcome.mp3`,
            `aud_jadu_sir_${voiceParam}_welcome.mp3`,
            `aud_gappu_robot_${voiceParam}_welcome.mp3`,
          ]
        : [];
      let abs = null;
      if (fs.existsSync(auditionDir)) {
        for (const name of auditionCandidates) {
          const cand = path.join(auditionDir, name);
          if (fs.existsSync(cand)) { abs = cand; break; }
        }
        if (!abs && voiceParam) {
          const allAud = fs.readdirSync(auditionDir);
          const fuzzy = allAud.find((f) => f.toLowerCase().includes(`_${voiceParam}_welcome.mp3`))
            || allAud.find((f) => f.toLowerCase().includes(`_${voiceParam}_`));
          if (fuzzy) abs = path.join(auditionDir, fuzzy);
        }
      }
      if (!abs) {
        const sampleMap = {
          meethi_madam: "mexp_1.mp3",
          scientist: "intro.mp3",
          aryabhata: "intro_aryabhata.mp3",
          danda_sir: "danda_wrong_1.mp3",
          gappu_robot: "intro.mp3",
        };
        const file = sampleMap[teacherId] || "intro.mp3";
        abs = path.join(ENV.PUBLIC_DIR, "audio", file);
      }
      if (!abs || !fs.existsSync(abs)) {
        return sendJson(res, 404, { ok: false, error: `Sample MP3 not found for ${teacherId} (${voiceParam || "default"})` });
      }
      const buf = fs.readFileSync(abs);
      res.writeHead(200, {
        "Content-Type": "audio/mpeg",
        "Content-Length": buf.length,
        ...getSecurityHeaders(),
        ...(allowOrigin ? { "Access-Control-Allow-Origin": allowOrigin, Vary: "Origin" } : {}),
        "X-Sample-File": path.basename(abs),
        "Cache-Control": "no-store",
      });
      res.end(buf);
      return;
    }

    if (req.method === "GET" && p === "/api/audio/manifest") {
      const r = handleAudioManifestRoute(url);
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "GET" && p === "/api/audio/audit") {
      const r = handleAudioAuditRoute(url);
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "GET" && p === "/api/stt/status") {
      return sendJson(res, 200, { ok: true, ...getSttStatus() });
    }

    if (req.method === "POST" && p === "/api/stt") {
      const r = await handleSttRoute(req);
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "GET" && p.startsWith("/api/progress/")) {
      const childId = decodeURIComponent(p.slice("/api/progress/".length));
      if (!isValidChildId(childId)) {
        return sendJson(res, 400, { ok: false, error: "Invalid childId format" }, req);
      }
      const r = await handleGetProgress(childId);
      return sendJson(res, r.status, r.body, req);
    }

    if (req.method === "POST" && p === "/api/progress") {
      const body = await readBody(req);
      if (!body || typeof body !== "object" || !isValidChildId(body.childId)) {
        return sendJson(res, 400, { ok: false, error: "Invalid progress payload or childId" }, req);
      }
      const r = await handlePostProgress(body, req);
      return sendJson(res, r.status, r.body, req);
    }

    if (req.method === "POST" && p === "/api/reports") {
      const body = await readBody(req);
      const r = await handlePostBugReport(body, req);
      return sendJson(res, r.status, r.body, req);
    }

    return sendJson(res, 404, { ok: false, error: "Route not found" }, req);
  } catch (err) {
    const code = Number(err?.statusCode);
    if (code === 400 || code === 413) {
      return sendJson(res, code, { ok: false, error: code === 413 ? "Payload too large" : "Invalid request body" }, req);
    }
    // Never leak stack traces, raw DB errors, or child PII to clients
    console.error("[backend_error]", req.method, p, err?.name || "Error");
    return sendJson(res, 500, { ok: false, error: "Internal server error" }, req);
  }
}
