import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { hit, startAppServer } from "./helpers.mjs";

process.env.DATABASE_URL = "postgresql://teacher:teacher@127.0.0.1:1/does_not_exist";

const { handleRequest } = await import("../src/app.js");
const { RATE_LIMIT_TIERS, resetRateLimitMemory } = await import("../src/middleware/security.js");
const { getPgPool } = await import("../src/config/pgPool.js");

let app;

before(async () => {
  app = await startAppServer(handleRequest);
});

after(async () => {
  await app.close();
  const pool = getPgPool();
  if (pool) await pool.end().catch(() => {});
});

test("falls back to the in-memory limiter when the database is unavailable", async () => {
  resetRateLimitMemory();
  const ip = "203.0.113.51";
  const max = RATE_LIMIT_TIERS.login.max;
  const started = Date.now();

  for (let i = 0; i < max; i++) {
    const res = await hit(app.url("/api/admin/login"), { ip });
    assert.notEqual(res.status, 429, `request ${i + 1} should fail open and be allowed`);
    assert.notEqual(res.status, 500, `request ${i + 1} must not take the site down`);
  }

  const blocked = await hit(app.url("/api/admin/login"), { ip });
  const elapsed = Date.now() - started;
  assert.equal(blocked.status, 429);
  const retryAfter = Number(blocked.headers.get("retry-after"));
  assert.ok(Number.isFinite(retryAfter) && retryAfter >= 1, `Retry-After missing/invalid: ${blocked.headers.get("retry-after")}`);
  // 6 requests * 300ms DB timeout plus handler work should stay well under a hung pool timeout.
  assert.ok(elapsed < 8000, `fallback was too slow (${elapsed}ms); limiter timeout is not working`);
});
