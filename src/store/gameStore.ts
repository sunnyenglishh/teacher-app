import { create } from "zustand";
import confetti from "canvas-confetti";
import allQuestions from "../../data/questions.json";
import hardQuestionsData from "../../data/hard_questions.json";
import optionAudioMap from "../../data/option_audio_map.json";
import optionAudioMapEn from "../../data/option_audio_map_en.json";
import optionAudioMapEnMale from "../../data/option_audio_map_en_male.json";
import optionAudioMapHiFemale from "../../data/option_audio_map_hi_female.json";
import dandaSirData from "../../data/teachers/danda_sir.json";
import meethiMadamData from "../../data/teachers/meethi_madam.json";
import gappuRobotData from "../../data/teachers/gappu_robot.json";
import touchReactionsData from "../../data/touch_reactions.json";
import { audioEngine } from "@/lib/audioEngine";
import { getSavedChildName, syncChildProgressToBackend } from "@/lib/backendClient";
import { computeLevelStars, saveWorldLevelCompletion, type LevelDef } from "@/lib/levelProgress";
import { type Deck, draw, emptyDeck } from "@/lib/questionDeck";
import {
  getLocalDayNumber,
  loadChildProfile,
  recordAnswer as recordAdaptiveAnswer,
  saveChildProfile,
  startNewSession as startAdaptiveSession,
} from "@/lib/adaptiveScheduler";
import {
  getDueReviewIds,
  recordMasteredQuestion,
  recordMissedQuestion,
  tickReviewRound,
} from "@/lib/spacedReview";
import { behaviorController } from "@/lib/behaviorController";

export type TouchZone = "nose" | "head" | "body";
interface TouchReactionSpec {
  hi: string;
  en: string;
  mood: FaceMood;
  clip: ScientistClip;
  fx: "steam" | "confetti" | "dizzy" | "hearts" | "hop" | "none";
  emoji: string;
}
const TOUCH_REACTIONS = touchReactionsData as Record<
  CharacterId,
  Record<TouchZone, TouchReactionSpec>
>;
let lastTouchReactionAt = 0;

const OPT_AUDIO_MAP = optionAudioMap as Record<string, string>;
const OPT_AUDIO_MAP_EN = optionAudioMapEn as Record<string, string>;
const OPT_AUDIO_MAP_EN_MALE = optionAudioMapEnMale as Record<string, string>;
const OPT_AUDIO_MAP_HI_FEMALE = optionAudioMapHiFemale as Record<string, string>;

function resolveOptionClip(
  charId: CharacterId,
  q: MathQuestion,
  idx: number,
  lang: "hi" | "en"
): string | undefined {
  // Use clean Batch 1 spelled-out Maya 2 count clips (0..100) for pure numeric options
  // instead of legacy corrupted digit clips (e.g. en_opt_m_e4da3b7fbb / en_opt_m_1679091c5a).
  const rawLabel = (lang === "en" ? (q.optionsEn?.[idx] ?? q.options[idx]) : q.options[idx]).trim();
  if (/^\d{1,3}$/.test(rawLabel)) {
    const n = Number(rawLabel);
    if (n >= 0 && n <= 100) {
      const countClip = resolveCountClip(charId, n, lang);
      if (countClip && audioEngine.getEntry(countClip)) return countClip;
    }
  }
  const isFemale = charId === "meethi_madam" || charId === "guddi";
  if (lang === "en") {
    const enLabel = q.optionsEn?.[idx] ?? q.options[idx];
    return isFemale
      ? OPT_AUDIO_MAP_EN[enLabel]
      : OPT_AUDIO_MAP_EN_MALE[enLabel] ?? OPT_AUDIO_MAP_EN[enLabel];
  }
  const hiLabel = q.options[idx];
  // Strict zero-fallback for Meethi Madam: never play a male option clip!
  return isFemale
    ? OPT_AUDIO_MAP_HI_FEMALE[hiLabel]
    : OPT_AUDIO_MAP[hiLabel];
}

export type SubjectCategory = "all" | "math" | "english" | "hindi" | "science" | "colors";
export type DifficultyLevel = "easy" | "medium" | "hard";

export interface MathQuestion {
  id: number;
  category: Exclude<SubjectCategory, "all">;
  difficulty?: DifficultyLevel;
  prompt: string;
  promptEn?: string;
  colorSwatch?: string;
  a?: number;
  b?: number;
  options: string[];
  optionsEn?: string[];
  answer: string;
}

export type CharacterId = "scientist" | "aryabhata" | "danda_sir" | "meethi_madam" | "gappu_robot" | "guddi" | "sheru";

export type ScientistClip =
  | "idle"
  | "talking"
  | "happy_jump"
  | "angry"
  | "counting"
  | "facepalm"
  | "celebrate"
  | "sneeze";

export type FaceMood = "neutral" | "happy" | "angry" | "surprised" | "thinking";
export type RareEvent = "none" | "flask_boom" | "chair_tip";
export type SceneEnvFx =
  | "default"
  | "night"
  | "snow"
  | "rain"
  | "fire"
  | "rainbow"
  | "sun"
  | "dizzy";

export type CharReactionFx = "none" | "dizzy" | "fall" | "steam" | "hop";

export type SceneProp3D =
  | "cow"
  | "hand"
  | "lion"
  | "elephant"
  | "fish"
  | "dog"
  | "cat"
  | "apple"
  | "mango"
  | "tomato"
  | "pomegranate"
  | "ball"
  | "grapes"
  | "house"
  | "lotus"
  | "pot"
  | "umbrella"
  | "ship"
  | "kite"
  | "sun"
  | "eye"
  | "notes"
  | null;

export interface TopicProp {
  emoji: string;
  label: string;
}

function hasWord(text: string, words: string[]): boolean {
  const pattern = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  return new RegExp(`(?:^|[\\s,?!।"'()\\-])${pattern}(?:$|[\\s,?!।"'()\\-])`, "i").test(text);
}

function detectSceneContext(text: string): {
  envFx: SceneEnvFx;
  charFx: CharReactionFx;
  prop3D: SceneProp3D;
  topicProp: TopicProp | null;
} {
  if (text.includes("धड़ाम") || text.includes("गिर गया") || text.includes("डोल गया")) {
    return { envFx: "dizzy", charFx: "fall", prop3D: null, topicProp: { emoji: "💥", label: "धड़ाम से गिर गए!" } };
  }
  if (text.includes("सिर चकरा") || text.includes("चक्कर") || text.includes("होश उड़")) {
    return { envFx: "dizzy", charFx: "dizzy", prop3D: null, topicProp: { emoji: "💫", label: "सिर चकरा गया!" } };
  }
  if (text.includes("धुआँ") || text.includes("भाप")) {
    return { envFx: "fire", charFx: "steam", prop3D: null, topicProp: { emoji: "💨", label: "कानों से भाप!" } };
  }
  if (text.includes("नोट्स हवा")) {
    return { envFx: "default", charFx: "hop", prop3D: "notes", topicProp: { emoji: "📄", label: "नोट्स उड़ गए!" } };
  }
  if (text.includes("बाल और खड़े") || text.includes("घंटी") || text.includes("उल्टे") || text.includes("जादू") || text.includes("बूम")) {
    return { envFx: "default", charFx: "hop", prop3D: null, topicProp: null };
  }
  if (hasWord(text, ["रात", "चाँद", "Night", "Moon"])) {
    return { envFx: "night", charFx: "none", prop3D: null, topicProp: { emoji: "🌙", label: "चाँद और तारे" } };
  }
  if (hasWord(text, ["बर्फ़", "ठंडी", "Ice", "Snow"])) {
    return { envFx: "snow", charFx: "none", prop3D: null, topicProp: { emoji: "❄️", label: "ठंडी बर्फ़" } };
  }
  if (hasWord(text, ["छाता", "Umbrella"])) {
    return { envFx: "rain", charFx: "none", prop3D: "umbrella", topicProp: { emoji: "☂️", label: "बारिश और छाता" } };
  }
  if (hasWord(text, ["बारिश", "बादल", "Rain", "Clouds"])) {
    return { envFx: "rain", charFx: "none", prop3D: null, topicProp: { emoji: "🌧️", label: "रिमझिम बारिश" } };
  }
  if (hasWord(text, ["आग", "गरम", "गर्म", "Fire"])) {
    return { envFx: "fire", charFx: "none", prop3D: null, topicProp: { emoji: "🔥", label: "गरम आग" } };
  }
  if (hasWord(text, ["इंद्रधनुष", "रेनबो", "Rainbow"])) {
    return { envFx: "rainbow", charFx: "none", prop3D: null, topicProp: { emoji: "🌈", label: "7 रंगों का इंद्रधनुष" } };
  }
  if (hasWord(text, ["पतंग", "Kite"])) {
    return { envFx: "sun", charFx: "none", prop3D: "kite", topicProp: { emoji: "🎈", label: "उड़ती पतंग" } };
  }
  if (hasWord(text, ["सूर्य", "सूरज", "रोशनी", "आसमान", "Sun"])) {
    return { envFx: "sun", charFx: "none", prop3D: "sun", topicProp: { emoji: "☀️", label: "चमकता सूरज" } };
  }
  if (hasWord(text, ["गाय", "भैंस", "दूध", "Cow"])) {
    return { envFx: "default", charFx: "none", prop3D: "cow", topicProp: { emoji: "🐄", label: "प्यारी गाय (मू-मू!)" } };
  }
  if (hasWord(text, ["शेर", "Lion"])) {
    return { envFx: "default", charFx: "none", prop3D: "lion", topicProp: { emoji: "🦁", label: "जंगल का राजा शेर" } };
  }
  if (hasWord(text, ["हाथी", "सूँड", "Elephant"])) {
    return { envFx: "default", charFx: "none", prop3D: "elephant", topicProp: { emoji: "🐘", label: "बड़ा हाथी" } };
  }
  if (hasWord(text, ["मछली", "तैरती", "Fish"])) {
    return { envFx: "default", charFx: "none", prop3D: "fish", topicProp: { emoji: "🐟", label: "जल की रानी मछली" } };
  }
  if (hasWord(text, ["डॉग", "भौंकता", "Dog"])) {
    return { envFx: "default", charFx: "none", prop3D: "dog", topicProp: { emoji: "🐶", label: "प्यारा डॉग" } };
  }
  if (hasWord(text, ["बिल्ली", "म्याऊँ", "Cat"])) {
    return { envFx: "default", charFx: "none", prop3D: "cat", topicProp: { emoji: "🐱", label: "प्यारी बिल्ली" } };
  }
  if (text.includes("आम") || text.includes("फलों का राजा") || text.includes("गर्मियों का मीठा फल") || text.includes("Mango")) {
    return { envFx: "default", charFx: "none", prop3D: "mango", topicProp: { emoji: "🍋", label: "मीठा आम" } };
  }
  if (text.includes("एप्पल") || text.includes("Apple") || text.includes("सेब") || text.includes("लाल और मीठा")) {
    return { envFx: "default", charFx: "none", prop3D: "apple", topicProp: { emoji: "🍎", label: "लाल एप्पल" } };
  }
  if (text.includes("टमाटर") || text.includes("लाल गोल सब्ज़ी")) {
    return { envFx: "default", charFx: "none", prop3D: "tomato", topicProp: { emoji: "🍅", label: "लाल टमाटर" } };
  }
  if (text.includes("अनार") || text.includes("लाल दानों")) {
    return { envFx: "default", charFx: "none", prop3D: "pomegranate", topicProp: { emoji: "🍎", label: "लाल अनार" } };
  }
  if (text.includes("अंगूर") || text.includes("खट्टा-मीठा")) {
    return { envFx: "default", charFx: "none", prop3D: "grapes", topicProp: { emoji: "🍇", label: "मीठे अंगूर" } };
  }
  if (text.includes("खेलते हैं") || text.includes("बॉल") || text.includes("Ball")) {
    return { envFx: "default", charFx: "none", prop3D: "ball", topicProp: { emoji: "⚽", label: "बॉल" } };
  }
  if (text.includes("घर") || text.includes("परिवार") || text.includes("रहते हैं") || text.includes("House")) {
    return { envFx: "default", charFx: "none", prop3D: "house", topicProp: { emoji: "🏠", label: "प्यारा घर" } };
  }
  if (text.includes("कमल") || text.includes("सुंदर फूल")) {
    return { envFx: "default", charFx: "none", prop3D: "lotus", topicProp: { emoji: "🌸", label: "सुंदर कमल" } };
  }
  if (text.includes("पौधा") || text.includes("पौधे") || text.includes("पत्तों")) {
    return { envFx: "default", charFx: "none", prop3D: "pot", topicProp: { emoji: "🌿", label: "हरा पौधा" } };
  }
  if (text.includes("जहाज़") || text.includes("समुद्र")) {
    return { envFx: "default", charFx: "none", prop3D: "ship", topicProp: { emoji: "⛵", label: "समुद्री जहाज़" } };
  }
  if (text.includes("देखते हैं") || text.includes("आँख")) {
    return { envFx: "default", charFx: "none", prop3D: "eye", topicProp: { emoji: "👀", label: "हमारी आँखें" } };
  }
  if (text.includes("उंगलियाँ") || text.includes("उंगलियों") || text.includes("हाथ")) {
    return { envFx: "default", charFx: "none", prop3D: "hand", topicProp: { emoji: "🖐️", label: "हाथ और उंगलियाँ" } };
  }
  return { envFx: "default", charFx: "none", prop3D: null, topicProp: null };
}

