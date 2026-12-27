import registry from "../../data/voice_packs/registry.json";
import type { CharacterId } from "@/store/gameStore";

export type VoiceLang = "hi" | "en";

export interface ResolvedClip {
  clipId: string;
  teacherId: CharacterId;
  lang: VoiceLang;
  packVersion: string;
  url: string;
  engine?: string;
  voice?: string;
  duration?: number;
  sha256?: string;
}

export interface VoicePackEntry {
  file: string;
  text: string;
  duration: number;
  engine?: string;
  voice?: string;
  sha256?: string;
  rhubarb?: string;
}

const missingLogged = new Set<string>();

/**
 * Strict Voice Pack resolver.
 * Rule: NEVER borrows another teacher's clip or voice.
 * - For versioned packs (`v1-*`, `v2-*`), looks up strictly in `audio/{teacherId}/{lang}/{packVersion}/{clipId}.mp3?v=<sha8>`.
 * - While a teacher is on `v0-legacy-mixed`, resolves strictly from its own key in `manifest` without cross-gender/cross-teacher borrowing.
 * - Returns `null` when missing so caller shows subtitle silently & logs once.
 */
export function resolveVoiceClip(
  teacherId: CharacterId,
  lang: VoiceLang,
  clipId: string,
  manifest: Record<string, VoicePackEntry>
): ResolvedClip | null {
  const pack = registry.packs?.[teacherId]?.[lang];
  const packVersion = pack?.activeVersion ?? "v0-legacy-mixed";

  if (packVersion !== "v0-legacy-mixed") {
    const namespacedKey = `${teacherId}/${lang}/${packVersion}/${clipId}`;
    const entry = manifest[namespacedKey];
    if (!entry) {
      logMissingOnce(teacherId, lang, packVersion, clipId);
      return null;
    }
    const ver = entry.sha256 ? `?v=${entry.sha256.slice(0, 8)}` : "";
    return {
      clipId,
      teacherId,
      lang,
      packVersion,
      url: `/${entry.file.replace(/^\/+/, "")}${ver}`,
      engine: entry.engine,
      voice: entry.voice,
      duration: entry.duration,
      sha256: entry.sha256,
    };
  }

  // Legacy flat manifest lookup — still refuses to borrow cross-teacher clips
  const legacyEntry = manifest[clipId];
  if (!legacyEntry) {
    logMissingOnce(teacherId, lang, packVersion, clipId);
    return null;
  }
  const ver = legacyEntry.sha256 ? `?v=${legacyEntry.sha256.slice(0, 8)}` : "";
  return {
    clipId,
    teacherId,
    lang,
    packVersion,
    url: `/${legacyEntry.file.replace(/^\/+/, "")}${ver}`,
    engine: legacyEntry.engine,
    voice: legacyEntry.voice,
    duration: legacyEntry.duration,
    sha256: legacyEntry.sha256,
  };
}

function logMissingOnce(teacherId: string, lang: string, version: string, clipId: string): void {
  const key = `${teacherId}:${lang}:${version}:${clipId}`;
  if (missingLogged.has(key)) return;
  missingLogged.add(key);
  console.warn(`[VoicePackResolver] Missing clip (${version}): ${teacherId}/${lang}/${clipId} — showing subtitle silently (no borrow).`);
}
