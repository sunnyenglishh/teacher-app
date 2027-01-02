/**
 * Real-Browser Headless E2E QA Test (Playwright, Mobile 390x844 viewport)
 *
 * Unlike static JSON/manifest tests, this actually opens the live app in Chromium,
 * catches console errors, pageerror crashes, HTTP 400+ / 404 responses, checks room
 * alignment (Sheru = jungle), and verifies Sheru's sunglasses ACTUALLY move in 3D
 * world coordinates via window.__qa.point("SheruShadesRigid").
 *
 * Usage:
 *   node tools/e2e_real_app.mjs
 *   QA_APP_URL=http://localhost:3000 node tools/e2e_real_app.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, "..");
const SHOTS_DIR = path.join(APP_ROOT, "tools", "qa_screenshots");
const BASE_URL = process.env.QA_APP_URL || "http://localhost:3000";

function dist3(a, b) {
  if (!a || !b) return 0;
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

async function main() {
  let chromium;
  try {
    ({ chromium } = await import("playwright"));
  } catch {
    console.log("[SKIPPED] Playwright is not installed yet. Run: npm i -D playwright && npx playwright install chromium");
    process.exit(2);
  }

  // Verify the app server is actually reachable (and isn't the WhatsApp QR page!)
  try {
    const res = await fetch(BASE_URL, { signal: AbortSignal.timeout(4000) });
    const html = await res.text();
    if (!res.ok) {
      console.log(`[SKIPPED] ${BASE_URL} returned HTTP ${res.status}. Start the 3D Teacher app on port 3000 first.`);
      process.exit(2);
    }
    if (/Connect WhatsApp/i.test(html)) {
      console.log(`[FAIL] ${BASE_URL} is currently serving the WhatsApp MCP QR page instead of the 3D Teacher App! Move WhatsApp MCP off port 3000 or start Next.js on port 3000.`);
      process.exit(1);
    }
  } catch {
    console.log(`[SKIPPED] ${BASE_URL} is not running right now. Start the 3D Teacher app (port 3000) to run real-browser E2E checks.`);
    process.exit(2);
  }

  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  const badRequests = [];

  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && !res.url().includes("favicon")) {
      badRequests.push(`${res.status()} ${res.url()}`);
    }
  });

  const checks = [];
  const record = (ok, label, detail = "") => {
    checks.push({ ok, label, detail });
    console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  };

  try {
    console.log(`=== Real-Browser Playwright E2E (${BASE_URL}, 390x844 mobile) ===`);
    await page.addInitScript(() => {
      try { window.localStorage.setItem("nanhe_guru_story_loader_seen_v1", "1"); } catch {}
    });
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.waitForTimeout(2500);

    await page.screenshot({ path: path.join(SHOTS_DIR, "01_start_mobile.png") });
    const title = await page.title();
    record(Boolean(title) && !/whatsapp/i.test(title), "App loaded (not WhatsApp QR)", `title="${title}"`);

    // Check Sheru Sir card is visible on mobile and clickable
    const sheruBtn = page.getByText(/शेरू सर|Sheru Sir/i).first();
    const sheruVisible = await sheruBtn.isVisible().catch(() => false);
    record(sheruVisible, "Sheru Sir visible on mobile StartScreen");

    if (sheruVisible) {
      await sheruBtn.click();
      await page.waitForTimeout(800);
      const startBtn = page.getByRole("button", { name: /फ्री प्ले|Free Play|शुरू करें|चलो सीखें|Start|Play|खेलें/i }).first();
      if (await startBtn.isVisible().catch(() => false)) {
        await startBtn.click().catch(() => {});
      }
      await page.waitForTimeout(1500);
      // If LevelMap opens, click Level 1 to enter the 3D classroom
      const lvl1Btn = page.getByRole("button", { name: /लेवल 1|Level 1/i }).first();
      if (await lvl1Btn.isVisible().catch(() => false)) {
        await lvl1Btn.click().catch(() => {});
      }
      await page.waitForFunction(() => Boolean(window.__qa), { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(1200);
      await page.screenshot({ path: path.join(SHOTS_DIR, "02_sheru_room_mobile.png") });

      const qaState = await page.evaluate(() => window.__qa || null);
      if (!qaState) {
        record(false, "window.__qa hook active", "Rebuild/refresh app to expose window.__qa on localhost");
      } else {
        record(qaState.characterId === "sheru", "Active teacher is Sheru Sir", `got=${qaState.characterId}`);
        record(qaState.room === "jungle", "Sheru Sir renders in JUNGLE room", `got=${qaState.room}`);
        record(Boolean(qaState.hasShadesRigid), "Sheru sunglasses detached as rigid Head-bone group");

        // Measure REAL 3D world motion of sunglasses when mood flips to "thinking"
        const before = await page.evaluate(() => window.__qa.point("SheruShadesRigid"));
        await page.evaluate(() => window.__qa.setMood("thinking"));
        await page.waitForTimeout(1200);
        const after = await page.evaluate(() => window.__qa.point("SheruShadesRigid"));
        const moved = dist3(before, after);
        await page.screenshot({ path: path.join(SHOTS_DIR, "03_sheru_shades_thinking.png") });
        record(
          moved > 0.05,
          "Sheru sunglasses ACTUALLY move in 3D when thinking",
          `moved=${moved.toFixed(4)}m (before=${JSON.stringify(before)}, after=${JSON.stringify(after)})`
        );
        await page.evaluate(() => window.__qa.setMood("neutral"));
      }
    }

    record(pageErrors.length === 0, "Zero runtime page crashes (pageerror)", pageErrors.slice(0, 3).join(" | "));
    record(consoleErrors.length === 0, "Zero browser console errors", consoleErrors.slice(0, 3).join(" | "));
    record(badRequests.length === 0, "Zero HTTP 400+ / 404 network errors", badRequests.slice(0, 5).join(" | "));
  } finally {
    await browser.close();
  }

  const failed = checks.filter((c) => !c.ok);
  console.log(`\nScreenshots saved in: ${SHOTS_DIR}`);
  console.log(`Result: ${checks.length - failed.length} passed, ${failed.length} failed`);
  process.exit(failed.length === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("[E2E ERROR]", err?.message || err);
  process.exit(1);
});
