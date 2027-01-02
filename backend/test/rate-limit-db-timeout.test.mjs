import assert from "node:assert/strict";
import net from "node:net";
import { after, before, test } from "node:test";
import { hit, startAppServer } from "./helpers.mjs";

const sockets = [];
const blackhole = net.createServer((socket) => {
  sockets.push(socket);
});
await new Promise((resolve) => blackhole.listen(0, "127.0.0.1", resolve));
const pgPort = blackhole.address().port;

process.env.DATABASE_URL = `postgresql://teacher:teacher@localhost:${pgPort}/postgres`;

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
  for (const socket of sockets) socket.destroy();
  await new Promise((resolve) => blackhole.close(resolve));
});

test("falls back within the short DB timeout when Postgres accepts but never responds", async () => {
  resetRateLimitMemory();
  const ip = "203.0.113.53";
  const max = RATE_LIMIT_TIERS.login.max;
  const started = Date.now();

  for (let i = 0; i < max; i++) {
    const res = await hit(app.url("/api/admin/login"), { ip });
    assert.notEqual(res.status, 429, `request ${i + 1} should fail open and be allowed`);
    assert.notEqual(res.status, 500);
  }

  const blocked = await hit(app.url("/api/admin/login"), { ip });
  const elapsed = Date.now() - started;
  assert.equal(blocked.status, 429);
  const retryAfter = Number(blocked.headers.get("retry-after"));
  assert.ok(Number.isFinite(retryAfter) && retryAfter >= 1);
  // 6 * 300ms timeout = 1800ms, plus handler overhead. Must not wait for the 8s pool timeout.
  assert.ok(elapsed >= 1500, `expected the 300ms timeout to apply, elapsed=${elapsed}ms`);
  assert.ok(elapsed < 6000, `limiter hung too long (${elapsed}ms)`);
});