export interface TallyState {
  visible: boolean;
  a: number;
  b: number;
  drawnA: number;
  showPlus: boolean;
  drawnB: number;
  showResult: boolean;
  answer: number;
  activeStickIndex: number | null;
}

export type QuizPhase = "asking" | "explaining" | "guide" | "solved";

interface GameState {
  started: boolean;
  lang: "hi" | "en";
  characterId: CharacterId;
  category: SubjectCategory;
  difficulty: DifficultyLevel;
  roundQuestions: MathQuestion[];
  currentIdx: number;
  score: number;
  streak: number;
  consecutiveWrongs: number;
  wrongAttemptsOnCurrent: number;
  hadWrongOnCurrent: boolean;
  selectedOption: string | null;
  lastWrongOption: string | null;
  highlightedOptionIdx: number | null;
  revealedOptionCount: number;
  isBusy: boolean;
  isExplaining: boolean;
  phase: QuizPhase;
  isFinished: boolean;
  activeLevel: LevelDef | null;
  lastEarnedStars: 1 | 2 | 3;
  superStreakBanner: boolean;
  prankUnlocked: boolean;
  activePrank: "none" | "balloon" | "joker_hat";

  clip: ScientistClip;
  faceMood: FaceMood;
  subtitle: string;
  screenShake: boolean;
  rareEvent: RareEvent;
  sceneEnvFx: SceneEnvFx;
  charFx: CharReactionFx;
  sceneProp3D: SceneProp3D;
  topicProp: TopicProp | null;
  tally: TallyState;

  voiceMuted: boolean;
  bgmMuted: boolean;
  characterLoaded: boolean;
  touchBounceAt: number;

  setLang: (lang: "hi" | "en") => void;
  setCharacterId: (id: CharacterId) => void;
  setCategory: (cat: SubjectCategory) => void;
  setDifficulty: (diff: DifficultyLevel) => void;
  setCharacterLoaded: (loaded: boolean) => void;
  hydrateFromStorage: () => void;
  resumeSavedRound: () => Promise<void>;
  startGame: () => Promise<void>;
  startLevel: (level: LevelDef) => Promise<void>;
  exitToMenu: () => void;
  restartRound: () => Promise<void>;
  selectOption: (value: string) => Promise<void>;
  skipToNext: () => Promise<void>;
  triggerNoseTap: () => Promise<void>;
  triggerTouchReaction: (zone: TouchZone) => Promise<void>;
  triggerPrankReward: (kind: "balloon" | "joker_hat") => void;
  syncInteractiveTally: (tally: Partial<TallyState> & { visible: boolean }, subtitle?: string) => void;
  celebrateInteractiveCount: (subtitle: string) => void;
  replayQuestion: () => Promise<void>;
  toggleVoiceMute: () => void;
  toggleBgmMute: () => void;
}

const STORAGE_KEY = "teacher_app_progress_v1";

interface SavedProgress {
  characterId: CharacterId;
  category: SubjectCategory;
  difficulty?: DifficultyLevel;
  currentIdx: number;
  score: number;
  streak: number;
  questionIds: number[];
  activeLevel?: LevelDef | null;
}

