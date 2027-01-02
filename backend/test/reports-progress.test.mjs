import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { startAppServer } from "./helpers.mjs";

delete process.env.DATABASE_URL;
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const { handleRequest } = await import("../src/app.js");

let app;

before(async () => {
  app = await startAppServer(handleRequest);
});

after(async () => {
  await app.close();
});

test("POST /api/progress persists a child record for later GET", async () => {
  const childId = "kid_test01";
  const post = await fetch(app.url("/api/progress"), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-real-ip": "203.0.113.41" },
    body: JSON.stringify({ childId, category: "math", correct: true, streak: 2 }),
  });
  assert.equal(post.status, 200);
  const posted = await post.json();
  assert.equal(posted.ok, true);
  assert.equal(posted.progress.childId, childId);
  assert.equal(posted.progress.totalAnswered, 1);

  const get = await fetch(app.url(`/api/progress/${childId}`), {
    headers: { "x-real-ip": "203.0.113.42" },
  });
  assert.equal(get.status, 200);
  const got = await get.json();
  assert.equal(got.progress.childId, childId);
  assert.equal(got.progress.totalAnswered, 1);
  assert.equal(got.progress.totalCorrect, 1);
});

test("POST /api/progress rejects an invalid childId", async () => {
  const res = await fetch(app.url("/api/progress"), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-real-ip": "203.0.113.43" },
    body: JSON.stringify({ childId: "x", category: "math", correct: true }),
  });
  assert.equal(res.status, 400);
});

test("POST /api/reports accepts a valid bug report", async () => {
  const res = await fetch(app.url("/api/reports"), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-real-ip": "203.0.113.44" },
    body: JSON.stringify({
      category: "audio",
      message: "Clip cuts off early",
      teacher: "meethi_madam",
      lang: "hi",
      screen: "quiz",
    }),
  });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.ok(body.report?.id);
  assert.equal(body.report.category, "audio");
  assert.equal(body.report.status, "open");
});

test("POST /api/reports rejects a short message", async () => {
  const res = await fetch(app.url("/api/reports"), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-real-ip": "203.0.113.45" },
    body: JSON.stringify({ category: "other", message: "x" }),
  });
  assert.equal(res.status, 400);
});
