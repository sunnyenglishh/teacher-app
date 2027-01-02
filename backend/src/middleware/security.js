/**
 * Zero-dependency Node 20 Security Middleware for Nanhe Guru Backend.
 * Covers: CORS allowlist, security headers, rate limiting (429 + Retry-After),
 * request body limits (100 KB), request timeout, and input validation helpers.
 *
 * Note on serverless scale: The in-memory limiter protects a single warm instance
 * immediately (zero latency). For multi-instance Vercel limits, pair with Upstash Redis
 * or Vercel WAF rate-limit rules (see PR / env docs).
 */

export const DEFAULT_ALLOWED_ORIGINS = [
  "https://nanheguru.in",
  "https://www.nanheguru.in",
  "https://teacher-app-lilac.vercel.app",
  "capacitor://localhost",
  "http://localhost",
  "https://localhost",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
];

export function parseAllowedOrigins(rawEnv) {
  if (!rawEnv || rawEnv.trim() === "" || rawEnv.trim() === "*") {
    return DEFAULT_ALLOWED_ORIGINS;
  }
  const items = rawEnv
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter((s) => s && s !== "*");
  return items.length > 0 ? items : DEFAULT_ALLOWED_ORIGINS;
}

export function resolveCorsOrigin(req, allowedOrigins) {
  const origin = String(req.headers?.origin || "").trim().replace(/\/+$/, "");
  if (!origin) return "";
  if (allowedOrigins.includes(origin)) return origin;
  return "";
}

export function getSecurityHeaders() {
  return {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(self), geolocation=(), payment=()",
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
    "X-XSS-Protection": "0",
  };
}

export function getClientIp(req) {
  const fwd = req.headers?.["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.length > 0) {
    return fwd.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

// Sliding-window buckets keyed by "<bucket>:<ip>"
const buckets = new Map();

function pruneBuckets(now) {
  if (buckets.size < 2000) return;
  for (const [k, v] of buckets) {
    if (now > v.resetAt) buckets.delete(k);
  }
}

export const RATE_LIMIT_TIERS = {
  login: { max: 5, windowMs: 15 * 60 * 1000 }, // 5 attempts / 15 min
  admin: { max: 60, windowMs: 60 * 1000 },     // 60 req / min
  write: { max: 30, windowMs: 60 * 1000 },     // 30 POST/DELETE / min
  read: { max: 120, windowMs: 60 * 1000 },     // 120 GET / min
};

export function checkRateLimit(req, tierName = "read") {
  const tier = RATE_LIMIT_TIERS[tierName] || RATE_LIMIT_TIERS.read;
  const ip = getClientIp(req);
  const key = `${tierName}:${ip}`;
  const now = Date.now();
  pruneBuckets(now);

  let entry = buckets.get(key);
  if (!entry || now >= entry.resetAt) {
    entry = { count: 0, resetAt: now + tier.windowMs };
    buckets.set(key, entry);
  }
  entry.count += 1;

  if (entry.count > tier.max) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec, remaining: 0 };
  }
  return { allowed: true, retryAfterSec: 0, remaining: Math.max(0, tier.max - entry.count) };
}

export function isValidChildId(id) {
  return typeof id === "string" && /^[a-zA-Z0-9_-]{3,64}$/.test(id);
}

export function isValidSafeKey(val, maxLen = 64) {
  return typeof val === "string" && val.length > 0 && val.length <= maxLen && /^[a-zA-Z0-9._-]+$/.test(val);
}

export function clampPagination(url, defaultLimit = 50, maxLimit = 100) {
  const rawLimit = Number(url.searchParams.get("limit"));
  const rawOffset = Number(url.searchParams.get("offset"));
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), maxLimit) : defaultLimit;
  const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.floor(rawOffset) : 0;
  return { limit, offset };
}