function saveProgressToStorage(state: {
  characterId: CharacterId;
  category: SubjectCategory;
  difficulty?: DifficultyLevel;
  currentIdx: number;
  score: number;
  streak: number;
  roundQuestions: MathQuestion[];
  activeLevel?: LevelDef | null;
}) {
  if (typeof window === "undefined") return;
  try {
    const payload: SavedProgress = {
      characterId: state.characterId,
      category: state.category,
      difficulty: state.difficulty ?? "easy",
      currentIdx: state.currentIdx,
      score: state.score,
      streak: state.streak,
      questionIds: state.roundQuestions.map((q) => q.id),
      activeLevel: state.activeLevel ?? null,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

function loadProgressFromStorage(): SavedProgress | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedProgress;
  } catch {
    return null;
  }
}

const EMPTY_TALLY: TallyState = {
  visible: false,
  a: 0,
  b: 0,
  drawnA: 0,
  showPlus: false,
  drawnB: 0,
  showResult: false,
  answer: 0,
  activeStickIndex: null,
};

const ANGRY_IDS = Array.from({ length: 25 }, (_, i) => `angry_${i + 1}`);
const HAPPY_IDS = Array.from({ length: 10 }, (_, i) => `happy_${i + 1}`);
const ARYA_HAPPY_IDS = ["arya_happy_1", "arya_happy_2", "arya_happy_3"];
const ARYA_ANGRY_IDS = ["arya_angry_1", "arya_angry_2", "arya_angry_3"];
const DANDA_HAPPY_IDS = ["danda_correct_1", "danda_happy_2", "danda_happy_3"];
const DANDA_ANGRY_IDS = ["danda_wrong_1", "danda_wrong_2", "danda_wrong_3"];
const MEETHI_HAPPY_IDS = ["meethi_correct_1", "meethi_correct_2", "meethi_correct_3"];
const MEETHI_ANGRY_IDS = ["meethi_wrong_1", "meethi_wrong_2", "meethi_wrong_3"];
const GUDDI_HAPPY_IDS = ["guddi_correct_1", "guddi_correct_2"];
const GUDDI_ANGRY_IDS = ["guddi_wrong_1", "guddi_wrong_2"];

function resolveQuestionClip(charId: CharacterId, qId: number, lang: "hi" | "en"): string | null {
  if (charId === "meethi_madam" || charId === "guddi") {
    const id = lang === "en" ? `en_mq_${qId}` : `mq_${qId}`;
    if (audioEngine.getEntry(id)) return id;
    console.warn(`[Meethi Madam] Missing audio clip: ${id} (staying silent, no fallback)`);
    return null;
  }
  if (lang === "en") {
    if (audioEngine.getEntry(`en_q_${qId}`)) return `en_q_${qId}`;
  }
  return `q_${qId}`;
}

function resolveExpClip(charId: CharacterId, qId: number, lang: "hi" | "en"): string | null {
  if (charId === "meethi_madam" || charId === "guddi") {
    const id = lang === "en" ? `en_mexp_${qId}` : `mexp_${qId}`;
    if (audioEngine.getEntry(id)) return id;
    console.warn(`[Meethi Madam] Missing explanation clip: ${id} (staying silent, no fallback)`);
    return null;
  }
  if (lang === "en" && audioEngine.getEntry(`en_exp_${qId}`)) return `en_exp_${qId}`;
  return `exp_${qId}`;
}

function resolveFarewellClip(
  charId: CharacterId,
  score: number,
  total: number,
  lang: "hi" | "en"
): string | null {
  if (charId === "meethi_madam" || charId === "guddi") {
    const id = lang === "en" ? "en_meethi_madam_farewell" : "meethi_farewell_1";
    return audioEngine.getEntry(id) ? id : null;
  }
  if (charId === "danda_sir") return "danda_farewell_1";
  const pct = total > 0 ? score / total : 0;
  return pct >= 0.7 ? "outro_high" : "outro_mid";
}

function resolveCountClip(charId: CharacterId, n: number, lang: "hi" | "en"): string | null {
  // Never play a male voice under Meethi Madam or Guddi while counting!
  if (charId === "meethi_madam") {
    const femaleId = lang === "en" ? `en_mcount_${n}` : `mcount_${n}`;
    return audioEngine.getEntry(femaleId) ? femaleId : null;
  }
  if (charId === "guddi") {
    const femaleId = lang === "en" ? `en_mcount_${n}` : `mcount_${n}`;
    return audioEngine.getEntry(femaleId) ? femaleId : null;
  }
  const candidates =
    lang === "en"
      ? [`en_${charId}_count_${n}`, `en_count_${n}`]
      : [`${charId}_count_${n}`, `count_${n}`];
  return candidates.find((id) => Boolean(audioEngine.getEntry(id))) ?? candidates[candidates.length - 1];
}

function resolveBehaviorClip(
  charId: CharacterId,
  lang: "hi" | "en",
  keys: string[]
): { id: string; text: string } | null {
  for (const k of keys) {
    const id = `beh_${charId}_${lang}_${k}`;
    const entry = audioEngine.getEntry(id);
    if (entry) return { id, text: entry.text || "" };
  }
  return null;
}

function parseLeadingNumber(raw: string): number {
  const m = String(raw).match(/-?\d+/);
  return m ? Number(m[0]) : NaN;
}

function startBehaviorWaitingForQuestion(
  myToken: number,
  getState: () => GameState,
  setState: (partial: Partial<GameState>) => void
): void {
  const cur = getState();
  behaviorController.setTeacher(cur.characterId);
  behaviorController.resetTurn("WAITING");
  behaviorController.startHesitationLadder({
    onPose: () => {
      if (timelineToken !== myToken) return;
      const st = getState();
      if (!st.started || st.isFinished || st.isBusy || st.isExplaining || st.phase === "solved") return;
      setState({ faceMood: "thinking" });
    },
    onHint: () => {
      if (timelineToken !== myToken) return;
      const st = getState();
      if (!st.started || st.isFinished || st.isBusy || st.isExplaining || st.phase === "solved") return;
      const pick = resolveBehaviorClip(st.characterId, st.lang, ["hint_look_1", "hint_look_2"]);
      if (pick) {
        setState({ clip: "talking", faceMood: "thinking", subtitle: pick.text });
        void audioEngine.playClip(pick.id).finally(() => {
          if (timelineToken === myToken && !getState().isBusy) {
            setState({ clip: "idle", faceMood: "happy" });
          }
        });
      }
    },
    onTogether: () => {
      if (timelineToken !== myToken) return;
      const st = getState();
      if (!st.started || st.isFinished || st.isBusy || st.isExplaining || st.phase === "solved") return;
      const pick = resolveBehaviorClip(st.characterId, st.lang, ["hint_together_1", "hint_together_2"]);
      if (pick) {
        setState({ clip: "talking", faceMood: "happy", subtitle: pick.text });
        void audioEngine.playClip(pick.id).finally(() => {
          if (timelineToken === myToken && !getState().isBusy) {
            setState({ clip: "idle", faceMood: "happy" });
          }
        });
      }
    },
  });
}

function resolveIntroClip(charId: CharacterId, lang: "hi" | "en"): string {
  if (lang === "en") {
    const enWelcome = `en_${charId}_welcome`;
    if (audioEngine.getEntry(enWelcome)) return enWelcome;
    const enIntro = `en_${charId}_intro`;
    if (audioEngine.getEntry(enIntro)) return enIntro;
  }
  return charId === "sheru"
    ? audioEngine.getEntry("sheru_welcome_1")
      ? "sheru_welcome_1"
      : "intro"
    : charId === "gappu_robot"
      ? audioEngine.getEntry("pick_gappu_robot_hi")
        ? "pick_gappu_robot_hi"
        : "intro"
      : charId === "guddi"
        ? audioEngine.getEntry("guddi_welcome_1")
          ? "guddi_welcome_1"
          : "meethi_welcome_1"
        : charId === "meethi_madam"
          ? "meethi_welcome_1"
          : charId === "danda_sir"
            ? "danda_welcome_1"
            : charId === "aryabhata"
              ? "intro_aryabhata"
              : "intro";
}

function shouldPlayIntroToday(charId: CharacterId): boolean {
  if (typeof window === "undefined") return false;
  try {
    const today = new Date().toISOString().slice(0, 10);
    const key = `teacher_app_intro_day_v1_${charId}`;
    if (window.localStorage.getItem(key) === today) return false;
    window.localStorage.setItem(key, today);
    return true;
  } catch {
    return false;
  }
}

const EN_WELCOME: Record<CharacterId, string> = {
  scientist: "Hello kids! I'm Scientist Uncle! Let's play a super fun quiz in my lab!",
  aryabhata: "Namaste young scholar! I am Aryabhata! Let's explore wisdom together!",
  danda_sir: "Attention class! I'm Jadu Sir! Answer sharply and earn golden stars!",
  meethi_madam: "Hello sweethearts! I'm Sweet Madam! Let's learn and play together!",
  gappu_robot: "Beep-beep! I'm Gappu Robot! Will you be my teacher and play with me?",
  guddi: "Trunks up! I'm Guddi the Elephant! Let's play and learn together!",
  sheru: "Make way, questions! I'm Sheru Sir! Let's make those brains roar!",
};

const EN_CORRECT: Record<CharacterId, string[]> = {
  scientist: [
    "BOOM! Genius alert! Even my lab hair is cheering for you!",
    "Brilliant! You just solved it faster than my super-computer!",
    "Awesome job, champ! Golden Star unlocked!",
  ],
  aryabhata: [
    "Magnificent! Your mind shines brighter than the stars!",
    "Bravo, young scholar! Pure wisdom and accuracy!",
    "Splendid answer! You make the Gurukul proud!",
  ],
  danda_sir: [
    "Hmph! Not bad at all! Magic wand salute — bravo!",
    "Sharp mind! Even Jadu Sir has to clap for that one!",
    "Excellent! Keep that discipline up, superstar!",
  ],
  meethi_madam: [
    "Yay! What a sweet, spot-on answer! Golden Star for you!",
    "Wonderful job, sweetheart! Madam is so proud of you!",
    "Amazing! Keep shining bright like a little star!",
  ],
  gappu_robot: [
    "Beep-beep! You taught me and I learned it! Awesome!",
    "Yay! My battery is smiling brightly now!",
    "You are the very best teacher, friend!",
  ],
  guddi: [
    "Trunks up! Happy little dance — awesome answer!",
    "Yay! My ears are flapping for you, friend!",
    "Wonderful job! Golden star for my best buddy!",
  ],
  sheru: [
    "Ka-boom, brain zoom! Spot on, champ!",
    "Wow! That's lion-level thinking — paw five!",
    "Spot on! You blew my shades right off!",
  ],
};

const EN_WRONG_SATIRE: Record<CharacterId, string[]> = {
  scientist: [
    "Whoa! My lab hair just stood straight up! Let's try again!",
    "Oh my bubbling beaker! Almost blew up the lab — look closely!",
    "Oopsie! My glasses nearly spun off — give it another shot!",
  ],
  aryabhata: [
    "Aha! Even the stars winked at that one — let's think calmly!",
    "Close, young scholar! Pause and look once more with wisdom!",
    "Not quite yet — every great thinker tries again!",
  ],
  danda_sir: [
    "Aha! My magic wand is twitching — focus and try again!",
    "Whoa there! Almost spun my glasses — look carefully!",
    "Wake up, champ! Jadu Sir is watching — pick the right one!",
  ],
  meethi_madam: [
    "Aww, no worries sweetheart! Take a deep breath and try again!",
    "So close, dear! Madam is right here — pick the right button!",
    "It's okay! Even superstars learn by trying once more!",
  ],
  gappu_robot: [
    "Hmm, shall we count it together, friend?",
    "My bolt wiggled a little — let's check once more!",
    "So close! Let's find the right answer as a team!",
  ],
  guddi: [
    "Trunks up, try again! You've got this, friend!",
    "Almost! Let's wiggle our ears and check once more!",
    "No worries at all — let's try it together!",
  ],
  sheru: [
    "One more try, lion style! You've got this!",
    "Not yet! Mistakes show us the way — let's look again!",
    "This one's a tricky fellow — let's crack it together!",
  ],
};

let angryDeck: string[] = [];
let lastHappyIdx = -1;
let timelineToken = 0;
let sessionEpoch = 0;
const managedTimers = new Set<ReturnType<typeof setTimeout>>();

function clearManagedTimers(): void {
  for (const timer of managedTimers) {
    clearTimeout(timer);
  }
  managedTimers.clear();
}

function scheduleManagedTimeout(fn: () => void, ms: number): ReturnType<typeof setTimeout> {
  const timer = setTimeout(() => {
    managedTimers.delete(timer);
    fn();
  }, ms);
  managedTimers.add(timer);
  return timer;
}

function startNewTimeline(): number {
  clearManagedTimers();
  audioEngine.stopVoice();
  return ++timelineToken;
}

function nextUniqueAngryId(): string {
  if (angryDeck.length === 0) {
    angryDeck = [...ANGRY_IDS, "rare_flask", "rare_chair"];
    for (let i = angryDeck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [angryDeck[i], angryDeck[j]] = [angryDeck[j], angryDeck[i]];
    }
  }
  return angryDeck.pop()!;
}

function generateHardMathQuestions(count = 20): MathQuestion[] {
  const out: MathQuestion[] = [];
  for (let i = 0; i < count; i++) {
    const mode = i % 3;
    let prompt = "";
    let ans = 0;
    if (mode === 0) {
      const a = 12 + Math.floor(Math.random() * 35);
      const b = 8 + Math.floor(Math.random() * 29);
      ans = a + b;
      prompt = `${a} + ${b} = ?`;
    } else if (mode === 1) {
      const a = 24 + Math.floor(Math.random() * 40);
      const b = 7 + Math.floor(Math.random() * 17);
      ans = a - b;
      prompt = `${a} − ${b} = ?`;
    } else {
      const a = 3 + Math.floor(Math.random() * 9);
      const b = 3 + Math.floor(Math.random() * 9);
      ans = a * b;
      prompt = `${a} × ${b} = ?`;
    }
    const opts = new Set<number>([ans]);
    for (const d of [-3, -2, -1, 1, 2, 3, 4, -4, 5, 10]) {
      if (opts.size >= 4) break;
      if (ans + d > 0) opts.add(ans + d);
    }
    out.push({
      id: 9000 + i,
      category: "math",
      difficulty: "hard",
      prompt,
      options: Array.from(opts).sort((x, y) => x - y).map(String),
      answer: String(ans),
    });
  }
  return out;
}

function classifyBaseDifficulty(q: MathQuestion): "easy" | "medium" {
  if (q.category === "math") {
    const sum = (q.a ?? 0) + (q.b ?? 0);
    return sum <= 9 && q.id <= 70 ? "easy" : "medium";
  }
  if (q.category === "english") {
    // Easy (3-5y): A for Apple, alphabet sequence (16..30, 96..112)
    // Medium (6-8y): Opposites, animal babies, calendar, basic sentences (113..130)
    return q.id <= 112 ? "easy" : "medium";
  }
  if (q.category === "hindi") {
    // Easy (3-5y): Varnamala क से कमल, अ से अनार (31..45, 131..150)
    // Medium (6-8y): विलोम शब्द, राष्ट्रीय प्रतीक, सप्ताह (151..165)
    return q.id <= 150 ? "easy" : "medium";
  }
  if (q.category === "science") {
    // Easy (3-5y): Basic toddler science (46..60)
    // Medium (6-8y): Organs, directions, habitats, seasons, hygiene (166..200)
    return q.id <= 60 ? "easy" : "medium";
  }
  // Colors: Easy (201..210 pure color swatch) vs Medium (211..220 real-world object color reasoning)
  return q.id <= 210 ? "easy" : "medium";
}

function shuffleQuestionOptions(q: MathQuestion): MathQuestion {
  const idx = q.options.map((_, k) => k);
  for (let i = idx.length - 1; i > 0; i--) {
    let j = 0;
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      j = buf[0] % (i + 1);
    } else {
      j = Math.floor(Math.random() * (i + 1));
    }
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return {
    ...q,
    options: idx.map((k) => q.options[k]),
    optionsEn: q.optionsEn ? idx.map((k) => q.optionsEn![k]) : undefined,
  };
}

function getRoundLength(difficulty: DifficultyLevel): number {
  return difficulty === "easy" ? 5 : 7;
}

function getPoolForCategoryDifficulty(
  category: SubjectCategory,
  difficulty: DifficultyLevel
): MathQuestion[] {
  const all = allQuestions as MathQuestion[];
  const hardBank = hardQuestionsData as MathQuestion[];
  if (difficulty === "hard") {
    return category === "all"
      ? [...hardBank]
      : hardBank.filter((q) => q.category === category);
  }
  const base = category === "all" ? all : all.filter((q) => q.category === category);
  return base.filter((q) => classifyBaseDifficulty(q) === difficulty);
}

/**
 * Persists a single question ID as "used" in the shuffle bag ONLY when actually shown to the child.
 */
function markQuestionShownInDeck(
  category: SubjectCategory,
  difficulty: DifficultyLevel,
  qId: number
): void {
  if (typeof window === "undefined") return;
  try {
    const deckKey = `teacher_app_deck_v1_${category}_${difficulty}`;
    const raw = window.localStorage.getItem(deckKey);
    let deck: Deck = emptyDeck;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.queue) && Array.isArray(parsed.used)) {
        deck = parsed;
      }
    }
    const idStr = String(qId);
    const nextUsed = deck.used.includes(idStr) ? deck.used : [...deck.used, idStr];
    const nextQueue = deck.queue.filter((x) => x !== idStr);
    window.localStorage.setItem(
      deckKey,
      JSON.stringify({ queue: nextQueue, used: nextUsed, last: idStr } satisfies Deck)
    );
  } catch {
    // Ignore storage quota errors
  }
}

function pickRoundQuestions(
  category: SubjectCategory,
  difficulty: DifficultyLevel = "easy",
  targetLength?: number
): MathQuestion[] {
  const pool = getPoolForCategoryDifficulty(category, difficulty);
  if (pool.length === 0) return [];
  const desired = Math.min(targetLength ?? getRoundLength(difficulty), pool.length);

  // Dedupe pool by prompt / color swatch so a short round never contains duplicates (e.g. id 94 vs 5)
  const uniquePool: MathQuestion[] = [];
  const seenKeys = new Set<string>();
  for (const q of pool) {
    const key =
      q.category === "colors" && q.colorSwatch
        ? `color:${q.colorSwatch}`
        : q.prompt.trim().toLowerCase();
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    uniquePool.push(q);
  }

  const byId = new Map(uniquePool.map((q) => [String(q.id), q]));
  const poolIds = uniquePool.map((q) => String(q.id));
  const picked: MathQuestion[] = [];

  // Read existing shuffle-bag state without mutating "used" yet — questions are marked used ONLY when shown!
  let deck: Deck = emptyDeck;
  if (typeof window !== "undefined") {
    try {
      const deckKey = `teacher_app_deck_v1_${category}_${difficulty}`;
      const saved = window.localStorage.getItem(deckKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && Array.isArray(parsed.queue) && Array.isArray(parsed.used)) {
          deck = parsed;
        }
      }
    } catch {
      // Fallback to empty deck
    }
  }

  const pickedIds = new Set<string>();
  const finalTarget = Math.min(desired, uniquePool.length);

  // Friendly spaced review (Free Play only): gently weave in up to 1 due missed question
  if (!targetLength) {
    const dueIds = getDueReviewIds(category, difficulty, 1);
    for (const revId of dueIds) {
      const idStr = String(revId);
      const revQ = byId.get(idStr);
      if (revQ && !pickedIds.has(idStr) && picked.length < finalTarget) {
        pickedIds.add(idStr);
        picked.push(shuffleQuestionOptions(revQ));
      }
    }
  }

  for (let k = 0; k < uniquePool.length * 2 && picked.length < finalTarget; k++) {
    const res = draw(deck, poolIds);
    deck = res.deck;
    if (res.id && !pickedIds.has(res.id) && byId.has(res.id)) {
      pickedIds.add(res.id);
      picked.push(shuffleQuestionOptions(byId.get(res.id)!));
    }
  }
  return picked;
}

