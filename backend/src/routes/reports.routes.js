import { bugReportStore, VALID_REPORT_CATEGORIES } from "../storage/bugReportStore.js";

const RATE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const RATE_MAX_PER_IP = 12;
const ipHits = new Map();

function checkRateLimit(req) {
  const fwd = req?.headers?.["x-forwarded-for"];
  const ip =
    (typeof fwd === "string" && fwd.split(",")[0]?.trim()) ||
    req?.socket?.remoteAddress ||
    "unknown";
  const now = Date.now();
  const prev = (ipHits.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX_PER_IP) {
    ipHits.set(ip, prev);
    return false;
  }
  prev.push(now);
  ipHits.set(ip, prev);
  if (ipHits.size > 500) {
    for (const [k, list] of ipHits.entries()) {
      if (!list.some((ts) => now - ts < RATE_WINDOW_MS)) {
        ipHits.delete(k);
      }
    }
  }
  return true;
}

export async function handlePostBugReport(body, req) {
  if (!checkRateLimit(req)) {
    return {
      status: 429,
      body: { ok: false, error: "Too many reports submitted. Please try again in a few minutes." },
    };
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {
      status: 400,
      body: { ok: false, error: "Invalid JSON payload." },
    };
  }

  const category = String(body.category || "").trim().toLowerCase();
  if (!VALID_REPORT_CATEGORIES.has(category)) {
    return {
      status: 400,
      body: {
        ok: false,
        error: "Invalid category. Allowed: audio, 3d, question, slate, other.",
      },
    };
  }

  if (typeof body.message !== "string") {
    return {
      status: 400,
      body: { ok: false, error: "Message text is required." },
    };
  }

  const trimmedMsg = body.message.trim();
  if (trimmedMsg.length < 2) {
    return {
      status: 400,
      body: { ok: false, error: "Please enter at least 2 characters describing the issue." },
    };
  }
  if (trimmedMsg.length > 500) {
    return {
      status: 400,
      body: { ok: false, error: "Message must be 500 characters or fewer." },
    };
  }

  // Extract coarse non-PII geo headers provided by Vercel edge (never store raw IP).
  const rawCity = req?.headers?.["x-vercel-ip-city"];
  const rawRegion = req?.headers?.["x-vercel-ip-country-region"];
  const rawCountry = req?.headers?.["x-vercel-ip-country"];
  const city = typeof rawCity === "string" ? decodeURIComponent(rawCity).trim().slice(0, 64) : null;
  const region = typeof rawRegion === "string" ? rawRegion.trim().slice(0, 32) : null;
  const country = typeof rawCountry === "string" ? rawCountry.trim().slice(0, 16) : null;

  // Strictly allowlist non-PII technical + coarse geo fields only
  const result = await bugReportStore.createReport({
    category,
    message: trimmedMsg,
    teacher: body.teacher,
    lang: body.lang,
    questionId: body.questionId,
    screen: body.screen,
    appVersion: body.appVersion,
    city: city || null,
    region: region || null,
    country: country || null,
  });

  if (!result.ok) {
    return { status: 400, body: { ok: false, error: result.error } };
  }

  return {
    status: 201,
    body: {
      ok: true,
      report: result.report,
    },
  };
}
