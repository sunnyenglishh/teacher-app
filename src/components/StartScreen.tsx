"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Mic, Play, Star, User, FlaskConical, Wrench } from "lucide-react";
import { sharedAssetManager } from "@/character/core/assetManager";
import { getCharacterProfile } from "@/character/config/profiles";
import { audioEngine } from "@/lib/audioEngine";
import { pingChildSessionToBackend, saveChildName } from "@/lib/backendClient";
import type { CharacterId, DifficultyLevel, SubjectCategory } from "@/store/gameStore";

type AppLanguage = "hi" | "en";

const TEACHER_ORDER: readonly CharacterId[] = [
  "scientist",
  "aryabhata",
  "danda_sir",
  "meethi_madam",
  "gappu_robot",
  "guddi",
  "sheru",
];

const TEACHER_INFO: Record<
  CharacterId,
  { nameHi: string; nameEn: string; modelUrl: string; introHi: string; introEn: string; pickHi: string; pickEn: string }
> = {
  scientist: {
    nameHi: "वैज्ञानिक अंकल",
    nameEn: "Scientist Uncle",
    modelUrl: "/models/scientist.glb",
    introHi: "intro",
    introEn: "en_scientist_intro",
    pickHi: "pick_scientist_hi",
    pickEn: "pick_scientist_en",
  },
  aryabhata: {
    nameHi: "आर्यभट्ट जी",
    nameEn: "Aryabhata Ji",
    modelUrl: "/models/aryabhata.glb",
    introHi: "intro_aryabhata",
    introEn: "en_aryabhata_intro",
    pickHi: "pick_aryabhata_hi",
    pickEn: "pick_aryabhata_en",
  },
  danda_sir: {
    nameHi: "जादू सर",
    nameEn: "Jadu Sir",
    modelUrl: "/models/danda_sir.glb",
    introHi: "intro_danda",
    introEn: "en_danda_sir_intro",
    pickHi: "pick_danda_sir_hi",
    pickEn: "pick_danda_sir_en",
  },
  meethi_madam: {
    nameHi: "मीठी मैडम",
    nameEn: "Sweet Madam",
    modelUrl: "/models/meethi_madam.glb",
    introHi: "meethi_intro",
    introEn: "en_meethi_madam_intro",
    pickHi: "pick_meethi_madam_hi",
    pickEn: "pick_meethi_madam_en",
  },
  gappu_robot: {
    nameHi: "गप्पू रोबोट",
    nameEn: "Gappu Robot",
    modelUrl: "/models/gappu_robot.glb?v=4",
    introHi: "intro",
    introEn: "en_scientist_intro",
    pickHi: "pick_gappu_robot_hi",
    pickEn: "pick_gappu_robot_en",
  },
  guddi: {
    nameHi: "गुड्डी हाथी",
    nameEn: "Guddi",
    modelUrl: "/models/guddi_elephant.glb?v=4",
    introHi: "guddi_welcome_1",
    introEn: "en_guddi_welcome",
    pickHi: "pick_guddi_hi",
    pickEn: "pick_guddi_en",
  },
  sheru: {
    nameHi: "शेरू सर",
    nameEn: "Sheru Sir",
    modelUrl: "/models/sheru_lion.glb?v=1",
    introHi: "sheru_welcome_1",
    introEn: "en_sheru_welcome",
    pickHi: "pick_sheru_hi",
    pickEn: "pick_sheru_en",
  },
};

const LEVEL_INFO: { id: DifficultyLevel; hi: string; en: string; ageHi: string; ageEn: string; accent?: string }[] = [
  { id: "easy", hi: "आसान", en: "Easy", ageHi: "3–5 साल", ageEn: "3–5 yrs" },
  { id: "medium", hi: "मध्यम", en: "Medium", ageHi: "6–8 साल", ageEn: "6–8 yrs" },
  { id: "hard", hi: "कठिन", en: "Hard", ageHi: "8–10 साल", ageEn: "8–10 yrs", accent: "text-rose-400" },
];

const SUBJECT_TILES: { id: SubjectCategory; labelHi: string; labelEn: string }[] = [
  { id: "all", labelHi: "सब कुछ", labelEn: "All" },
  { id: "math", labelHi: "गणित", labelEn: "Math" },
  { id: "english", labelHi: "अंग्रेज़ी", labelEn: "English" },
  { id: "hindi", labelHi: "हिंदी", labelEn: "Hindi" },
  { id: "science", labelHi: "विज्ञान", labelEn: "Science" },
  { id: "colors", labelHi: "रंग", labelEn: "Colors" },
];