function pickRandomDistinct(arr: string[], lastIdx: number): [string, number] {
  let idx = Math.floor(Math.random() * arr.length);
  if (idx === lastIdx) idx = (idx + 1) % arr.length;
  return [arr[idx], idx];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function preloadQuestionAudio(
  charId: CharacterId,
  q: MathQuestion | undefined,
  lang: "hi" | "en",
  expectedEpoch?: number
) {
  if (!q) return;
  if (expectedEpoch !== undefined && expectedEpoch !== sessionEpoch) return;
  const ids = [
    resolveQuestionClip(charId, q.id, lang),
    ...q.options.map((_, i) => resolveOptionClip(charId, q, i, lang)),
  ].filter((id): id is string => Boolean(id));
  void audioEngine.prefetchClipIds(ids);
}

function preloadCountAudio(charId: CharacterId, lang: "hi" | "en", expectedEpoch?: number) {
  if (expectedEpoch !== undefined && expectedEpoch !== sessionEpoch) return;
  const ids = Array.from({ length: 10 }, (_, i) => resolveCountClip(charId, i + 1, lang))
    .filter((id): id is string => Boolean(id));
  void audioEngine.preloadClips(ids);
}

export const useGameStore = create<GameState>((set, get) => ({
  started: false,
  lang: "hi",
  characterId: "scientist",
  category: "all",
  difficulty: "easy",
  roundQuestions: allQuestions as MathQuestion[],
  currentIdx: 0,
  score: 0,
  streak: 0,
  consecutiveWrongs: 0,
  wrongAttemptsOnCurrent: 0,
  hadWrongOnCurrent: false,
  selectedOption: null,
  lastWrongOption: null,
  highlightedOptionIdx: null,
  revealedOptionCount: 4,
  isBusy: false,
  isExplaining: false,
  phase: "asking",
  isFinished: false,
  activeLevel: null,
  lastEarnedStars: 1,
  superStreakBanner: false,
  prankUnlocked: false,
  activePrank: "none",

  clip: "idle",
  faceMood: "happy",
  subtitle: "नमस्ते बच्चों! शुरू करो बटन दबाओ!",
  screenShake: false,
  rareEvent: "none",
  sceneEnvFx: "default",
  charFx: "none",
  sceneProp3D: null,
  topicProp: null,
  tally: EMPTY_TALLY,

  voiceMuted: false,
  bgmMuted: true,
  characterLoaded: false,
  touchBounceAt: 0,

  setLang: (lang) => {
    const cur = get();
    const myEpoch = ++sessionEpoch;
    audioEngine.setActiveSession(cur.characterId, lang);
    // Cancel any active Hindi/English explanation timeline so old-language audio never leaks!
    if (cur.started) {
      startNewTimeline();
    }
    set({ lang, isExplaining: false, isBusy: false, highlightedOptionIdx: null });
    if (cur.started && !cur.isFinished) {
      const q = cur.roundQuestions[cur.currentIdx];
      const nextQ = cur.roundQuestions[cur.currentIdx + 1];
      if (q) {
        set({ subtitle: lang === "en" ? (q.promptEn ?? q.prompt) : q.prompt });
      }
      // Load new language shard & warm current + next question audio non-blocking
      void audioEngine.loadShard(cur.characterId, lang).then(() => {
        if (myEpoch !== sessionEpoch) return;
        preloadQuestionAudio(cur.characterId, q, lang, myEpoch);
        preloadQuestionAudio(cur.characterId, nextQ, lang, myEpoch);
        const expId = q ? resolveExpClip(cur.characterId, q.id, lang) : null;
        if (expId) void audioEngine.prefetchClipIds([expId]);
        preloadCountAudio(cur.characterId, lang, myEpoch);
      });
    }
  },

  setCharacterId: (id) => {
    sessionEpoch++;
    audioEngine.setActiveSession(id, get().lang);
    set({ characterId: id });
    saveProgressToStorage({ ...get(), characterId: id });
  },

  setCategory: (cat) => {
    const round = pickRoundQuestions(cat, get().difficulty);
    set({
      category: cat,
      roundQuestions: round,
      currentIdx: 0,
      score: 0,
      streak: 0,
      hadWrongOnCurrent: false,
      selectedOption: null,
      lastWrongOption: null,
      highlightedOptionIdx: null,
    });
    saveProgressToStorage({
      ...get(),
      category: cat,
      roundQuestions: round,
      currentIdx: 0,
      score: 0,
      streak: 0,
    });
  },

  setDifficulty: (diff) => {
    const round = pickRoundQuestions(get().category, diff);
    set({
      difficulty: diff,
      roundQuestions: round,
      currentIdx: 0,
      hadWrongOnCurrent: false,
      selectedOption: null,
      lastWrongOption: null,
      highlightedOptionIdx: null,
    });
    saveProgressToStorage({
      ...get(),
      difficulty: diff,
      roundQuestions: round,
      currentIdx: 0,
    });
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem("teacher_app_diff_v1", diff);
      }
    } catch {
      // Ignore storage errors
    }
  },

  setCharacterLoaded: (loaded) => set({ characterLoaded: loaded }),

  hydrateFromStorage: () => {
    const saved = loadProgressFromStorage();
    if (!saved) return;
    const savedDiff: DifficultyLevel =
      saved.difficulty === "easy" || saved.difficulty === "medium" || saved.difficulty === "hard"
        ? saved.difficulty
        : "easy";
    const all = [...(allQuestions as MathQuestion[]), ...(hardQuestionsData as MathQuestion[])];
    const byId = new Map(all.map((q) => [q.id, q]));
    const safeIds = Array.isArray(saved.questionIds) ? saved.questionIds : [];
    const restoredRound = safeIds
      .map((id) => byId.get(id))
      .filter((q): q is MathQuestion => Boolean(q))
      .map(shuffleQuestionOptions);
    const round =
      restoredRound.length > 0 && saved.difficulty === savedDiff
        ? restoredRound
        : pickRoundQuestions(saved.category, savedDiff);
    const safeIdx = Math.min(Math.max(0, saved.currentIdx || 0), Math.max(0, round.length - 1));
    set({
      characterId: saved.characterId || "scientist",
      category: saved.category || "all",
      difficulty: savedDiff,
      roundQuestions: round,
      currentIdx: safeIdx,
      score: saved.score || 0,
      streak: saved.streak || 0,
      activeLevel: saved.activeLevel ?? null,
    });
  },

  resumeSavedRound: async () => {
    const myEpoch = ++sessionEpoch;
    const myToken = startNewTimeline();
    const cur = get();
    audioEngine.setActiveSession(cur.characterId, cur.lang);
    audioEngine.unlockAudio();
    const q = cur.roundQuestions[cur.currentIdx] ?? cur.roundQuestions[0];
    if (!q) {
      await get().startGame();
      return;
    }
    const curLang = cur.lang;
    const qText = curLang === "en" ? (q.promptEn ?? q.prompt) : q.prompt;
    const fx = detectSceneContext(`${q.prompt} ${qText}`);
    set({
      started: true,
      isBusy: false,
      isExplaining: false,
      phase: "asking",
      isFinished: false,
      selectedOption: null,
      lastWrongOption: null,
      highlightedOptionIdx: null,
      revealedOptionCount: q.options.length,
      sceneEnvFx: fx.envFx,
      charFx: "none",
      sceneProp3D: fx.prop3D,
      topicProp: fx.topicProp,
      clip: "talking",
      faceMood: "happy",
      subtitle: qText,
    });
    markQuestionShownInDeck(cur.category, cur.difficulty, q.id);
    await audioEngine.loadShard(cur.characterId, curLang);
    if (timelineToken !== myToken || myEpoch !== sessionEpoch) return;
    const nextQ = cur.roundQuestions[cur.currentIdx + 1];
    preloadQuestionAudio(cur.characterId, q, curLang, myEpoch);
    preloadQuestionAudio(cur.characterId, nextQ, curLang, myEpoch);
    const expId = resolveExpClip(cur.characterId, q.id, curLang);
    if (expId) void audioEngine.prefetchClipIds([expId]);
    preloadCountAudio(cur.characterId, curLang, myEpoch);
    const qId = resolveQuestionClip(cur.characterId, q.id, curLang);
    if (qId) await audioEngine.playClip(qId);
    if (timelineToken !== myToken || myEpoch !== sessionEpoch) return;
    set({ clip: "idle", faceMood: "happy", highlightedOptionIdx: null });
  },

  startGame: async () => {
    const myEpoch = ++sessionEpoch;
    const myToken = startNewTimeline();
    const prev = get();
    audioEngine.setActiveSession(prev.characterId, prev.lang);
    // Unlock AudioContext & iOS playback session synchronously inside the user gesture!
    audioEngine.unlockAudio();

    const round = pickRoundQuestions(prev.category, prev.difficulty);
    const q = round[0];
    const curLang = prev.lang;
    const charId = prev.characterId;
    const qText = q ? (curLang === "en" ? (q.promptEn ?? q.prompt) : q.prompt) : "नमस्ते बच्चों!";
    const fx = q ? detectSceneContext(`${q.prompt} ${qText}`) : { envFx: "default" as SceneEnvFx, prop3D: null as SceneProp3D, topicProp: null as TopicProp | null };

    // Show question & all 4 options IMMEDIATELY and tappable — narration runs in cancellable background!
    set({
      started: true,
      activeLevel: null,
      lastEarnedStars: 1,
      roundQuestions: round,
      currentIdx: 0,
      score: 0,
      streak: 0,
      consecutiveWrongs: 0,
      wrongAttemptsOnCurrent: 0,
      hadWrongOnCurrent: false,
      selectedOption: null,
      lastWrongOption: null,
      highlightedOptionIdx: null,
      revealedOptionCount: q ? q.options.length : 0,
      isBusy: false,
      isExplaining: false,
      phase: "asking",
      isFinished: false,
      superStreakBanner: false,
      prankUnlocked: false,
      activePrank: "none",
      tally: EMPTY_TALLY,
      rareEvent: "none",
      sceneEnvFx: fx.envFx,
      charFx: "none",
      sceneProp3D: fx.prop3D,
      topicProp: fx.topicProp,
      clip: "talking",
      faceMood: "happy",
      subtitle: qText,
    });
    saveProgressToStorage(get());
    if (q) markQuestionShownInDeck(prev.category, prev.difficulty, q.id);

    // Load only the lightweight active shard (~106-184 KB instead of 1.39 MB!)
    await audioEngine.loadShard(charId, curLang);
    if (timelineToken !== myToken || myEpoch !== sessionEpoch) return;

    preloadQuestionAudio(charId, q, curLang, myEpoch);
    const nextAfterFirst = get().roundQuestions[1];
    preloadQuestionAudio(charId, nextAfterFirst, curLang, myEpoch);

    // Preload counting clips (1..10) quietly in background using active language resolver
    preloadCountAudio(charId, curLang, myEpoch);

    // Play complete teacher intro in cancellable background (options stay immediately tappable!)
    const introId = resolveIntroClip(charId, curLang);
    const introEntry = audioEngine.getEntry(introId);
    const introText = curLang === "en" ? EN_WELCOME[charId] : (introEntry?.text ?? qText);
    const qId = q ? resolveQuestionClip(charId, q.id, curLang) : null;
    const seqSteps: Array<{
      id: string | null;
      gapAfterSec?: number;
      fallbackSec?: number;
      onStart?: () => void;
    }> = [
      {
        id: introId,
        gapAfterSec: 0.4,
        fallbackSec: 0.6,
        onStart: () => {
          if (timelineToken === myToken && myEpoch === sessionEpoch) {
            set({ clip: "talking", faceMood: "happy", highlightedOptionIdx: null, subtitle: introText });
          }
        },
      },
    ];
    if (q) {
      seqSteps.push({
        id: qId,
        gapAfterSec: 0.45,
        fallbackSec: 0.6,
        onStart: () => {
          if (timelineToken === myToken && myEpoch === sessionEpoch) {
            set({ clip: "talking", faceMood: "thinking", highlightedOptionIdx: null, subtitle: qText });
          }
        },
      });
      for (let i = 0; i < q.options.length; i++) {
        const optClip = resolveOptionClip(charId, q, i, curLang);
        const optLabel = curLang === "en" ? (q.optionsEn?.[i] ?? q.options[i]) : q.options[i];
        seqSteps.push({
          id: optClip ?? null,
          gapAfterSec: i === q.options.length - 1 ? 0 : 0.3,
          fallbackSec: 0.3,
          onStart: () => {
            if (timelineToken === myToken && myEpoch === sessionEpoch) {
              set({ clip: "talking", highlightedOptionIdx: i, subtitle: optLabel });
            }
          },
        });
      }
    }
    const ok = await audioEngine.playSequence(seqSteps, { initialLeadSec: 0.04 });
    if (!ok || timelineToken !== myToken || myEpoch !== sessionEpoch) return;
    set({ clip: "idle", faceMood: "happy", highlightedOptionIdx: null, subtitle: qText });
    startBehaviorWaitingForQuestion(myToken, get, set);
  },

  startLevel: async (level: LevelDef) => {
    const myEpoch = ++sessionEpoch;
    const myToken = startNewTimeline();
    const prev = get();
    audioEngine.setActiveSession(prev.characterId, prev.lang);
    audioEngine.unlockAudio();

    const round = pickRoundQuestions(level.category, level.difficulty, level.questionCount);
    const q = round[0];
    const curLang = prev.lang;
    const charId = prev.characterId;
    const qText = q ? (curLang === "en" ? (q.promptEn ?? q.prompt) : q.prompt) : "नमस्ते बच्चों!";
    const fx = q
      ? detectSceneContext(`${q.prompt} ${qText}`)
      : { envFx: "default" as SceneEnvFx, prop3D: null as SceneProp3D, topicProp: null as TopicProp | null };

    set({
      started: true,
      category: level.category,
      difficulty: level.difficulty,
      activeLevel: level,
      lastEarnedStars: 1,
      roundQuestions: round,
      currentIdx: 0,
      score: 0,
      streak: 0,
      consecutiveWrongs: 0,
      wrongAttemptsOnCurrent: 0,
      hadWrongOnCurrent: false,
      selectedOption: null,
      lastWrongOption: null,
      highlightedOptionIdx: null,
      revealedOptionCount: q ? q.options.length : 0,
      isBusy: false,
      isExplaining: false,
      phase: "asking",
      isFinished: false,
      superStreakBanner: false,
      prankUnlocked: false,
      activePrank: "none",
      tally: EMPTY_TALLY,
      rareEvent: "none",
      sceneEnvFx: fx.envFx,
      charFx: "none",
      sceneProp3D: fx.prop3D,
      topicProp: fx.topicProp,
      clip: "talking",
      faceMood: "happy",
      subtitle: qText,
    });
    saveProgressToStorage(get());
    if (q) markQuestionShownInDeck(level.category, level.difficulty, q.id);

    await audioEngine.loadShard(charId, curLang);
    if (timelineToken !== myToken || myEpoch !== sessionEpoch) return;

    preloadQuestionAudio(charId, q, curLang, myEpoch);
    preloadQuestionAudio(charId, get().roundQuestions[1], curLang, myEpoch);
    preloadCountAudio(charId, curLang, myEpoch);

    const introId = resolveIntroClip(charId, curLang);
    const introEntry = audioEngine.getEntry(introId);
    const introText = curLang === "en" ? EN_WELCOME[charId] : (introEntry?.text ?? qText);
    const qId = q ? resolveQuestionClip(charId, q.id, curLang) : null;
    const seqSteps: Array<{
      id: string | null;
      gapAfterSec?: number;
      fallbackSec?: number;
      onStart?: () => void;
    }> = [
      {
        id: introId,
        gapAfterSec: 0.4,
        fallbackSec: 0.6,
        onStart: () => {
          if (timelineToken === myToken && myEpoch === sessionEpoch) {
            set({ clip: "talking", faceMood: "happy", highlightedOptionIdx: null, subtitle: introText });
          }
        },
      },
    ];
    if (q) {
      seqSteps.push({
        id: qId,
        gapAfterSec: 0.45,
        fallbackSec: 0.6,
        onStart: () => {
          if (timelineToken === myToken && myEpoch === sessionEpoch) {
            set({ clip: "talking", faceMood: "thinking", highlightedOptionIdx: null, subtitle: qText });
          }
        },
      });
      for (let i = 0; i < q.options.length; i++) {
        const optClip = resolveOptionClip(charId, q, i, curLang);
        const optLabel = curLang === "en" ? (q.optionsEn?.[i] ?? q.options[i]) : q.options[i];
        seqSteps.push({
          id: optClip ?? null,
          gapAfterSec: i === q.options.length - 1 ? 0 : 0.3,
          fallbackSec: 0.3,
          onStart: () => {
            if (timelineToken === myToken && myEpoch === sessionEpoch) {
              set({ clip: "talking", highlightedOptionIdx: i, subtitle: optLabel });
            }
          },
        });
      }
    }
    const ok = await audioEngine.playSequence(seqSteps, { initialLeadSec: 0.04 });
    if (!ok || timelineToken !== myToken || myEpoch !== sessionEpoch) return;
    set({ clip: "idle", faceMood: "happy", highlightedOptionIdx: null, subtitle: qText });
    startBehaviorWaitingForQuestion(myToken, get, set);
  },

  exitToMenu: () => {
    behaviorController.onExit();
    sessionEpoch++;
    clearManagedTimers();
    ++timelineToken;
    audioEngine.clearSceneCache();
    set({
      started: false,
      activeLevel: null,
      isBusy: false,
      isExplaining: false,
      phase: "asking",
      isFinished: false,
      selectedOption: null,
      lastWrongOption: null,
      highlightedOptionIdx: null,
      superStreakBanner: false,
      prankUnlocked: false,
      activePrank: "none",
      tally: EMPTY_TALLY,
      rareEvent: "none",
      sceneEnvFx: "default",
      charFx: "none",
      sceneProp3D: null,
      topicProp: null,
      screenShake: false,
      clip: "idle",
      faceMood: "happy",
      subtitle: "नमस्ते बच्चों! अपना टीचर चुनें!",
    });
  },

  restartRound: async () => {
    const myEpoch = ++sessionEpoch;
    const myToken = startNewTimeline();
    const charId = get().characterId;
    const curLang = get().lang;
    audioEngine.setActiveSession(charId, curLang);
    audioEngine.clearSceneCache();
    const activeLvl = get().activeLevel;
    const round = activeLvl
      ? pickRoundQuestions(activeLvl.category, activeLvl.difficulty, activeLvl.questionCount)
      : pickRoundQuestions(get().category, get().difficulty);
    const first = round[0];
    if (!first) return;
    const initialText = curLang === "en" ? (first.promptEn ?? first.prompt) : first.prompt;
    const fx = detectSceneContext(`${first.prompt} ${initialText}`);

    set({
      roundQuestions: round,
      currentIdx: 0,
      score: 0,
      streak: 0,
      consecutiveWrongs: 0,
      wrongAttemptsOnCurrent: 0,
      hadWrongOnCurrent: false,
      selectedOption: null,
      lastWrongOption: null,
      revealedOptionCount: 0,
      isBusy: true,
      isExplaining: false,
      phase: "asking",
      isFinished: false,
      superStreakBanner: false,
      prankUnlocked: false,
      activePrank: "none",
      tally: EMPTY_TALLY,
      rareEvent: "none",
      sceneEnvFx: fx.envFx,
      charFx: "none",
      sceneProp3D: fx.prop3D,
      topicProp: fx.topicProp,
      screenShake: false,
      clip: "talking",
      faceMood: "happy",
      subtitle: initialText,
    });

    saveProgressToStorage(get());
    markQuestionShownInDeck(get().category, get().difficulty, first.id);

    await audioEngine.loadShard(charId, curLang);
    if (timelineToken !== myToken || myEpoch !== sessionEpoch) return;
    const qId = resolveQuestionClip(charId, first.id, curLang);
    const qEntry = qId ? audioEngine.getEntry(qId) : undefined;
    const qText = curLang === "en" ? (first.promptEn ?? first.prompt) : (qEntry?.text ?? first.prompt);
    if (qText !== initialText) set({ subtitle: qText });
    preloadQuestionAudio(charId, first, curLang, myEpoch);
    preloadQuestionAudio(charId, round[1], curLang, myEpoch);
    const firstExpId = resolveExpClip(charId, first.id, curLang);
    if (firstExpId) void audioEngine.prefetchClipIds([firstExpId]);
    preloadCountAudio(charId, curLang, myEpoch);

    const restartSteps: Array<{
      id: string | null;
      gapAfterSec?: number;
      fallbackSec?: number;
      onStart?: () => void;
    }> = [
      {
        id: qId,
        gapAfterSec: 0.45,
        fallbackSec: 0.6,
        onStart: () => {
          if (timelineToken === myToken && myEpoch === sessionEpoch) {
            set({ clip: "talking", faceMood: "thinking", highlightedOptionIdx: null, subtitle: qText });
          }
        },
      },
      ...first.options.map((_, i) => {
        const optClip = resolveOptionClip(charId, first, i, curLang);
        const optLabel = curLang === "en" ? (first.optionsEn?.[i] ?? first.options[i]) : first.options[i];
        return {
          id: optClip ?? null,
          gapAfterSec: i === first.options.length - 1 ? 0 : 0.3,
          fallbackSec: 0.28,
          onStart: () => {
            if (timelineToken === myToken && myEpoch === sessionEpoch) {
              set({
                isBusy: false,
                clip: "talking",
                highlightedOptionIdx: i,
                revealedOptionCount: i + 1,
                subtitle: optLabel,
              });
            }
          },
        };
      }),
    ];
    const okRestart = await audioEngine.playSequence(restartSteps, { initialLeadSec: 0.04 });
    if (!okRestart || timelineToken !== myToken || myEpoch !== sessionEpoch) return;
    set({ clip: "idle", faceMood: "happy", highlightedOptionIdx: null, isBusy: false, revealedOptionCount: first.options.length, subtitle: qText });
  },

  replayQuestion: async () => {
    const state = get();
    if (!state.started || state.isBusy || state.isFinished) return;
    const q = state.roundQuestions[state.currentIdx];
    if (!q) return;
    const myToken = startNewTimeline();
    const qId = resolveQuestionClip(state.characterId, q.id, state.lang);
    const qEntry = qId ? audioEngine.getEntry(qId) : undefined;

    const qTextReplay = state.lang === "en" ? (q.promptEn ?? q.prompt) : (qEntry?.text ?? q.prompt);
    set({
      isBusy: true,
      clip: "talking",
      faceMood: "thinking",
      highlightedOptionIdx: null,
      subtitle: qTextReplay,
    });
    const replaySteps: Array<{
      id: string | null;
      gapAfterSec?: number;
      fallbackSec?: number;
      onStart?: () => void;
    }> = [
      {
        id: qId,
        gapAfterSec: 0.45,
        fallbackSec: 0.6,
        onStart: () => {
          if (timelineToken === myToken) {
            set({ clip: "talking", faceMood: "thinking", highlightedOptionIdx: null, subtitle: qTextReplay });
          }
        },
      },
      ...q.options.map((_, i) => {
        const optClip = resolveOptionClip(state.characterId, q, i, state.lang);
        const optLabel = state.lang === "en" ? (q.optionsEn?.[i] ?? q.options[i]) : q.options[i];
        return {
          id: optClip ?? null,
          gapAfterSec: i === q.options.length - 1 ? 0 : 0.3,
          fallbackSec: 0.28,
          onStart: () => {
            if (timelineToken === myToken) {
              set({
                isBusy: false,
                clip: "talking",
                highlightedOptionIdx: i,
                revealedOptionCount: i + 1,
                subtitle: optLabel,
              });
            }
          },
        };
      }),
    ];
    const okReplay = await audioEngine.playSequence(replaySteps, { initialLeadSec: 0.04 });
    if (!okReplay || timelineToken !== myToken) return;
    set({ clip: "idle", faceMood: "happy", highlightedOptionIdx: null, isBusy: false, revealedOptionCount: q.options.length, subtitle: qTextReplay });
  },

  skipToNext: async () => {
    const state = get();
    if (!state.started || state.isFinished) return;
    const myToken = startNewTimeline();

    const nextIdx = state.currentIdx + 1;
    if (nextIdx >= state.roundQuestions.length) {
      tickReviewRound();
      const earnedStars = computeLevelStars(state.score, state.roundQuestions.length);
      if (state.activeLevel) {
        saveWorldLevelCompletion(state.activeLevel, earnedStars);
      }
      const outroId = resolveFarewellClip(
        state.characterId,
        state.score,
        state.roundQuestions.length,
        state.lang
      );
      const outroEntry = outroId ? audioEngine.getEntry(outroId) : undefined;
      const isDanda = state.characterId === "danda_sir";
      const dandaBye = dandaSirData.states.farewell[0];
      set({
        isFinished: true,
        lastEarnedStars: earnedStars,
        isBusy: false,
        highlightedOptionIdx: null,
        superStreakBanner: false,
        tally: EMPTY_TALLY,
        rareEvent: "none",
        sceneEnvFx: "default",
        charFx: "none",
        sceneProp3D: null,
        topicProp: isDanda ? { emoji: "😊", label: dandaBye.gesture } : null,
        screenShake: false,
        clip: isDanda ? (dandaBye.animation as ScientistClip) : "celebrate",
        faceMood: "happy",
        subtitle: isDanda ? dandaBye.text : outroEntry?.text ?? "वाह! राउंड पूरा हुआ!",
      });
      if (outroId) await audioEngine.playClip(outroId);
      if (timelineToken !== myToken) return;
      return;
    }

    const nextQ = state.roundQuestions[nextIdx];
    if (!nextQ) return;
    const nextQId = resolveQuestionClip(state.characterId, nextQ.id, state.lang);
    const nextQEntry = nextQId ? audioEngine.getEntry(nextQId) : undefined;
    const nextQText = nextQEntry?.text ?? nextQ.prompt;
    const nextFx = detectSceneContext(`${nextQ.prompt} ${nextQText}`);
    set({
      currentIdx: nextIdx,
      wrongAttemptsOnCurrent: 0,
      hadWrongOnCurrent: false,
      selectedOption: null,
      lastWrongOption: null,
      highlightedOptionIdx: null,
      superStreakBanner: false,
      prankUnlocked: false,
      activePrank: "none",
      tally: EMPTY_TALLY,
      rareEvent: "none",
      sceneEnvFx: nextFx.envFx,
      charFx: "none",
      sceneProp3D: nextFx.prop3D,
      topicProp: nextFx.topicProp,
      screenShake: false,
      isBusy: true,
      phase: "asking",
      clip: "talking",
      faceMood: "thinking",
      subtitle: get().lang === "en" ? (nextQ.promptEn ?? nextQ.prompt) : nextQText,
    });
    saveProgressToStorage(get());
    markQuestionShownInDeck(state.category, state.difficulty, nextQ.id);
    const upcoming = state.roundQuestions[nextIdx + 1];
    const curLang = get().lang;
    const expId = resolveExpClip(state.characterId, nextQ.id, curLang);
    preloadQuestionAudio(state.characterId, upcoming, curLang, sessionEpoch);
    if (expId) void audioEngine.prefetchClipIds([expId]);
    const skipNextText = curLang === "en" ? (nextQ.promptEn ?? nextQ.prompt) : nextQText;
    const skipSteps: Array<{
      id: string | null;
      gapAfterSec?: number;
      fallbackSec?: number;
      onStart?: () => void;
    }> = [
      {
        id: nextQId,
        gapAfterSec: 0.45,
        fallbackSec: 0.6,
        onStart: () => {
          if (timelineToken === myToken) {
            set({ clip: "talking", faceMood: "thinking", highlightedOptionIdx: null, subtitle: skipNextText });
          }
        },
      },
      ...nextQ.options.map((_, i) => {
        const optClip = resolveOptionClip(state.characterId, nextQ, i, curLang);
        const optLabel = curLang === "en" ? (nextQ.optionsEn?.[i] ?? nextQ.options[i]) : nextQ.options[i];
        return {
          id: optClip ?? null,
          gapAfterSec: i === nextQ.options.length - 1 ? 0 : 0.3,
          fallbackSec: 0.28,
          onStart: () => {
            if (timelineToken === myToken) {
              set({
                isBusy: false,
                clip: "talking",
                highlightedOptionIdx: i,
                revealedOptionCount: i + 1,
                subtitle: optLabel,
              });
            }
          },
        };
      }),
    ];
    const okSkip = await audioEngine.playSequence(skipSteps, { initialLeadSec: 0.04 });
    if (!okSkip || timelineToken !== myToken) return;
    set({
      clip: "idle",
      faceMood: "happy",
      highlightedOptionIdx: null,
      isBusy: false,
      revealedOptionCount: nextQ.options.length,
      subtitle: skipNextText,
    });
  },

  triggerNoseTap: async () => {
    await get().triggerTouchReaction("nose");
  },

  triggerTouchReaction: async (zone: TouchZone) => {
    const state = get();
    if (!state.started || state.isExplaining || state.isFinished) return;
    const now = Date.now();
    if (now - lastTouchReactionAt < 1800) return;
    lastTouchReactionAt = now;

    const spec = TOUCH_REACTIONS[state.characterId]?.[zone];
    if (!spec) return;

    const myToken = startNewTimeline();
    const clipId = `touch_${state.characterId}_${zone}_${state.lang}`;
    const line = state.lang === "en" ? spec.en : spec.hi;

    const charFx: CharReactionFx =
      spec.fx === "steam"
        ? "steam"
        : spec.fx === "dizzy"
          ? "dizzy"
          : spec.fx === "hop"
            ? "hop"
            : "none";

    set({
      highlightedOptionIdx: null,
      touchBounceAt: now,
      clip: spec.clip,
      faceMood: spec.mood,
      charFx,
      screenShake: spec.fx === "steam" || spec.fx === "dizzy",
      topicProp: { emoji: spec.emoji, label: state.lang === "en" ? zone.toUpperCase() : spec.emoji },
      subtitle: line,
    });

    if (spec.fx === "confetti" || spec.fx === "hearts") {
      confetti({
        particleCount: spec.fx === "hearts" ? 36 : 55,
        spread: 65,
        origin: { y: 0.55 },
        colors:
          spec.fx === "hearts"
            ? ["#f472b6", "#fb7185", "#fde047", "#f9a8d4"]
            : ["#38bdf8", "#fbbf24", "#34d399", "#f472b6"],
      });
    }

    scheduleManagedTimeout(() => {
      if (timelineToken === myToken) set({ screenShake: false });
    }, 520);

    if (audioEngine.getEntry(clipId)) {
      await audioEngine.playClip(clipId);
    } else if (state.characterId !== "guddi" && state.characterId !== "meethi_madam" && zone === "nose" && audioEngine.getEntry("sneeze")) {
      await audioEngine.playClip("sneeze");
    } else {
      if (state.characterId === "meethi_madam" || state.characterId === "guddi") {
        console.warn(`[Meethi Madam] Missing touch clip: ${clipId} (staying silent, no fallback)`);
      }
      await sleep(1100);
    }
    if (timelineToken !== myToken) return;
    set({ clip: "idle", faceMood: "happy", charFx: "none" });
  },

  selectOption: async (value: string) => {
    const state = get();
    if (!state.started || state.isFinished) return;

    const q = state.roundQuestions[state.currentIdx];
    if (!q) return;
    // Anti-spam guard: ignore ALL taps while teacher is speaking the question, intro, or explanation!
    if (state.isBusy || state.isExplaining || state.phase === "explaining") {
      return;
    }
    // Only ignore duplicate taps after the correct answer for this question is already selected.
    if (state.selectedOption === q.answer || state.phase === "solved") return;
    // After one full explanation, guide phase prevents endless looping — only the right option advances!
    if (state.phase === "guide" && value !== q.answer) {
      const ansIdx = q.options.indexOf(q.answer);
      const ansLabel = state.lang === "en" ? (q.optionsEn?.[ansIdx] ?? q.answer) : q.answer;
      set({
        lastWrongOption: value,
        highlightedOptionIdx: ansIdx >= 0 ? ansIdx : null,
        subtitle:
          state.lang === "en"
            ? `Oops! Tap ${ansLabel}!`
            : `उफ़! सही जवाब ${ansLabel} पर टैप करो!`,
      });
      return;
    }
    const myToken = startNewTimeline();
    set({ highlightedOptionIdx: null });
    behaviorController.setTeacher(state.characterId);

    // ==================== CORRECT ANSWER FLOW ====================
    if (value === q.answer) {
      const { isMemoryWin } = behaviorController.onAnswer(String(q.id), true);
      const firstTry = !state.hadWrongOnCurrent;
      if (firstTry) {
        recordMasteredQuestion(q.id);
        const prof = loadChildProfile(
          "p1",
          state.difficulty === "easy" ? "3-4" : state.difficulty === "hard" ? "7-8" : "5-6"
        );
        saveChildProfile(
          recordAdaptiveAnswer(
            prof,
            {
              itemId: `${q.category}:${q.id}`,
              skillId: q.category,
              firstTryUnhinted: true,
              wasDueReview: false,
            },
            getLocalDayNumber()
          )
        );
      }
      const nextScore = firstTry ? state.score + 1 : state.score;
      const nextStreak = firstTry ? state.streak + 1 : 0;
      const isSuperStreak = nextStreak >= 3 && nextStreak % 3 === 0;
      syncChildProgressToBackend({
        category: q.category,
        correct: true,
        streak: nextStreak,
        sticker: isSuperStreak ? `streak_${nextStreak}` : null,
      });

      const isDanda = state.characterId === "danda_sir";
      const isArya = state.characterId === "aryabhata";
      const isGuddi = state.characterId === "guddi";
      const isMeethi = state.characterId === "meethi_madam";
      const [happyId, nextIdx] = pickRandomDistinct(
        isGuddi
          ? GUDDI_HAPPY_IDS
          : isMeethi
            ? MEETHI_HAPPY_IDS
            : isDanda
              ? DANDA_HAPPY_IDS
              : isArya
                ? ARYA_HAPPY_IDS
                : HAPPY_IDS,
        lastHappyIdx
      );
      lastHappyIdx = nextIdx;
      const hiClipId = isSuperStreak
        ? isGuddi
          ? happyId
          : isMeethi
            ? "meethi_streak_1"
            : !isDanda && !isArya
              ? "streak_3"
              : happyId
        : happyId;
      const enClipCandidate = isSuperStreak
        ? audioEngine.getEntry(`en_${state.characterId}_streak`)
          ? `en_${state.characterId}_streak`
          : audioEngine.getEntry(`en_${state.characterId}_ok_1`)
            ? `en_${state.characterId}_ok_1`
            : `en_${state.characterId}_happy_1`
        : audioEngine.getEntry(`en_${state.characterId}_ok_${(nextIdx % 2) + 1}`)
          ? `en_${state.characterId}_ok_${(nextIdx % 2) + 1}`
          : audioEngine.getEntry(`en_${state.characterId}_ok_${(nextIdx % 3) + 1}`)
            ? `en_${state.characterId}_ok_${(nextIdx % 3) + 1}`
            : `en_${state.characterId}_happy_1`;
      const savedSlug = getSavedChildName().toLowerCase().replace(/[^a-z0-9]/g, "");
      const personalNameClip = savedSlug ? `name_${savedSlug}_${state.characterId}_${state.lang}` : "";
      const usePersonalName =
        Boolean(personalNameClip) &&
        Boolean(audioEngine.getEntry(personalNameClip)) &&
        (nextScore % 2 === 1 || isSuperStreak);
      const memWinBeh =
        !usePersonalName && isMemoryWin && !isSuperStreak
          ? resolveBehaviorClip(state.characterId, state.lang, ["memory_win_1", "memory_win_2"])
          : null;
      const clipId = memWinBeh
        ? memWinBeh.id
        : usePersonalName
          ? personalNameClip
          : state.lang === "en" && audioEngine.getEntry(enClipCandidate)
            ? enClipCandidate
            : hiClipId;
      const entry = audioEngine.getEntry(clipId);

      const dandaRight = dandaSirData.states.correct[0];
      set({
        isBusy: true,
        phase: "solved",
        selectedOption: value,
        lastWrongOption: null,
        score: nextScore,
        streak: nextStreak,
        consecutiveWrongs: 0,
        wrongAttemptsOnCurrent: 0,
        superStreakBanner: isSuperStreak,
        prankUnlocked: isSuperStreak ? true : state.prankUnlocked,
        clip: isDanda ? (dandaRight.animation as ScientistClip) : "happy_jump",
        faceMood: "happy",
        tally: EMPTY_TALLY,
        topicProp: isDanda ? { emoji: "😏", label: dandaRight.gesture } : state.topicProp,
        subtitle:
          state.lang === "en"
            ? isSuperStreak
              ? isMeethi
                ? "Oh wow, my sweet laddoo! Three in a row!"
                : "WOW! 3 in a row! You're an unstoppable Superstar!"
              : EN_CORRECT[state.characterId][nextIdx % EN_CORRECT[state.characterId].length]
            : isMeethi && isSuperStreak
              ? meethiMadamData.catchphrase
              : isMeethi
                ? meethiMadamData.states.correct[nextScore % meethiMadamData.states.correct.length].text
                : entry?.text ?? (isDanda ? dandaRight.text : "शाबाश बेटा! बिल्कुल सही जवाब!"),
      });

      confetti({
        particleCount: isSuperStreak ? 130 : 75,
        spread: isSuperStreak ? 95 : 70,
        origin: { y: 0.65 },
      });

      // Immediately prefetch the next question's audio + options while praise plays (zero wait!)
      const upcomingQ = state.roundQuestions[state.currentIdx + 1];
      if (upcomingQ) {
        preloadQuestionAudio(state.characterId, upcomingQ, state.lang, sessionEpoch);
        const upcomingExpId = resolveExpClip(state.characterId, upcomingQ.id, state.lang);
        if (upcomingExpId) void audioEngine.prefetchClipIds([upcomingExpId]);
      }

      const praiseCapMs = Math.max(4500, Math.round((entry?.duration ?? 5.5) * 1000) + 1500);
      await Promise.race([audioEngine.playClip(clipId), sleep(praiseCapMs)]);
      if (timelineToken !== myToken) return;

      set({ clip: "celebrate" });
      await sleep(220);
      if (timelineToken !== myToken) return;

      // Advance to next question or finish round
      const nextQuestionIdx = state.currentIdx + 1;
      if (nextQuestionIdx >= state.roundQuestions.length) {
        tickReviewRound();
        const earnedStars = computeLevelStars(nextScore, state.roundQuestions.length);
        if (state.activeLevel) {
          saveWorldLevelCompletion(state.activeLevel, earnedStars);
        }
        const outroId = resolveFarewellClip(
          state.characterId,
          nextScore,
          state.roundQuestions.length,
          state.lang
        );
        const outroEntry = outroId ? audioEngine.getEntry(outroId) : undefined;
        const dandaBye = dandaSirData.states.farewell[0];
        const isDanda = state.characterId === "danda_sir";
        set({
          isFinished: true,
          lastEarnedStars: earnedStars,
          isBusy: false,
          superStreakBanner: false,
          clip: isDanda ? (dandaBye.animation as ScientistClip) : "celebrate",
          faceMood: "happy",
          topicProp: isDanda ? { emoji: "😊", label: dandaBye.gesture } : null,
          subtitle: isDanda ? dandaBye.text : outroEntry?.text ?? "वाह! राउंड पूरा हुआ!",
        });
        confetti({ particleCount: 140, spread: 100, origin: { y: 0.55 } });
        if (outroId) await audioEngine.playClip(outroId);
        if (timelineToken !== myToken) return;
        return;
      }

      const nextQ = state.roundQuestions[nextQuestionIdx];
      if (!nextQ) return;
      const nextQId = resolveQuestionClip(state.characterId, nextQ.id, state.lang);
      const nextQEntry = nextQId ? audioEngine.getEntry(nextQId) : undefined;
      const nextQText = nextQEntry?.text ?? nextQ.prompt;
      const nextFx = detectSceneContext(`${nextQ.prompt} ${nextQText}`);

      set({
        currentIdx: nextQuestionIdx,
        wrongAttemptsOnCurrent: 0,
        hadWrongOnCurrent: false,
        phase: "asking",
        selectedOption: null,
        lastWrongOption: null,
        highlightedOptionIdx: null,
        superStreakBanner: false,
        sceneEnvFx: nextFx.envFx,
        charFx: "none",
        sceneProp3D: nextFx.prop3D,
        topicProp: nextFx.topicProp,
        clip: "talking",
        faceMood: "thinking",
        subtitle: get().lang === "en" ? (nextQ.promptEn ?? nextQ.prompt) : nextQText,
      });
      saveProgressToStorage(get());
      markQuestionShownInDeck(state.category, state.difficulty, nextQ.id);
      const afterNext = state.roundQuestions[nextQuestionIdx + 1];
      const curLangNext = get().lang;
      const nextExpId = resolveExpClip(state.characterId, nextQ.id, curLangNext);
      preloadQuestionAudio(state.characterId, afterNext, curLangNext, sessionEpoch);
      if (nextExpId) void audioEngine.prefetchClipIds([nextExpId]);
      const nextQDisplay = curLangNext === "en" ? (nextQ.promptEn ?? nextQ.prompt) : nextQText;
      const nextSteps: Array<{
        id: string | null;
        gapAfterSec?: number;
        fallbackSec?: number;
        onStart?: () => void;
      }> = [
        {
          id: nextQId,
          gapAfterSec: 0.45,
          fallbackSec: 0.6,
          onStart: () => {
            if (timelineToken === myToken) {
              set({ clip: "talking", faceMood: "thinking", highlightedOptionIdx: null, subtitle: nextQDisplay });
            }
          },
        },
        ...nextQ.options.map((_, i) => {
          const optClip = resolveOptionClip(state.characterId, nextQ, i, curLangNext);
          const optLabel = curLangNext === "en" ? (nextQ.optionsEn?.[i] ?? nextQ.options[i]) : nextQ.options[i];
          return {
            id: optClip ?? null,
            gapAfterSec: i === nextQ.options.length - 1 ? 0 : 0.3,
            fallbackSec: 0.28,
            onStart: () => {
              if (timelineToken === myToken) {
                set({
                  isBusy: false,
                  clip: "talking",
                  highlightedOptionIdx: i,
                  revealedOptionCount: i + 1,
                  subtitle: optLabel,
                });
              }
            },
          };
        }),
      ];
      const okNext = await audioEngine.playSequence(nextSteps, { initialLeadSec: 0.04 });
      if (!okNext || timelineToken !== myToken) return;
      set({
        clip: "idle",
        faceMood: "happy",
        highlightedOptionIdx: null,
        isBusy: false,
        revealedOptionCount: nextQ.options.length,
        subtitle: nextQDisplay,
      });
      startBehaviorWaitingForQuestion(myToken, get, set);
      return;
    }

    // ==================== WRONG ANSWER VIRAL COMEDY LOOP ====================
    // Uses a 22-reaction shuffle-bag so the character NEVER repeats the same line back-to-back!
    recordMissedQuestion(q.id, q.category, state.difficulty);
    if (!state.hadWrongOnCurrent) {
      const prof = loadChildProfile(
        "p1",
        state.difficulty === "easy" ? "3-4" : state.difficulty === "hard" ? "7-8" : "5-6"
      );
      saveChildProfile(
        recordAdaptiveAnswer(
          prof,
          {
            itemId: `${q.category}:${q.id}`,
            skillId: q.category,
            firstTryUnhinted: false,
            wasDueReview: false,
          },
          getLocalDayNumber()
        )
      );
    }
    const nextConsecutiveWrongs = state.consecutiveWrongs + 1;
    const nextWrongAttempts = state.wrongAttemptsOnCurrent + 1;
    const isDandaWrong = state.characterId === "danda_sir";
    const isAryaWrong = state.characterId === "aryabhata";
    const isGuddiWrong = state.characterId === "guddi";
    const isMeethiWrong = state.characterId === "meethi_madam" || isGuddiWrong;
    const angryId = isGuddiWrong
      ? GUDDI_ANGRY_IDS[nextConsecutiveWrongs % GUDDI_ANGRY_IDS.length]
      : isMeethiWrong
        ? MEETHI_ANGRY_IDS[nextConsecutiveWrongs % MEETHI_ANGRY_IDS.length]
        : isDandaWrong
          ? DANDA_ANGRY_IDS[nextConsecutiveWrongs % DANDA_ANGRY_IDS.length]
          : isAryaWrong
            ? ARYA_ANGRY_IDS[nextConsecutiveWrongs % ARYA_ANGRY_IDS.length]
            : nextUniqueAngryId();
    let rareEvent: RareEvent = "none";
    let reactionClip: ScientistClip = "angry";
    let reactionMood: FaceMood = "angry";

    if (angryId === "rare_flask" || nextConsecutiveWrongs % 4 === 0) {
      rareEvent = "flask_boom";
      reactionClip = "angry";
      reactionMood = "surprised";
    } else if (angryId === "rare_chair" || nextConsecutiveWrongs % 3 === 2) {
      rareEvent = "chair_tip";
      reactionClip = "facepalm";
      reactionMood = "surprised";
    } else {
      reactionClip = "angry";
      reactionMood = "angry";
    }

    const angryEntry = audioEngine.getEntry(angryId);
    const dandaWrongState = dandaSirData.states.wrong[0];
    const angryText =
      angryEntry?.text ??
      (isDandaWrong
        ? dandaWrongState.text
        : "अरे बाप रे! मेरे बाल और खड़े हो गए! चलो गिनते हैं!");
    const angryFx = detectSceneContext(angryText);

    // Step 1: Gentle reaction for Meethi Madam (playful alive wrong-item line for non-math, no shake/tilt!)
    const meethiNonMathWrong = isMeethiWrong && typeof q.a !== "number";
    const cleanPicked = value.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0E}\u{FE0F}\u{200D}]/gu, "").trim();
    const meethiAliveLine =
      state.lang === "en"
        ? `Hehe! That's ${cleanPicked}! Now tap the right one!`
        : cleanPicked.includes("घड़ी")
          ? "अरे! यह तो घड़ी है। घ से घड़ी! अब सही चीज़ ढूँढो!"
          : cleanPicked.includes("चश्मा")
            ? "अरे! यह तो चश्मा है। च से चश्मा! अब सही चीज़ ढूँढो!"
            : cleanPicked.includes("छाता")
              ? "अरे! यह तो छाता है। छ से छाता! अब सही चीज़ ढूँढो!"
              : `अरे! यह तो ${cleanPicked} है! अब सही चीज़ ढूँढो!`;

    set((s) => ({
      isBusy: true,
      isExplaining: true,
      phase: "explaining",
      hadWrongOnCurrent: true,
      wrongAttemptsOnCurrent: nextWrongAttempts,
      streak: 0,
      consecutiveWrongs: nextConsecutiveWrongs,
      lastWrongOption: value,
      clip: isMeethiWrong
        ? "talking"
        : isDandaWrong
          ? (dandaWrongState.animation as ScientistClip)
          : reactionClip,
      faceMood: isMeethiWrong
        ? meethiNonMathWrong
          ? "happy"
          : "thinking"
        : isDandaWrong
          ? (dandaWrongState.expression as FaceMood)
          : reactionMood,
      screenShake: !isMeethiWrong,
      rareEvent: isMeethiWrong ? "none" : rareEvent,
      charFx: isMeethiWrong
        ? "none"
        : angryFx.charFx !== "none"
          ? angryFx.charFx
          : rareEvent === "chair_tip"
            ? "fall"
            : "none",
      sceneEnvFx: angryFx.envFx !== "default" ? angryFx.envFx : s.sceneEnvFx,
      sceneProp3D: angryFx.prop3D ?? s.sceneProp3D,
      topicProp: isDandaWrong ? { emoji: "😮", label: dandaWrongState.gesture } : s.topicProp,
      subtitle: meethiNonMathWrong
        ? meethiAliveLine
        : state.lang === "en"
          ? EN_WRONG_SATIRE[state.characterId][nextConsecutiveWrongs % EN_WRONG_SATIRE[state.characterId].length]
          : isMeethiWrong
            ? meethiMadamData.states.wrong[nextConsecutiveWrongs % meethiMadamData.states.wrong.length].text
            : angryText,
    }));

    scheduleManagedTimeout(() => {
      if (timelineToken === myToken) set({ screenShake: false });
    }, 800);

    const chosenNum = parseLeadingNumber(value);
    const ansNum = typeof q.a === "number" && typeof q.b === "number" ? q.a + q.b : parseLeadingNumber(q.answer);
    const { mistake: behMistake } = behaviorController.onAnswer(
      String(q.id),
      false,
      Number.isFinite(chosenNum) && Number.isFinite(ansNum)
        ? { chosen: chosenNum, answer: ansNum }
        : undefined
    );
    const offByOneBeh =
      behMistake.kind === "one_extra" || behMistake.kind === "one_short"
        ? resolveBehaviorClip(state.characterId, state.lang, [behMistake.kind])
        : null;

    const enWrongRaw = `en_${state.characterId}_no_${(nextConsecutiveWrongs % 3) + 1}`;
    const enWrongCandidate = audioEngine.getEntry(enWrongRaw) ? enWrongRaw : `en_${state.characterId}_wrong_1`;
    const resolvedAngryId = offByOneBeh
      ? offByOneBeh.id
      : state.lang === "en" && audioEngine.getEntry(enWrongCandidate)
        ? enWrongCandidate
        : angryId;
    if (offByOneBeh) {
      set({ subtitle: offByOneBeh.text });
    }
    await audioEngine.playClip(resolvedAngryId);
    if (timelineToken !== myToken) return;
    if (meethiNonMathWrong) {
      // Keep the 2-second alive wrong-object animation visible before glowing the right card
      await sleep(900);
      if (timelineToken !== myToken) return;
    }

    // Step 2: Stand back up cleanly (reset charFx/rareEvent) before counting or explaining!
    if (typeof q.a === "number" && typeof q.b === "number") {
      set((s) => ({
        clip: "counting",
        faceMood: "thinking",
        rareEvent: "none",
        charFx: "none",
        sceneEnvFx: s.sceneEnvFx === "dizzy" ? "default" : s.sceneEnvFx,
        tally: {
          visible: true,
          a: q.a!,
          b: q.b!,
          drawnA: 0,
          showPlus: false,
          drawnB: 0,
          showResult: false,
          answer: Number(q.answer),
          activeStickIndex: null,
        },
      }));

      const countSteps: Array<{
        id: string | null;
        gapAfterSec?: number;
        fallbackSec?: number;
        onAnticipate?: () => void;
        onStart?: () => void;
      }> = [];
      for (let i = 1; i <= q.a; i++) {
        const cid = resolveCountClip(state.characterId, i, state.lang);
        const isLastA = i === q.a;
        countSteps.push({
          id: cid,
          gapAfterSec: isLastA ? 0.55 : 0.3,
          fallbackSec: 0.52,
          // Pointer & stick arrive ~250 ms BEFORE each spoken number!
          onAnticipate: () => {
            if (timelineToken !== myToken) return;
            set((s) => ({
              subtitle: state.lang === "en" ? `Count: ${i}` : `गिनती: ${i}`,
              tally: { ...s.tally, drawnA: i, activeStickIndex: i },
            }));
          },
        });
      }
      for (let j = 1; j <= q.b; j++) {
        const totalSoFar = q.a + j;
        const cid = resolveCountClip(state.characterId, totalSoFar, state.lang);
        const isFirstB = j === 1;
        countSteps.push({
          id: cid,
          gapAfterSec: j === q.b ? 0.25 : 0.3,
          fallbackSec: 0.52,
          onAnticipate: () => {
            if (timelineToken !== myToken) return;
            set((s) => ({
              subtitle: state.lang === "en" ? `Count: ${totalSoFar}` : `गिनती: ${totalSoFar}`,
              tally: {
                ...s.tally,
                showPlus: isFirstB ? true : s.tally.showPlus,
                drawnB: j,
                activeStickIndex: totalSoFar,
              },
            }));
          },
        });
      }
      const okCount = await audioEngine.playSequence(countSteps, {
        initialLeadSec: 0.35,
        anticipateLeadSec: 0.25,
      });
      if (!okCount || timelineToken !== myToken) return;
      // Counting done: release pointer back to rest pose WITHOUT spoiling `= answer` on board before child solves!
      set((s) => ({
        tally: { ...s.tally, activeStickIndex: null, showResult: false },
        subtitle: state.lang === "en" ? "Now tap the right answer!" : "अब सही जवाब चुनो!",
      }));
      await sleep(220);
      if (timelineToken !== myToken) return;
    } else {
      set((s) => ({
        rareEvent: "none",
        charFx: "none",
        sceneEnvFx: s.sceneEnvFx === "dizzy" ? "default" : s.sceneEnvFx,
      }));
    }

    // Step 4: Explanation line + facepalm (never play male exp_* under Meethi Madam!)
    const expId = resolveExpClip(state.characterId, q.id, state.lang);
    const expEntry = expId ? audioEngine.getEntry(expId) : undefined;
    const ansIdx = q.options.indexOf(q.answer);
    const ansLabelEn = (q.optionsEn?.[ansIdx] ?? q.answer);
    set((s) => ({
      clip: "talking",
      faceMood: state.characterId === "meethi_madam" || state.characterId === "guddi" ? "thinking" : "surprised",
      subtitle:
        state.lang === "en"
          ? expEntry?.text ?? `The right answer is ${ansLabelEn}!`
          : expEntry?.text ?? `सही जवाब है: ${q.answer}!`,
      tally:
        typeof q.a === "number" ? { ...s.tally, showResult: true } : EMPTY_TALLY,
    }));
    if (expId) await audioEngine.playClip(expId);
    else await sleep(900);
    if (timelineToken !== myToken) return;

    set({ clip: "facepalm", faceMood: "thinking" });
    await sleep(650);
    if (timelineToken !== myToken) return;

    // Step 5: Allow up to 4 playful wrong attempts; after 4th wrong attempt, lock into 'guide' phase!
    const ansIdxGuide = q.options.indexOf(q.answer);
    const ansLabelGuide =
      state.lang === "en" ? (q.optionsEn?.[ansIdxGuide] ?? q.answer) : q.answer;
    const lockGuide = nextWrongAttempts >= 4;
    set({
      clip: "talking",
      faceMood: "happy",
      charFx: "none",
      isBusy: false,
      isExplaining: false,
      phase: lockGuide ? "guide" : "asking",
      highlightedOptionIdx: lockGuide && ansIdxGuide >= 0 ? ansIdxGuide : null,
      lastWrongOption: null,
      subtitle: lockGuide
        ? state.lang === "en"
          ? `Now tap ${ansLabelGuide}!`
          : `अब सही जवाब ${ansLabelGuide} पर टैप करो!`
        : state.lang === "en"
          ? (q.promptEn ?? q.prompt)
          : q.prompt,
    });
    const retryCurLang = get().lang;
    const retryQId = !lockGuide ? resolveQuestionClip(get().characterId, q.id, retryCurLang) : null;
    const retryQText = retryCurLang === "en" ? (q.promptEn ?? q.prompt) : q.prompt;
    const retrySteps: Array<{
      id: string | null;
      gapAfterSec?: number;
      fallbackSec?: number;
      onStart?: () => void;
    }> = [];
    if (!lockGuide && retryQId) {
      retrySteps.push({
        id: retryQId,
        gapAfterSec: 0.45,
        fallbackSec: 0.6,
        onStart: () => {
          if (timelineToken === myToken) {
            set({ clip: "talking", faceMood: "thinking", highlightedOptionIdx: null, subtitle: retryQText });
          }
        },
      });
    }
    for (let i = 0; i < q.options.length; i++) {
      const optClip = resolveOptionClip(get().characterId, q, i, retryCurLang);
      const optLabel = retryCurLang === "en" ? (q.optionsEn?.[i] ?? q.options[i]) : q.options[i];
      retrySteps.push({
        id: optClip ?? null,
        gapAfterSec: i === q.options.length - 1 ? 0 : 0.3,
        fallbackSec: 0.28,
        onStart: () => {
          if (timelineToken === myToken) {
            set({ clip: "talking", highlightedOptionIdx: i, revealedOptionCount: i + 1, subtitle: optLabel });
          }
        },
      });
    }
    const okRetry = await audioEngine.playSequence(retrySteps, { initialLeadSec: 0.04 });
    if (!okRetry || timelineToken !== myToken) return;
    set({
      clip: "idle",
      faceMood: "happy",
      highlightedOptionIdx: lockGuide && ansIdxGuide >= 0 ? ansIdxGuide : null,
      subtitle: lockGuide
        ? retryCurLang === "en"
          ? `Tap ${ansLabelGuide}!`
          : `सही जवाब ${ansLabelGuide} पर टैप करो!`
        : retryQText,
    });
  },

  syncInteractiveTally: (partial, subtitle) => {
    set((s) => ({
      clip: partial.visible ? "counting" : "idle",
      faceMood: "happy",
      tally: { ...s.tally, ...partial, showResult: false },
      ...(subtitle !== undefined ? { subtitle } : {}),
    }));
  },

  celebrateInteractiveCount: (subtitle) => {
    set((s) => ({
      clip: "happy_jump",
      faceMood: "happy",
      tally: { ...s.tally, activeStickIndex: null, showResult: false },
      subtitle,
    }));
  },

  triggerPrankReward: (kind: "balloon" | "joker_hat") => {
    const state = get();
    if (!state.prankUnlocked) return;
    set({
      prankUnlocked: false,
      activePrank: kind,
      faceMood: "happy",
      clip: "happy_jump",
      touchBounceAt: Date.now(),
      subtitle:
        kind === "balloon"
          ? state.lang === "en"
            ? "POP! Haha, you popped the party balloon!"
            : "धड़ाम! अरे वाह, मेरे लड्डू, गुब्बारा फोड़ दिया!"
          : state.lang === "en"
            ? "Hehe! Look at my funny joker hat!"
            : "हाहा! अरे वाह, मेरे लड्डू, जोकर टोपी पहना दी!",
    });
    if (kind === "balloon") {
      confetti({
        particleCount: 95,
        spread: 85,
        origin: { y: 0.45 },
        colors: ["#f472b6", "#fde047", "#38bdf8", "#a855f7", "#22c55e"],
      });
    }
    scheduleManagedTimeout(() => {
      set({ activePrank: "none" });
    }, 4500);
  },

  toggleVoiceMute: () => {
    const next = !get().voiceMuted;
    audioEngine.setVoiceMuted(next);
    set({ voiceMuted: next });
  },

  toggleBgmMute: () => {
    const next = !get().bgmMuted;
    audioEngine.setBgmMuted(next);
    set({ bgmMuted: next });
  },
}));
