import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { startAppServer } from "./helpers.mjs";

delete process.env.DATABASE_URL;

const { handleRequest } = await import("../src/app.js");
const { rateLimitClientId, resetRateLimitMemory } = await import("../src/middleware/security.js");

let app;

before(async () => {
  app = await startAppServer(handleRequest);
});

after(async () => {
  await app.close();
});

test("login limiter still 429s when the observed IPv4 changes inside the same /16", async () => {
  resetRateLimitMemory();
  const rotating = [
    "104.28.233.227",
    "104.28.233.228",
    "104.28.201.229",
    "104.28.233.230",
    "104.28.233.231",
    "104.28.233.236",
  ];

  assert.equal(
    rateLimitClientId({ headers: { "x-real-ip": rotating[0] } }, "login"),
    "104.28.0.0/16"
  );

  for (let i = 0; i < 5; i++) {
    const res = await fetch(app.url("/api/admin/login"), {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-real-ip": rotating[i] },
      body: JSON.stringify({ username: "wrong", password: "wrong" }),
    });
    assert.equal(res.status, 401, `attempt ${i + 1} should reach login`);
  }

  const blocked = await fetch(app.url("/api/admin/login"), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-real-ip": rotating[5] },
    body: JSON.stringify({ username: "wrong", password: "wrong" }),
  });
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get("retry-after")) >= 1);
});
