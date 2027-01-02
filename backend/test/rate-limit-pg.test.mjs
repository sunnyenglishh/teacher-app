import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { hit, startAppServer } from "./helpers.mjs";

const LOCAL_PG =
  process.env.RATE_LIMIT_TEST_DATABASE_URL ||
  "postgresql://teacher:teacher@localhost:5432/teacher_app_test";

process.env.DATABASE_URL = LOCAL_PG;

const { handleRequest } = await import("../src/app.js");
const { RATE_LIMIT_TIERS, resetRateLimitMemory } = await import("../src/middleware/security.js");
const { getPgPool } = await import("../src/config/pgPool.js");

let app;
let pool;
let pgAvailable = false;

before(async () => {
  pool = getPgPool();
  try {
    await pool.query("SELECT 1");
    pgAvailable = true;
    await pool.query("DROP TABLE IF EXISTS public.rate_limits");
  } catch (err) {
    console.warn(`[rate-limit-pg] skipping Postgres tests: ${err.message}`);
  }
  app = await startAppServer(handleRequest);
});

after(async () => {
  if (app) await app.close();
  if (pool) await pool.end().catch(() => {});
});

test("Postgres limiter shares counts across in-memory resets and returns 429 + Retry-After", async (t) => {
  if (!pgAvailable) {
    t.skip("local Postgres is not available");
    return;
  }

  resetRateLimitMemory();
  const ip = "203.0.113.52";
  const max = RATE_LIMIT_TIERS.login.max;

  for (let i = 0; i < max; i++) {
    const res = await hit(app.url("/api/admin/login"), { ip });
    assert.notEqual(res.status, 429, `request ${i + 1} should be allowed`);
  }

  const row = await pool.query("SELECT count, reset_at FROM public.rate_limits WHERE key = $1", ["login:203.0.0.0/16"]);
  assert.equal(row.rows[0]?.count, max);

  // Simulate a second serverless instance with empty memory; Postgres must still block.
  resetRateLimitMemory();
  const blocked = await hit(app.url("/api/admin/login"), { ip });
  assert.equal(blocked.status, 429);
  const retryAfter = Number(blocked.headers.get("retry-after"));
  assert.ok(Number.isFinite(retryAfter) && retryAfter >= 1, `Retry-After missing/invalid: ${blocked.headers.get("retry-after")}`);
});