export function TeacherAvatar({ id }: { id: CharacterId }) {
  if (id === "scientist") {
    return (
      <svg viewBox="0 0 80 80" className="h-12 w-12 sm:h-14 sm:w-14 shrink-0" aria-hidden="true">
        <path d="M18 76 C18 58 28 52 40 52 C52 52 62 58 62 76 Z" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
        <path d="M36 54 L40 68 L44 54 Z" fill="#38bdf8" />
        <path d="M18 34 L12 22 L24 24 L26 10 L36 18 L44 8 L50 18 L62 12 L58 24 L68 24 L62 34 Z" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1.5" />
        <circle cx="40" cy="36" r="18" fill="#fdba74" />
        <circle cx="33" cy="35" r="5.5" fill="#e0f2fe" stroke="#1e293b" strokeWidth="2.4" />
        <circle cx="47" cy="35" r="5.5" fill="#e0f2fe" stroke="#1e293b" strokeWidth="2.4" />
        <circle cx="33" cy="35" r="2.2" fill="#0f172a" />
        <circle cx="47" cy="35" r="2.2" fill="#0f172a" />
        <path d="M31 44 Q40 40 49 44 Q40 48 31 44 Z" fill="#f8fafc" />
        <path d="M35 47 Q40 51 45 47" fill="none" stroke="#9a3412" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === "aryabhata") {
    return (
      <svg viewBox="0 0 80 80" className="h-12 w-12 sm:h-14 sm:w-14 shrink-0" aria-hidden="true">
        <path d="M18 76 C18 58 28 52 40 52 C52 52 62 58 62 76 Z" fill="#f97316" stroke="#c2410c" strokeWidth="2" />
        <path d="M26 54 L54 76" stroke="#fde047" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="40" cy="14" r="7" fill="#1e293b" />
        <path d="M22 34 C22 20 30 16 40 16 C50 16 58 20 58 34 Z" fill="#1e293b" />
        <circle cx="40" cy="36" r="17" fill="#d99b66" />
        <path d="M40 25 L40 31" stroke="#fef08a" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="40" cy="28" r="1.8" fill="#dc2626" />
        <circle cx="33" cy="35" r="2.2" fill="#0f172a" />
        <circle cx="47" cy="35" r="2.2" fill="#0f172a" />
        <path d="M26 42 Q40 58 54 42 Q40 48 26 42 Z" fill="#1e293b" />
        <path d="M35 44 Q40 48 45 44" fill="none" stroke="#fef3c7" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === "danda_sir") {
    return (
      <svg viewBox="0 0 80 80" className="h-12 w-12 sm:h-14 sm:w-14 shrink-0" aria-hidden="true">
        <ellipse cx="40" cy="68" rx="25" ry="18" fill="#7c2d12" stroke="#f59e0b" strokeWidth="2" />
        <circle cx="40" cy="62" r="2.2" fill="#facc15" />
        <line x1="62" y1="68" x2="74" y2="34" stroke="#b45309" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="22" cy="30" r="8" fill="#1e293b" />
        <circle cx="58" cy="30" r="8" fill="#1e293b" />
        <circle cx="40" cy="36" r="18" fill="#e5a978" />
        <line x1="27" y1="27" x2="37" y2="30" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
        <line x1="53" y1="27" x2="43" y2="30" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
        <circle cx="33" cy="36" r="5.5" fill="#fef9c3" fillOpacity="0.4" stroke="#eab308" strokeWidth="2.3" />
        <circle cx="47" cy="36" r="5.5" fill="#fef9c3" fillOpacity="0.4" stroke="#eab308" strokeWidth="2.3" />
        <circle cx="33" cy="36" r="2.2" fill="#0f172a" />
        <circle cx="47" cy="36" r="2.2" fill="#0f172a" />
        <path d="M27 45 Q40 39 53 45 Q40 50 27 45 Z" fill="#0f172a" />
      </svg>
    );
  }
  if (id === "meethi_madam") {
    return (
      <svg viewBox="0 0 80 80" className="h-12 w-12 sm:h-14 sm:w-14 shrink-0" aria-hidden="true">
        <path d="M18 76 C18 58 28 52 40 52 C52 52 62 58 62 76 Z" fill="#db2777" stroke="#facc15" strokeWidth="2" />
        <path d="M25 54 L56 76" stroke="#facc15" strokeWidth="4" strokeLinecap="round" />
        <circle cx="57" cy="24" r="8" fill="#0f172a" />
        <circle cx="54" cy="24" r="7.5" fill="none" stroke="#fefce8" strokeWidth="2.4" strokeDasharray="3 2" />
        <path d="M21 36 C21 18 30 14 40 14 C50 14 59 18 59 36 Z" fill="#0f172a" />
        <circle cx="40" cy="36" r="17" fill="#f3be96" />
        <circle cx="40" cy="27" r="2.3" fill="#dc2626" />
        <circle cx="33" cy="36" r="3" fill="#0f172a" />
        <circle cx="47" cy="36" r="3" fill="#0f172a" />
        <circle cx="34" cy="35" r="1" fill="#ffffff" />
        <circle cx="48" cy="35" r="1" fill="#ffffff" />
        <path d="M34 45 Q40 50 46 45" fill="none" stroke="#be123c" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === "guddi") {
    return (
      <svg viewBox="0 0 80 80" className="h-12 w-12 sm:h-14 sm:w-14 shrink-0" aria-hidden="true">
        <ellipse cx="20" cy="36" rx="12" ry="15" fill="#A9C4E2" />
        <ellipse cx="21" cy="36" rx="8" ry="10" fill="#F7B6C2" />
        <ellipse cx="60" cy="36" rx="12" ry="15" fill="#A9C4E2" />
        <ellipse cx="59" cy="36" rx="8" ry="10" fill="#F7B6C2" />
        <path d="M22 76 C22 57 30 52 40 52 C50 52 58 57 58 76 Z" fill="#FFA51F" stroke="#FFF1C7" strokeWidth="2.5" />
        <circle cx="40" cy="36" r="19" fill="#A9C4E2" />
        <ellipse cx="40" cy="45" rx="11" ry="6.5" fill="#D5E3F3" />
        <path d="M34 45 Q40 51 46 45 Z" fill="#7A2E45" />
        <ellipse cx="40" cy="48" rx="3.5" ry="1.8" fill="#F06C7F" />
        <path d="M38 35 Q45 41 53 33" fill="none" stroke="#8AA8CC" strokeWidth="6" strokeLinecap="round" />
        <path d="M38 35 Q45 41 53 33" fill="none" stroke="#A9C4E2" strokeWidth="4.2" strokeLinecap="round" />
        <ellipse cx="32" cy="31" rx="3.2" ry="4" fill="#2B2342" />
        <ellipse cx="48" cy="31" rx="3.2" ry="4" fill="#2B2342" />
        <circle cx="31" cy="29.5" r="1.2" fill="#FFFFFF" />
        <circle cx="47" cy="29.5" r="1.2" fill="#FFFFFF" />
        <circle cx="27" cy="40" r="3" fill="#F28FA0" opacity="0.85" />
        <circle cx="53" cy="40" r="3" fill="#F28FA0" opacity="0.85" />
        <ellipse cx="31" cy="17" rx="5.5" ry="2.6" transform="rotate(-24 31 17)" fill="#4CAF50" />
        <ellipse cx="39" cy="16.5" rx="4.5" ry="2.2" transform="rotate(24 39 16.5)" fill="#4CAF50" />
      </svg>
    );
  }
  if (id === "sheru") {
    return (
      <svg viewBox="0 0 80 80" className="h-12 w-12 sm:h-14 sm:w-14 shrink-0" aria-hidden="true">
        <path d="M18 76 C18 57 28 52 40 52 C52 52 62 57 62 76 Z" fill="#fef3c7" stroke="#d97706" strokeWidth="2.2" />
        <path d="M35 53 L40 60 L45 53 Z" fill="#38bdf8" />
        <path d="M33 56 L40 59 L47 56 L47 62 L40 59 L33 62 Z" fill="#ef4444" />
        <circle cx="40" cy="59" r="2.2" fill="#facc15" />
        <circle cx="51" cy="64" r="3" fill="#facc15" />
        <circle cx="40" cy="34" r="24" fill="#d97706" />
        <circle cx="24" cy="17" r="6" fill="#f4b860" />
        <circle cx="24" cy="17" r="3.2" fill="#fff0d4" />
        <circle cx="56" cy="17" r="6" fill="#f4b860" />
        <circle cx="56" cy="17" r="3.2" fill="#fff0d4" />
        <circle cx="40" cy="36" r="17" fill="#f4b860" />
        <rect x="25" y="21" width="13" height="7" rx="3.5" fill="#134e4a" stroke="#0f766e" strokeWidth="1.6" />
        <rect x="42" y="21" width="13" height="7" rx="3.5" fill="#134e4a" stroke="#0f766e" strokeWidth="1.6" />
        <line x1="38" y1="24.5" x2="42" y2="24.5" stroke="#0f766e" strokeWidth="1.8" />
        <circle cx="33" cy="34" r="2.8" fill="#5c3317" />
        <circle cx="47" cy="34" r="2.8" fill="#5c3317" />
        <circle cx="32.2" cy="33" r="1" fill="#ffffff" />
        <circle cx="46.2" cy="33" r="1" fill="#ffffff" />
        <ellipse cx="35.5" cy="42" rx="5.5" ry="4" fill="#fff0d4" />
        <ellipse cx="44.5" cy="42" rx="5.5" ry="4" fill="#fff0d4" />
        <polygon points="36.5,38 43.5,38 40,42" fill="#5c2d16" />
        <path d="M35 45 Q40 49 45 45" fill="none" stroke="#5c2d16" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 80 80" className="h-12 w-12 sm:h-14 sm:w-14 shrink-0" aria-hidden="true">
      <line x1="40" y1="10" x2="40" y2="18" stroke="#64748b" strokeWidth="3" strokeLinecap="round" />
      <circle cx="40" cy="8" r="4.5" fill="#ffd43b" />
      <circle cx="17" cy="37" r="6" fill="#ffd43b" />
      <circle cx="63" cy="37" r="6" fill="#ffd43b" />
      <path d="M22 76 C22 57 29 53 40 53 C51 53 58 57 58 76 Z" fill="#2196f3" />
      <path d="M40 69 C35 65 33 61 36 59 C38 57.5 40 59.5 40 59.5 C40 59.5 42 57.5 44 59 C47 61 45 65 40 69 Z" fill="#ffd43b" />
      <circle cx="40" cy="36" r="19" fill="#f8fafc" stroke="#2196f3" strokeWidth="3.5" />
      <circle cx="32.5" cy="34" r="5" fill="#0d3b66" />
      <circle cx="47.5" cy="34" r="5" fill="#0d3b66" />
      <circle cx="34" cy="32.5" r="1.8" fill="#ffffff" />
      <circle cx="49" cy="32.5" r="1.8" fill="#ffffff" />
      <circle cx="25.5" cy="40" r="3.4" fill="#f783ac" opacity="0.85" />
      <circle cx="54.5" cy="40" r="3.4" fill="#f783ac" opacity="0.85" />
      <path d="M32 43 Q40 51 48 43 Z" fill="#6b1d2b" />
    </svg>
  );
}

function SubjectGlyph({ id }: { id: SubjectCategory }) {
  if (id === "all") return <Star className="h-6 w-6 fill-amber-400 text-amber-400" aria-hidden="true" />;
  if (id === "math") return <span className="text-xl font-black tracking-tight text-sky-400">1+2</span>;
  if (id === "english") return <span className="text-xl font-black tracking-tight text-pink-400">ABC</span>;
  if (id === "hindi") return <span className="text-2xl font-black leading-none text-amber-400">अ</span>;
  if (id === "science") return <FlaskConical className="h-6 w-6 text-emerald-400" aria-hidden="true" />;
  return (
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      <span className="h-3.5 w-3.5 rounded-full bg-violet-400" />
      <span className="h-3.5 w-3.5 rounded-full bg-pink-400" />
      <span className="h-3.5 w-3.5 rounded-full bg-amber-300" />
    </span>
  );
}

export interface StartScreenProps {
  lang: AppLanguage;
  onChangeLang: (lang: AppLanguage) => void;
  characterId: CharacterId;
  onSelectTeacher: (id: CharacterId) => void;
  category: SubjectCategory;
  onSelectCategory: (cat: SubjectCategory) => void;
  difficulty: DifficultyLevel;
  onSelectDifficulty: (diff: DifficultyLevel) => void;
  childName: string;
  onChangeChildName: (name: string) => void;
  micEnabled: boolean;
  onToggleMic: (next: boolean) => void;
  hasMicConsent: boolean;
  consentOpen: boolean;
  onCloseConsent: () => void;
  onGrantConsent: () => void;
  onPlay: () => void;
  onOpenLevels?: () => void;
  onOpenSlate?: () => void;
  onOpenReport?: () => void;
  onOpenBugReport?: () => void;
  canResume?: boolean;
  onResume?: () => void;
}

export function StartScreen({
  lang,
  onChangeLang,
  characterId,
  onSelectTeacher,
  category,
  onSelectCategory,
  difficulty,
  onSelectDifficulty,
  childName,
  onChangeChildName,
  micEnabled,
  onToggleMic,
  hasMicConsent,
  consentOpen,
  onCloseConsent,
  onGrantConsent,
  onPlay,
  onOpenLevels,
  onOpenSlate,
  onOpenReport,
  onOpenBugReport,
  canResume = false,
  onResume,
}: StartScreenProps) {
  const [parentOpen, setParentOpenState] = useState(false);

  const setParentOpen = (next: boolean) => {
    setParentOpenState(next);
    try {
      window.localStorage.setItem("teacher_app_screen_v1", next ? "parents" : "start");
      if (next) {
        window.history.pushState({ screen: "parents" }, "");
      }
    } catch {}
  };

  useEffect(() => {
    try {
      if (window.localStorage.getItem("teacher_app_screen_v1") === "parents") {
        setParentOpenState(true);
      }
    } catch {}
    const onPop = () => {
      setParentOpenState(false);
      try {
        window.localStorage.setItem("teacher_app_screen_v1", "start");
      } catch {}
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const [holdProgress, setHoldProgress] = useState(0);
  const [holdHint, setHoldHint] = useState(false);
  const holdTimerRef = useRef<number | null>(null);
  const holdRafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);

  // Clean press-and-hold gate (1100ms) so toddlers can't accidentally open Parent Settings
  const cancelHold = () => {
    if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
    if (holdRafRef.current) window.cancelAnimationFrame(holdRafRef.current);
    holdTimerRef.current = null;
    holdRafRef.current = null;
    setHoldProgress(0);
  };

  const startHold = (e?: React.PointerEvent<HTMLButtonElement>) => {
    try {
      if (e && typeof e.currentTarget.setPointerCapture === "function") {
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    } catch {}
    cancelHold();
    setHoldHint(false);
    holdStartRef.current = performance.now();
    const HOLD_MS = 900;
    const tick = () => {
      const pct = Math.min(1, (performance.now() - holdStartRef.current) / HOLD_MS);
      setHoldProgress(pct);
      if (pct < 1) holdRafRef.current = window.requestAnimationFrame(tick);
    };
    holdRafRef.current = window.requestAnimationFrame(tick);
    holdTimerRef.current = window.setTimeout(() => {
      cancelHold();
      setParentOpen(true);
    }, HOLD_MS);
  };

  useEffect(() => () => cancelHold(), []);

  // Debounced auto-save for child name
  const saveTimerRef = useRef<number | null>(null);
  const handleNameChange = (val: string) => {
    onChangeChildName(val);
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => saveChildName(val), 350);
  };
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const currentLevel = LEVEL_INFO.find((l) => l.id === difficulty) ?? LEVEL_INFO[0];
  const getPickUrl = (id: CharacterId, l: AppLanguage) =>
    id === "guddi"
      ? null
      : id === "sheru"
        ? `/audio/v/sheru/${l}/pick_sheru_${l}.mp3`
        : `/audio/pick_${id}_${l}.mp3`;

  // Register active install/session on app open so admin console sees active testers & city/platform
  useEffect(() => {
    pingChildSessionToBackend();
  }, []);

  // Immediately warm legacy teacher pick_* voices without waiting for manifest.json, and preload Guddi's shard
  useEffect(() => {
    const urls = TEACHER_ORDER.map((id) => getPickUrl(id, lang)).filter(Boolean) as string[];
    audioEngine.preloadDirectUrls(urls);
    void audioEngine.loadShard("guddi", lang);
  }, [lang]);

  const handleTeacherTap = (id: CharacterId) => {
    const info = TEACHER_INFO[id];
    const pickId = lang === "en" ? info.pickEn : info.pickHi;
    // Start audio unlock + playback FIRST before React re-render or GLB parsing competes for main thread
    audioEngine.unlockAudio();
    const directUrl = getPickUrl(id, lang);
    if (directUrl) {
      void audioEngine.playDirectUrl(pickId, directUrl).catch(() => {});
    } else {
      void audioEngine
        .loadShard(id, lang)
        .then(() => audioEngine.playClip(pickId))
        .catch(() => {});
    }
    onSelectTeacher(id);
    window.setTimeout(() => {
      const url = getCharacterProfile(id).originalModelUrl;
      void sharedAssetManager.preloadAndParse(url);
      void audioEngine.loadShard(id, lang);
    }, 0);
  };

  const [inAppBrowser, setInAppBrowser] = useState(false);
  const [hideInAppBanner, setHideInAppBanner] = useState(false);

  useEffect(() => {
    try {
      const ua = navigator.userAgent || "";
      if (/Instagram|FBAN|FBAV/i.test(ua)) setInAppBrowser(true);
    } catch {}
  }, []);

  // ==================== PARENT SETTINGS SCREEN ====================
  if (parentOpen) {
    return (
      <div
        className="flex h-[100dvh] w-full flex-col items-center justify-center bg-[#0f1629] text-slate-100 select-none"
        style={{
          paddingTop: "max(12px, env(safe-area-inset-top, 0px))",
          paddingBottom: "max(14px, env(safe-area-inset-bottom, 0px))",
          paddingLeft: "max(16px, env(safe-area-inset-left, 0px))",
          paddingRight: "max(16px, env(safe-area-inset-right, 0px))",
        }}
      >
        <div className="mx-auto flex h-full w-full max-w-md flex-col lg:h-auto lg:max-h-[92dvh] lg:max-w-lg lg:rounded-3xl lg:border lg:border-white/10 lg:bg-[#131c33] lg:p-6 lg:shadow-2xl">
          {/* Header */}
          <div className="flex items-center gap-3 pb-4 pt-1">
            <button
              type="button"
              onClick={() => setParentOpen(false)}
              aria-label={lang === "hi" ? "वापस" : "Back"}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-700 bg-slate-800/80 text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-black text-amber-400">
              {lang === "hi" ? "अभिभावक के लिए" : "For Parents"}
            </h1>
          </div>

          <div className="flex-1 overflow-y-auto space-y-3.5 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {/* Child Name (auto-save) */}
            <div>
              <label htmlFor="parent-child-name" className="block text-xs font-extrabold text-slate-200 mb-2">
                {lang === "hi" ? "बच्चे का नाम" : "Child's Name"}
              </label>
              <input
                id="parent-child-name"
                type="text"
                value={childName}
                onChange={(e) => handleNameChange(e.target.value)}
                onBlur={() => saveChildName(childName)}
                maxLength={24}
                placeholder={lang === "hi" ? "जैसे Victor / आरव" : "e.g. Victor / Aarav"}
                className="w-full rounded-2xl border-2 border-amber-400/80 bg-[#172038] px-4 py-3 text-base font-bold text-white placeholder-slate-400 focus:border-amber-300 focus:outline-none"
              />
              <p className="mt-1.5 text-[11px] font-semibold text-slate-400">
                {lang === "hi" ? "अपने-आप सेव होता है" : "Saves automatically"}
              </p>
            </div>

            {/* Age / Level */}
            <div>
              <p className="text-xs font-extrabold text-slate-200 mb-2">
                {lang === "hi" ? "उम्र / स्तर" : "Age / Level"}
              </p>
              <div className="space-y-2.5" role="group" aria-label={lang === "hi" ? "उम्र या स्तर" : "Age level"}>
                {LEVEL_INFO.map((lvl) => {
                  const active = difficulty === lvl.id;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSelectDifficulty(lvl.id)}
                      className={`flex w-full items-center justify-between rounded-2xl border-2 px-4 py-3.5 text-left text-sm font-black transition cursor-pointer ${
                        active
                          ? "border-amber-400 bg-amber-400/15 text-amber-200"
                          : "border-slate-700/80 bg-[#172038] hover:border-slate-500 " + (lvl.accent ?? "text-slate-100")
                      }`}
                    >
                      <span>
                        {lang === "hi" ? `${lvl.hi} · ${lvl.ageHi}` : `${lvl.en} · ${lvl.ageEn}`}
                      </span>
                      {active && <Check className="h-4 w-4 text-amber-300 stroke-[3]" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mic Toggle (OFF by default, needs consent) */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-700/80 bg-[#172038] p-4">
              <div className="min-w-0">
                <div className="text-sm font-black text-white">
                  {lang === "hi" ? "बोलकर जवाब (माइक)" : "Voice Answer (Mic)"}
                </div>
                <div className="text-[11px] font-medium text-slate-400">
                  {hasMicConsent
                    ? lang === "hi"
                      ? "कोई आवाज़ रिकॉर्ड/सेव नहीं होती"
                      : "No audio is ever recorded or saved"
                    : lang === "hi"
                      ? "चालू करने से पहले आपकी अनुमति"
                      : "Requires your consent to turn on"}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={micEnabled}
                aria-label={lang === "hi" ? "माइक चालू या बंद करें" : "Toggle voice microphone"}
                onClick={() => onToggleMic(!micEnabled)}
                className={`relative h-8 w-14 shrink-0 rounded-full p-1 transition cursor-pointer ${
                  micEnabled ? "bg-emerald-500" : "bg-slate-600"
                }`}
              >
                <span
                  className={`block h-6 w-6 rounded-full bg-white shadow transition-transform ${
                    micEnabled ? "translate-x-6" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setParentOpen(false)}
            className="toy-btn w-full rounded-2xl [--toy-shadow:#0f766e] bg-[#10b981] py-3.5 text-base font-black text-slate-950 cursor-pointer"
          >
            {lang === "hi" ? "हो गया" : "Done"}
          </button>
        </div>

        {/* Consent Modal if Parent toggles Mic ON for the first time */}
        {consentOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-3xl border border-sky-400/40 bg-slate-900 p-5 text-center shadow-2xl">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-sky-500/20 text-sky-300">
                <Mic className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-base font-black text-white">
                {lang === "hi" ? "माता-पिता की अनुमति (वॉइस मोड)" : "Parent Consent (Voice Mode)"}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                {lang === "hi"
                  ? "बोलकर जवाब देना पूरी तरह वैकल्पिक है। कोई भी आवाज़ सेव या स्टोर नहीं की जाती और बटन टैप हमेशा काम करते हैं।"
                  : "Voice answers are optional. Zero child audio is ever stored, and tap buttons always work."}
              </p>
              <div className="mt-4 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onCloseConsent}
                  className="rounded-full border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  {lang === "hi" ? "अभी नहीं" : "Not now"}
                </button>
                <button
                  type="button"
                  onClick={onGrantConsent}
                  className="rounded-full bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 cursor-pointer"
                >
                  {lang === "hi" ? "अनुमति दें" : "Allow Mic"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==================== CHILD START SCREEN (fits 390×844 with ZERO scroll; pinned CTA on 360×640) ====================
  return (
    <div
      className="flex h-[100dvh] w-full flex-col bg-[#0f1629] text-slate-100 select-none overflow-hidden"
      style={{
        paddingTop: "max(10px, env(safe-area-inset-top, 0px))",
        paddingLeft: "max(14px, env(safe-area-inset-left, 0px))",
        paddingRight: "max(14px, env(safe-area-inset-right, 0px))",
      }}
    >
      <div className="mx-auto flex h-full min-h-0 w-full max-w-md flex-col lg:max-w-3xl lg:justify-center lg:py-4">
        {inAppBrowser && !hideInAppBanner && (
          <div className="mb-1.5 flex items-center justify-between gap-2 rounded-2xl border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-[11px] font-bold text-amber-100">
            <span>
              {lang === "hi"
                ? "बेहतर आवाज़ और इंस्टॉल के लिए ⋮ दबाकर 'Chrome में खोलें' चुनें।"
                : "For best audio & install, tap ⋮ and choose 'Open in Chrome'."}
            </span>
            <button
              type="button"
              onClick={() => setHideInAppBanner(true)}
              aria-label={lang === "hi" ? "बंद करें" : "Dismiss"}
              className="shrink-0 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-black text-amber-200 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}
        <div className="flex h-full min-h-0 flex-col lg:h-auto lg:max-h-[94dvh] lg:rounded-3xl lg:border lg:border-white/10 lg:bg-[#131c33]/90 lg:px-7 lg:py-5 lg:shadow-2xl">
        {/* Scrollable body on ultra-short 360x640 screens; zero scroll needed on desktop & 390x844 */}
        <div className="flex flex-1 min-h-0 flex-col justify-evenly overflow-y-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {/* Top Bar: Language Toggle + Press-and-Hold Parent Settings */}
          <div className="flex items-center justify-between pt-0.5 pb-1">
            <div
              role="group"
              aria-label="Language"
              className="inline-flex items-center rounded-full border border-slate-700/80 bg-[#172038] p-1"
            >
              <button
                type="button"
                aria-pressed={lang === "hi"}
                onClick={() => onChangeLang("hi")}
                className={`rounded-full px-3.5 py-1.5 text-xs font-black transition cursor-pointer ${
                  lang === "hi" ? "bg-amber-400 text-slate-950 shadow-sm" : "text-slate-200 hover:text-white"
                }`}
              >
                हिंदी
              </button>
              <button
                type="button"
                aria-pressed={lang === "en"}
                onClick={() => onChangeLang("en")}
                className={`rounded-full px-3.5 py-1.5 text-xs font-black transition cursor-pointer ${
                  lang === "en" ? "bg-amber-400 text-slate-950 shadow-sm" : "text-slate-200 hover:text-white"
                }`}
              >
                English
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {onOpenReport && (
                <button
                  type="button"
                  onClick={onOpenReport}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-sky-400/50 bg-sky-500/15 px-3 py-1 text-[11px] font-black text-sky-200 hover:bg-sky-500/25 cursor-pointer whitespace-nowrap"
                >
                  <span aria-hidden="true">📊</span>
                  <span>{lang === "hi" ? "रिपोर्ट" : "Report"}</span>
                </button>
              )}
              {onOpenBugReport && (
                <button
                  type="button"
                  onClick={onOpenBugReport}
                  aria-label={lang === "hi" ? "बग रिपोर्ट / सहायता" : "Bug Report / Support"}
                  title={lang === "hi" ? "बग रिपोर्ट / सहायता" : "Bug Report / Support"}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-700/80 bg-[#172038] text-slate-300 hover:border-amber-400/50 hover:text-amber-300 transition cursor-pointer"
                >
                  <Wrench className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                aria-label={
                  lang === "hi"
                    ? "अभिभावक सेटिंग्स (1 सेकंड दबाकर रखें)"
                    : "Parent settings (press and hold 1 second)"
                }
                onPointerDown={(e) => startHold(e)}
                onPointerUp={cancelHold}
                onPointerCancel={cancelHold}
                onContextMenu={(e) => e.preventDefault()}
                style={{ WebkitTouchCallout: "none", WebkitUserSelect: "none", touchAction: "none" }}
                onClick={() => {
                  if (!parentOpen) {
                    setHoldHint(true);
                    window.setTimeout(() => setHoldHint(false), 1800);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") setParentOpen(true);
                }}
                className="relative flex h-11 w-11 items-center justify-center rounded-full border border-slate-700 bg-[#172038] text-slate-200 hover:border-amber-400/60 cursor-pointer overflow-hidden touch-none select-none"
              >
                {holdProgress > 0 && (
                  <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
                    <circle
                      cx="22"
                      cy="22"
                      r="19"
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="3.5"
                      strokeDasharray={119.38}
                      strokeDashoffset={119.38 * (1 - holdProgress)}
                    />
                  </svg>
                )}
                <User className="h-5 w-5" aria-hidden="true" />
              </button>
              {holdHint && (
                <div className="absolute right-0 top-12 z-20 whitespace-nowrap rounded-lg border border-amber-400/40 bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-amber-200 shadow-lg">
                  {lang === "hi" ? "1 सेकंड दबाकर रखें" : "Hold 1s for Parents"}
                </div>
              )}
            </div>
          </div>

          {/* Compact Nanhe Guru Brand Strip + Heading */}
          <div className="my-0.5 flex flex-col items-center justify-center gap-0.5 text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-[#1F4D3A]/65 px-2.5 py-0.5 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/icons/icon-192.png"
                alt={lang === "hi" ? "नन्हे गुरु" : "Nanhe Guru"}
                className="h-6 w-6 rounded-lg object-cover ring-1 ring-amber-300/60"
              />
              <span
                className="text-sm sm:text-base font-extrabold tracking-tight text-amber-300 leading-none"
                style={{ fontFamily: "var(--font-baloo), system-ui, sans-serif" }}
              >
                {lang === "hi" ? "नन्हे गुरु" : "Nanhe Guru"}
              </span>
              <span className="hidden sm:inline text-[11px] font-semibold text-amber-50/85 leading-none">
                · {lang === "hi" ? "खेल-खेल में सीखो" : "Learn through play"}
              </span>
            </div>
            <h1 className="text-sm sm:text-base font-black tracking-tight text-amber-100/95">
              {lang === "hi" ? "अपना टीचर चुनें" : "Choose Your Teacher"}
            </h1>
          </div>

          {/* All 7 Teacher Cards: clean responsive grid on mobile (3-col) & desktop (7-col) */}
          <div className="space-y-2 lg:space-y-0" role="group" aria-label={lang === "hi" ? "टीचर चुनें" : "Choose teacher"}>
            <div className="grid grid-cols-3 gap-2 lg:grid-cols-7 lg:gap-2.5">
              {TEACHER_ORDER.map((id, idx) => {
                const info = TEACHER_INFO[id];
                const selected = characterId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={selected}
                    onPointerDown={() => audioEngine.unlockAudio()}
                    onClick={() => handleTeacherTap(id)}
                    style={selected ? undefined : { animationDelay: `${(idx * 0.45 + 0.4).toFixed(2)}s` }}
                    className={`flex flex-col items-center justify-center gap-0.5 lg:gap-1.5 rounded-2xl border-2 px-1.5 py-2 lg:px-2 lg:py-3 text-center transition cursor-pointer ${
                      selected
                        ? "border-amber-400 bg-amber-400/12 shadow-[0_0_20px_rgba(251,191,36,0.22)]"
                        : "ng-welcome-glow border-slate-700/75 bg-[#172038] hover:border-slate-500"
                    }`}
                  >
                    <TeacherAvatar id={id} />
                    <span className="text-[11px] lg:text-xs font-black leading-tight text-white">
                      {lang === "hi" ? info.nameHi : info.nameEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subheading: What to learn? */}
          <div className="mt-1.5 mb-1 lg:mt-4 lg:mb-2 text-center">
            <h2 className="text-xs sm:text-sm font-black text-white">
              {lang === "hi" ? "क्या सीखना है?" : "What to learn?"}
            </h2>
          </div>

          {/* 6 Subject Tiles: 3×2 on mobile, clean 6-column row on desktop (lg+) */}
          <div
            className="grid grid-cols-3 gap-2 lg:grid-cols-6 lg:gap-2.5"
            role="group"
            aria-label={lang === "hi" ? "विषय चुनें" : "Choose subject"}
          >
            {SUBJECT_TILES.map((sub) => {
              const selected = category === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onSelectCategory(sub.id)}
                  className={`flex min-h-[62px] flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-2 text-center transition cursor-pointer ${
                    selected
                      ? "border-amber-400 bg-amber-400/12 shadow-[0_0_18px_rgba(251,191,36,0.2)]"
                      : "border-slate-700/75 bg-[#172038] hover:border-slate-500"
                  }`}
                >
                  <SubjectGlyph id={sub.id} />
                  <span className="text-[11px] font-black leading-tight text-white">
                    {lang === "hi" ? sub.labelHi : sub.labelEn}
                  </span>
                </button>
              );
            })}
          </div>
          {onOpenSlate && (
            <button
              type="button"
              onClick={onOpenSlate}
              className="mt-2 flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl border-2 border-emerald-400/55 bg-emerald-500/12 px-4 py-2 text-left transition hover:bg-emerald-500/20 cursor-pointer"
              style={{
                backgroundColor: "rgba(16, 185, 129, 0.14)",
                borderColor: "rgba(52, 211, 153, 0.55)",
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-2xl leading-none" aria-hidden="true">✍️</span>
                <div className="min-w-0">
                  <div className="text-sm font-black text-emerald-100 leading-tight">
                    {lang === "hi" ? "सुलेख (लिखना सीखें)" : "Writing (Trace & Learn)"}
                  </div>
                  <div className="text-[11px] font-bold text-emerald-300/90 leading-tight mt-0.5 truncate">
                    {lang === "hi" ? "0–9 · A–Z · अ–ज्ञ (63 अक्षर)" : "0–9 · A–Z · अ–ज्ञ (63 glyphs)"}
                  </div>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-emerald-400 px-3 py-1 text-[11px] font-black text-slate-950">
                {lang === "hi" ? "खोलो →" : "Open →"}
              </span>
            </button>
          )}
          <Link
            href="/dhamaal"
            className="mt-1.5 flex min-h-[50px] w-full items-center justify-between gap-3 rounded-2xl border-2 border-amber-400/55 bg-amber-500/12 px-4 py-1.5 text-left transition hover:bg-amber-500/20"
            style={{
              backgroundColor: "rgba(245, 158, 11, 0.14)",
              borderColor: "rgba(251, 191, 36, 0.55)",
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-xl leading-none" aria-hidden="true">🎤</span>
              <div className="min-w-0">
                <div className="text-sm font-black text-amber-100 leading-tight truncate">
                  {lang === "hi" ? "1 2 3 धमाल — बोलकर गिनती (1→10→1)" : "1 2 3 Dhamaal — Voice Counting (1→10→1)"}
                </div>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-amber-400 px-3 py-1 text-[11px] font-black text-slate-950">
              {lang === "hi" ? "खोलो →" : "Open →"}
            </span>
          </Link>
        </div>

        {/* Pinned Bottom Area: Current level text + Large Play ("खेलो") CTA */}
        <div
          className="shrink-0 bg-[#0f1629] lg:bg-transparent pt-2 lg:pt-4 text-center"
          style={{ paddingBottom: "max(14px, env(safe-area-inset-bottom, 0px))" }}
        >
          <p className="mb-1.5 text-[11px] font-bold text-slate-400">
            {lang === "hi"
              ? `${currentLevel.hi} · ${currentLevel.ageHi}`
              : `${currentLevel.en} · ${currentLevel.ageEn}`}
          </p>
          {canResume && onResume ? (
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={onResume}
                className="toy-btn inline-flex min-h-[50px] w-full lg:max-w-sm items-center justify-center gap-2 rounded-2xl [--toy-shadow:#0f766e] bg-[#10b981] py-3 text-base sm:text-lg font-black text-slate-950 shadow-xl cursor-pointer active:translate-y-0.5"
              >
                <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                <span>{lang === "hi" ? "आगे खेलें" : "Continue"}</span>
              </button>
              <div className="flex items-center gap-4">
                {onOpenLevels && (
                  <button
                    type="button"
                    onClick={onOpenLevels}
                    className="min-h-[36px] text-xs font-extrabold text-amber-300 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
                  >
                    {lang === "hi" ? "लेवल मैप" : "Levels"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onPlay}
                  className="min-h-[36px] text-xs font-extrabold text-slate-300 hover:text-white underline underline-offset-2 cursor-pointer"
                >
                  {lang === "hi" ? "फ्री प्ले" : "Free Play"}
                </button>
              </div>
            </div>
          ) : onOpenLevels ? (
            <div className="mx-auto grid w-full lg:max-w-md grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onOpenLevels}
                className="toy-btn inline-flex min-h-[52px] w-full items-center justify-center gap-1.5 rounded-2xl [--toy-shadow:#0f766e] bg-[#10b981] py-3 text-base font-black text-slate-950 shadow-xl cursor-pointer active:translate-y-0.5"
              >
                <Star className="h-5 w-5 fill-current" aria-hidden="true" />
                <span>{lang === "hi" ? "लेवल" : "Levels"}</span>
              </button>
              <button
                type="button"
                onClick={onPlay}
                className="toy-btn inline-flex min-h-[52px] w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-amber-400/60 bg-[#172038] [--toy-shadow:#0b1120] py-3 text-base font-black text-amber-200 shadow-lg cursor-pointer active:translate-y-0.5"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>{lang === "hi" ? "फ्री प्ले" : "Free Play"}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onPlay}
              className="toy-btn inline-flex min-h-[52px] w-full lg:max-w-sm items-center justify-center gap-2 rounded-2xl [--toy-shadow:#0f766e] bg-[#10b981] py-3.5 text-lg font-black text-slate-950 shadow-xl cursor-pointer active:translate-y-0.5"
            >
              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
              <span>{lang === "hi" ? "खेलो" : "Play"}</span>
            </button>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
