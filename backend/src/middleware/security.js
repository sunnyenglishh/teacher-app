/**
 * Zero-dependency Node 20 Security Middleware for Nanhe Guru Backend.
 * Covers: CORS allowlist, security headers, rate limiting (429 + Retry-After),
 * request body limits (100 KB), request timeout, and input validation helpers.
 *
 * Rate limiting is shared across Vercel instances through Postgres (rate_limits).
 * If DATABASE_URL is missing or the DB query errors/times out, the limiter
 * falls back to the in-memory buckets so the site stays up.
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

function firstHeaderValue(value) {
  if (Array.isArray(value)) value = value[0];
  if (typeof value !== "string") return "";
  return value.trim();
}

export function getClientIp(req) {
  // Vercel overwrites these with the connecting public IP. Prefer the
  // preserved Vercel header, then x-forwarded-for, then x-real-ip.
  const vercelFwd = firstHeaderValue(req.headers?.["x-vercel-forwarded-for"]);
  if (vercelFwd) return vercelFwd.split(",")[0].trim().slice(0, 128);
  const fwd = firstHeaderValue(req.headers?.["x-forwarded-for"]);
  if (fwd) {
    const first = fwd.split(",")[0].trim();
    if (first) return first.slice(0, 128);
  }
  const realIp = firstHeaderValue(req.headers?.["x-real-ip"]);
  if (realIp) return realIp.slice(0, 128);
  const sock = req.socket?.remoteAddress;
  return sock ? String(sock).slice(0, 128) : "unknown";
}

function ipv4Octets(ip) {
  const m = String(ip || "").match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return null;
  const oct = m.slice(1).map(Number);
  if (oct.some((n) => n > 255)) return null;
  return oct;
}

// Login clients on WARP / rotating NAT change address between requests
// (prod keys were 104.28.201.x vs 104.28.233.x). Scope login to IPv4 /16
// so the 5/15m budget still applies. Other tiers stay on the exact IP.
export function rateLimitClientId(req, tierName = "read") {
  const ip = getClientIp(req);
  if (tierName !== "login") return ip;
  const oct = ipv4Octets(ip);
  if (!oct) return ip;
  return `${oct[0]}.${oct[1]}.0.0/16`;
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

const RATE_LIMIT_DB_TIMEOUT_MS = 300;
const RATE_LIMIT_CLEANUP_EVERY_MS = 60_000;

const CREATE_RATE_LIMITS_SQL = `
CREATE TABLE IF NOT EXISTS public.rate_limits (
  key text PRIMARY KEY,
  count integer NOT NULL,
  reset_at timestamptz NOT NULL
);
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY`;

const UPSERT_RATE_LIMIT_SQL = `
INSERT INTO public.rate_limits (key, count, reset_at)
VALUES ($1, 1, NOW() + ($2::double precision * INTERVAL '1 millisecond'))
ON CONFLICT (key) DO UPDATE SET
  count = CASE
    WHEN public.rate_limits.reset_at <= NOW() THEN 1
    ELSE public.rate_limits.count + 1
  END,
  reset_at = CASE
    WHEN public.rate_limits.reset_at <= NOW()
      THEN NOW() + ($2::double precision * INTERVAL '1 millisecond')
    ELSE public.rate_limits.reset_at
  END
RETURNING count, reset_at`;

let tableReady = false;
let tableEnsurePromise = null;
let lastCleanupAt = 0;

export function resetRateLimitMemory() {
  buckets.clear();
}

let loggedRateLimitDbError = false;

function logRateLimitDbError(err) {
  if (loggedRateLimitDbError) return;
  loggedRateLimitDbError = true;
  console.error("[rate_limit_db]", err?.code || err?.name || "Error");
}

export function checkRateLimitMemory(req, tierName = "read") {
  const tier = RATE_LIMIT_TIERS[tierName] || RATE_LIMIT_TIERS.read;
  const key = `${tierName}:${rateLimitClientId(req, tierName)}`;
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

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error("rate_limit_db_timeout");
      err.code = "RATE_LIMIT_TIMEOUT";
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function isIgnorableDdlError(err) {
  const code = err?.code;
  // Concurrent CREATE TABLE IF NOT EXISTS can race on pg_type / pg_class.
  return code === "42P07" || code === "23505" || code === "42710";
}

async function getSharedPool() {
  // Dynamic import avoids a cycle: env.js already imports this module.
  const { getPgPool } = await import("../config/pgPool.js");
  return getPgPool();
}

async function ensureRateLimitsTable(pool) {
  if (tableReady) return;
  if (!tableEnsurePromise) {
    tableEnsurePromise = pool
      .query(CREATE_RATE_LIMITS_SQL)
      .then(() => {
        tableReady = true;
      })
      .catch((err) => {
        tableEnsurePromise = null;
        if (isIgnorableDdlError(err)) {
          tableReady = true;
          return;
        }
        throw err;
      });
  }
  await tableEnsurePromise;
}

function maybeCleanupExpired(pool) {
  const now = Date.now();
  if (now - lastCleanupAt < RATE_LIMIT_CLEANUP_EVERY_MS) return;
  lastCleanupAt = now;
  pool.query("DELETE FROM public.rate_limits WHERE reset_at < NOW()").catch(() => {});
}

async function checkRateLimitPostgres(req, tierName) {
  const pool = await getSharedPool();
  if (!pool) return null;

  const tier = RATE_LIMIT_TIERS[tierName] || RATE_LIMIT_TIERS.read;
  const key = `${tierName}:${rateLimitClientId(req, tierName)}`;

  const result = await withTimeout(
    (async () => {
      await ensureRateLimitsTable(pool);
      const upsert = await pool.query(UPSERT_RATE_LIMIT_SQL, [key, tier.windowMs]);
      maybeCleanupExpired(pool);
      return upsert;
    })(),
    RATE_LIMIT_DB_TIMEOUT_MS
  );

  const row = result?.rows?.[0];
  if (!row) return null;

  const count = Number(row.count);
  const resetAt = new Date(row.reset_at).getTime();
  if (!Number.isFinite(count) || !Number.isFinite(resetAt)) return null;

  if (count > tier.max) {
    const retryAfterSec = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));
    return { allowed: false, retryAfterSec, remaining: 0 };
  }
  return { allowed: true, retryAfterSec: 0, remaining: Math.max(0, tier.max - count) };
}

export async function checkRateLimit(req, tierName = "read") {
  try {
    const pgResult = await checkRateLimitPostgres(req, tierName);
    if (pgResult) return pgResult;
  } catch (err) {
    logRateLimitDbError(err);
    // Fail open to the in-memory limiter so a DB blip cannot take the site down.
  }
  return checkRateLimitMemory(req, tierName);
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
