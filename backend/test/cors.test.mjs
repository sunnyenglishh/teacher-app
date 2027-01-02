import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { startAppServer } from "./helpers.mjs";

delete process.env.DATABASE_URL;

const { handleRequest } = await import("../src/app.js");

const ALLOWED = "https://nanheguru.in";
const ALLOWED_WWW = "https://www.nanheguru.in";
const ALLOWED_LILAC = "https://teacher-app-lilac.vercel.app";
const BLOCKED = "https://evil.example";

let app;

before(async () => {
  app = await startAppServer(handleRequest);
});

after(async () => {
  await app.close();
});

async function get(path, origin) {
  const headers = { "x-real-ip": `203.0.113.${Math.floor(Math.random() * 200) + 20}` };
  if (origin) headers.Origin = origin;
  return fetch(app.url(path), { headers });
}

test("allowed Origin gets ACAO on health, 404, audio, and error responses", async () => {
  const health = await get("/api/health", ALLOWED);
  assert.equal(health.status, 200);
  assert.equal(health.headers.get("access-control-allow-origin"), ALLOWED);

  const missing = await get("/api/does-not-exist", ALLOWED);
  assert.equal(missing.status, 404);
  assert.equal(missing.headers.get("access-control-allow-origin"), ALLOWED);

  const audio = await get("/api/audio/sample/meethi_madam", ALLOWED);
  assert.ok(audio.status === 200 || audio.status === 404);
  assert.equal(audio.headers.get("access-control-allow-origin"), ALLOWED);

  const badId = await get("/api/progress/x", ALLOWED);
  assert.equal(badId.status, 400);
  assert.equal(badId.headers.get("access-control-allow-origin"), ALLOWED);

  const loginIp = "203.0.113.240";
  for (let i = 0; i < 6; i++) {
    await fetch(app.url("/api/admin/login"), {
      headers: { Origin: ALLOWED, "x-real-ip": loginIp },
    });
  }
  const limited = await fetch(app.url("/api/admin/login"), {
    headers: { Origin: ALLOWED, "x-real-ip": loginIp },
  });
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("access-control-allow-origin"), ALLOWED);
  assert.ok(limited.headers.get("retry-after"));
});

test("production site origins get ACAO", async () => {
  for (const origin of [ALLOWED, ALLOWED_WWW, ALLOWED_LILAC]) {
    const health = await get("/api/health", origin);
    assert.equal(health.status, 200);
    assert.equal(health.headers.get("access-control-allow-origin"), origin);
  }
});

test("disallowed Origin does not get ACAO", async () => {
  const health = await get("/api/health", BLOCKED);
  assert.equal(health.status, 200);
  assert.equal(health.headers.get("access-control-allow-origin"), null);
});
