import fs from "node:fs";
import path from "node:path";
import { ENV } from "./config/env.js";
import { isSupabaseConfigured } from "./config/supabase.js";
import { isPgConfigured } from "./config/pgPool.js";
import { dataLoader } from "./services/dataLoader.js";
import { handleQuestionsRoute } from "./routes/questions.routes.js";
import { handleAudioAuditRoute, handleAudioManifestRoute } from "./routes/audio.routes.js";
import { handleTeachersRoute } from "./routes/teachers.routes.js";
import { handleGetProgress, handlePostProgress } from "./routes/progress.routes.js";
import { getSttStatus, handleSttRoute } from "./routes/stt.routes.js";
import {
  handleAdminColabBatch,
  handleAdminCreateQuestion,
  handleAdminDeleteQuestion,
  handleAdminListProgress,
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

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 256_000) reject(new Error("Payload too large"));
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": ENV.CORS_ORIGIN,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(payload));
}

export async function handleRequest(req, res) {
    if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": ENV.CORS_ORIGIN,
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    res.end();
    return;
  }

  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const p = url.pathname.replace(/\/+$/, "") || "/";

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
        "Access-Control-Allow-Origin": ENV.CORS_ORIGIN,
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
      const r = await handleGetProgress(childId);
      return sendJson(res, r.status, r.body);
    }

    if (req.method === "POST" && p === "/api/progress") {
      const body = await readBody(req);
      const r = await handlePostProgress(body);
      return sendJson(res, r.status, r.body);
    }

    return sendJson(res, 404, { ok: false, error: `Route not found: ${req.method} ${p}` });
  } catch (err) {
    return sendJson(res, 500, { ok: false, error: err?.message || "Internal server error" });
  }
}
