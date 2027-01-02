import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { hit, startAppServer } from "./helpers.mjs";

delete process.env.DATABASE_URL;

const { handleRequest } = await import("../src/app.js");
const { RATE_LIMIT_TIERS, getClientIp, resetRateLimitMemory } = await import("../src/middleware/security.js");

let app;

before(async () => {
  app = await startAppServer(handleRequest);
});

after(async () => {
  await app.close();
});

test("getClientIp prefers x-vercel-forwarded-for, then x-forwarded-for, then x-real-ip", () => {
  assert.equal(
    getClientIp({
      headers: {
        "x-vercel-forwarded-for": "203.0.113.10",
        "x-real-ip": "198.51.100.9",
        "x-forwarded-for": "198.51.100.1, 192.0.2.1",
      },
      socket: { remoteAddress: "127.0.0.1" },
    }),
    "203.0.113.10"
  );
  assert.equal(
    getClientIp({
      headers: { "x-forwarded-for": "198.51.100.1, 192.0.2.1" },
      socket: { remoteAddress: "127.0.0.1" },
    }),
    "198.51.100.1"
  );
});

test("hammering login past the limit returns 429 with Retry-After (in-memory fallback)", async () => {
  resetRateLimitMemory();
  const ip = "203.0.113.50";
  const max = RATE_LIMIT_TIERS.login.max;

  for (let i = 0; i < max; i++) {
    const res = await hit(app.url("/api/admin/login"), { ip });
    assert.notEqual(res.status, 429, `request ${i + 1} should be allowed`);
  }

  const blocked = await hit(app.url("/api/admin/login"), { ip });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.body?.ok, false);
  const retryAfter = Number(blocked.headers.get("retry-after"));
  assert.ok(Number.isFinite(retryAfter) && retryAfter >= 1, `Retry-After missing/invalid: ${blocked.headers.get("retry-after")}`);
});
