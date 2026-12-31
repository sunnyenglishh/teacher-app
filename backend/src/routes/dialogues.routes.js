import { dialoguePackStore } from "../storage/dialoguePackStore.js";

export function handleGetDialoguePack(url) {
  const teacher = String(url.searchParams.get("teacher") || "").trim().toLowerCase();
  const lang = String(url.searchParams.get("lang") || "hi").trim().toLowerCase();
  const requestedVersion = String(url.searchParams.get("version") || "").trim();

  if (!teacher || (lang !== "hi" && lang !== "en")) {
    return {
      status: 200,
      body: {
        ok: true,
        teacher: teacher || null,
        lang,
        activeVersion: null,
        pack: null,
      },
    };
  }

  const pack = dialoguePackStore.getActivePack(teacher, lang, requestedVersion);
  return {
    status: 200,
    body: {
      ok: true,
      teacher,
      lang,
      activeVersion: pack ? pack.version : null,
      pack: pack || null,
    },
  };
}
