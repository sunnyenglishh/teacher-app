import { ENV } from "../config/env.js";

/**
 * Stateless Speech-to-Text proxy for Kids' Voice Answer Mode (Sarvam Saaras v4).
 * Privacy invariants (India DPDP Act):
 *  - ZERO child audio bytes are ever written to disk, database, or logs.
 *  - API key stays strictly server-side in ENV / process.env.SARVAM_API_KEY.
 *  - Returns { ok: false, configured: false } cleanly when SARVAM_API_KEY is unset so
 *    the frontend can transparently fall back to on-browser Web Speech API or tap buttons.
 */
export async function handleSttRoute(req) {
  const apiKey = process.env.SARVAM_API_KEY || "";
  if (!apiKey) {
    return {
      status: 503,
      body: {
        ok: false,
        configured: false,
        error: "SARVAM_API_KEY not configured on backend; use tap buttons or browser fallback.",
      },
    };
  }

  const contentType = String(req.headers["content-type"] || "application/octet-stream");
  const langHeader = String(req.headers["x-lang"] || "hi-IN");
  const languageCode = langHeader === "en" || langHeader === "en-IN" ? "en-IN" : "hi-IN";

  // Read bounded audio buffer in memory only (max 1.5 MB ~ 45s compressed / 8s PCM)
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > 1_500_000) {
      return { status: 413, body: { ok: false, error: "Audio clip too large (max 1.5 MB)" } };
    }
    chunks.push(chunk);
  }
  const audioBuffer = Buffer.concat(chunks);
  if (audioBuffer.length < 256) {
    return { status: 400, body: { ok: false, error: "Empty audio clip" } };
  }

  try {
    const form = new FormData();
    const ext = contentType.includes("wav") ? "wav" : contentType.includes("ogg") ? "ogg" : "webm";
    form.append("file", new Blob([audioBuffer], { type: contentType }), `answer.${ext}`);
    form.append("model", "saaras:v4");
    form.append("language_code", languageCode);

    const resp = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
      },
      body: form,
      signal: AbortSignal.timeout(4500),
    });

    if (!resp.ok) {
      return {
        status: 502,
        body: { ok: false, configured: true, error: `STT upstream HTTP ${resp.status}` },
      };
    }
    const data = await resp.json();
    const transcript = String(data?.transcript || "").trim();
    return {
      status: 200,
      body: { ok: true, configured: true, provider: "sarvam-saaras-v4", transcript },
    };
  } catch (err) {
    return {
      status: 504,
      body: { ok: false, configured: true, error: err?.name === "TimeoutError" ? "STT timeout" : "STT request failed" },
    };
  }
}

export function getSttStatus() {
  return {
    configured: Boolean(process.env.SARVAM_API_KEY),
    provider: process.env.SARVAM_API_KEY ? "sarvam-saaras-v4" : "browser-fallback",
    storesAudio: false,
    corsOrigin: ENV.CORS_ORIGIN,
  };
}
