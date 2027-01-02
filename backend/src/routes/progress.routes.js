import { progressStore } from "../storage/progressStore.js";

export async function handleGetProgress(childId) {
  const rec = await progressStore.getChild(childId);
  const accuracyPct =
    rec.totalAnswered > 0 ? Math.round((rec.totalCorrect / rec.totalAnswered) * 100) : 0;

  return {
    status: 200,
    body: {
      ok: true,
      progress: rec,
      parentSummary: {
        daysCompleted: rec.daysPlayed.length,
        challengeTargetDays: 7,
        accuracyPct,
        strongestCategory:
          Object.entries(rec.byCategory).sort((a, b) => b[1].correct - a[1].correct)[0]?.[0] ?? null,
      },
    },
  };
}

function extractGeo(req) {
  const rawCity = req?.headers?.["x-vercel-ip-city"];
  const rawRegion = req?.headers?.["x-vercel-ip-country-region"];
  const rawCountry = req?.headers?.["x-vercel-ip-country"];
  let city = null;
  if (typeof rawCity === "string" && rawCity.trim()) {
    try {
      city = decodeURIComponent(rawCity).trim().slice(0, 64);
    } catch {
      city = rawCity.trim().slice(0, 64);
    }
  }
  const region = typeof rawRegion === "string" && rawRegion.trim() ? rawRegion.trim().slice(0, 32) : null;
  const country = typeof rawCountry === "string" && rawCountry.trim() ? rawCountry.trim().slice(0, 16) : null;
  return { city, region, country };
}

export async function handlePostProgress(body, req) {
  const childId = String(body?.childId || "default_child").slice(0, 64);
  const displayName =
    typeof body?.displayName === "string" && body.displayName.trim()
      ? body.displayName.trim().slice(0, 32)
      : null;
  const platform =
    typeof body?.platform === "string" && body.platform.trim()
      ? body.platform.trim().toLowerCase().slice(0, 24)
      : null;
  const geo = extractGeo(req);

  if (body?.event === "ping") {
    const updated = await progressStore.touchChild(childId, {
      displayName,
      platform,
      ...geo,
    });
    return {
      status: 200,
      body: { ok: true, progress: updated },
    };
  }

  const updated = await progressStore.recordAttempt(childId, {
    category: body?.category,
    correct: Boolean(body?.correct),
    streak: Number(body?.streak || 0),
    sticker: body?.sticker ?? null,
    displayName,
    platform,
    ...geo,
  });
  return {
    status: 200,
    body: { ok: true, progress: updated },
  };
}
