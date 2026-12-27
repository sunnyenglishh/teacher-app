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

export async function handlePostProgress(body) {
  const childId = String(body?.childId || "default_child").slice(0, 64);
  const updated = await progressStore.recordAttempt(childId, {
    category: body?.category,
    correct: Boolean(body?.correct),
    streak: Number(body?.streak || 0),
    sticker: body?.sticker ?? null,
  });
  return {
    status: 200,
    body: { ok: true, progress: updated },
  };
}
