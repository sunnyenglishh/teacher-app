/** Authored per option: every accepted Hindi, English and Roman form. */
export type Option = { id: string; aliases: string[] };

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\u093C/g, "") // nukta
    .replace(/\u0901/g, "\u0902") // chandrabindu -> anusvara
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
}

function oneEditApart(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  let j = 0;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
}

export type Match = { id: string; fuzzy: boolean } | null;

/** Returns a match only when exactly one option fits. */
export function matchAnswer(transcript: string, options: Option[]): Match {
  const heard = normalize(transcript);
  if (!heard) return null;
  const words = heard.split(" ");
  const padded = ` ${heard} `;

  const exact = options.filter((o) =>
    o.aliases.some((a) => {
      const na = normalize(a);
      return na.length > 0 && padded.includes(` ${na} `);
    })
  );
  if (exact.length) return exact.length === 1 ? { id: exact[0].id, fuzzy: false } : null;

  // Short words are too easy to confuse, so they get no fuzziness.
  const near = options.filter((o) =>
    o.aliases.map(normalize).some((a) => a.length >= 4 && words.some((w) => w.length >= 3 && oneEditApart(w, a)))
  );
  return near.length === 1 ? { id: near[0].id, fuzzy: true } : null;
}

export type VoicePhase =
  | "teacherSpeaking"
  | "micListening"
  | "checking"
  | "confirmIfWrong"
  | "feedback";

export type VoiceDeps = {
  setPhase: (p: VoicePhase) => void;
  speakQuestion: (signal: AbortSignal) => Promise<void>;
  capture: (signal: AbortSignal) => Promise<Blob | null>; // null: no speech
  transcribe: (audio: Blob, signal: AbortSignal) => Promise<string>;
  confirm: (optionId: string, signal: AbortSignal) => Promise<boolean>;
};

export type VoiceOutcome =
  | { kind: "answer"; optionId: string }
  | { kind: "useTap"; reason: "silence" | "noMatch" | "error" }
  | { kind: "aborted" };

/** A tap calls controller.abort(), which wins over anything still pending. */
export async function runVoiceTurn(
  d: VoiceDeps,
  options: Option[],
  correctId: string,
  signal: AbortSignal
): Promise<VoiceOutcome> {
  const live = async <T>(work: Promise<T>) => {
    const value = await work;
    signal.throwIfAborted();
    return value;
  };
  try {
    signal.throwIfAborted();
    d.setPhase("teacherSpeaking");
    await live(d.speakQuestion(signal));

    for (let attempt = 0; attempt < 2; attempt++) {
      d.setPhase("micListening");
      const audio = await live(d.capture(signal));
      if (!audio) return { kind: "useTap", reason: "silence" };

      d.setPhase("checking");
      const timeout = AbortSignal.any([signal, AbortSignal.timeout(3000)]);
      const match = matchAnswer(await live(d.transcribe(audio, timeout)), options);
      if (!match) continue;

      // Confirm anything that would mark the child wrong, or was a fuzzy guess.
      if (match.id !== correctId || match.fuzzy) {
        d.setPhase("confirmIfWrong");
        if (!(await live(d.confirm(match.id, signal)))) continue;
      }
      d.setPhase("feedback");
      return { kind: "answer", optionId: match.id };
    }
    return { kind: "useTap", reason: "noMatch" };
  } catch {
    return signal.aborted ? { kind: "aborted" } : { kind: "useTap", reason: "error" };
  }
}

const NUMBER_ALIASES: Record<string, string[]> = {
  "0": ["0", "zero", "शून्य", "जीरो", "ज़ीरो"],
  "1": ["1", "one", "एक", "ek", "वन"],
  "2": ["2", "two", "दो", "do", "टू"],
  "3": ["3", "three", "तीन", "teen", "थ्री"],
  "4": ["4", "four", "चार", "chaar", "char", "फोर", "फ़ोर"],
  "5": ["5", "five", "पांच", "पाँच", "paanch", "panch", "फाइव", "फ़ाइव"],
  "6": ["6", "six", "छह", "छः", "chhah", "chhe", "सिक्स"],
  "7": ["7", "seven", "सात", "saat", "सेवन"],
  "8": ["8", "eight", "आठ", "aath", "एट"],
  "9": ["9", "nine", "नौ", "nau", "नाइन"],
  "10": ["10", "ten", "दस", "das", "टेन"],
};

// Devanagari transliterations Chrome hi-IN ASR produces when a child says English words!
const HINGLISH_DEVANAGARI_ALIASES: Record<string, string[]> = {
  red: ["रेड", "रैड"],
  blue: ["ब्लू", "बलू"],
  green: ["ग्रीन", "गरीन"],
  yellow: ["येलो", "यलो", "यैलो"],
  orange: ["ऑरेंज", "ओरेंज", "ऑरेन्ज", "आँरेंज"],
  pink: ["पिंक", "पिन्क"],
  purple: ["पर्पल", "परपल"],
  violet: ["वायलेट", "वॉयलेट"],
  white: ["व्हाइट", "वाइट", "वाईट"],
  black: ["ब्लैक", "ब्लेक"],
  brown: ["ब्राउन", "ब्राऊन"],
  apple: ["एप्पल", "ऐप्पल", "एपल"],
  ball: ["बॉल", "बोल"],
  cat: ["कैट", "केट"],
  dog: ["डॉग", "डोग"],
  fish: ["फिश", "फ़िश"],
  sun: ["सन"],
  moon: ["मून"],
  star: ["स्टार"],
  tree: ["ट्री"],
  umbrella: ["अम्ब्रेला", "अंब्रेला"],
  banana: ["बनाना"],
  mango: ["मैंगो", "मेंगो"],
  grapes: ["ग्रेप्स"],
  elephant: ["एलीफेंट", "एलिफेंट"],
  lion: ["लायन", "लॉयन"],
  duck: ["डक"],
  cow: ["काऊ", "काउ"],
  car: ["कार"],
  bus: ["बस"],
  book: ["बुक"],
  pen: ["पेन"],
  cup: ["कप"],
  shoe: ["शू", "शूज"],
  hat: ["हैट", "हेट"],
  egg: ["एग"],
  kite: ["काइट", "काईट"],
  tiger: ["टाइगर", "टाईगर"],
  rabbit: ["रैबिट", "रेबिट"],
  parrot: ["पैरट", "पेरेट"],
  zebra: ["जेबरा", "ज़ेबरा"],
  mars: ["मार्स"],
  earth: ["अर्थ"],
  jupiter: ["जुपिटर", "ज्यूपिटर"],
  saturn: ["सैटर्न", "सेटर्न"],
  venus: ["वीनस"],
  mercury: ["मरकरी", "मर्करी"],
  water: ["वॉटर", "वाटर"],
  heart: ["हार्ट"],
  brain: ["ब्रेन"],
  lungs: ["लंग्स"],
  skin: ["स्किन"],
  oxygen: ["ऑक्सीजन", "ओक्सीजन"],
};

const stripEmoji = (s: string) =>
  s.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0E}\u{FE0F}\u{200D}]/gu, "").trim();

/** Builds closed-set Option[] aliases from any question's options & optionsEn arrays. */
export function buildVoiceOptions(options: string[], optionsEn?: string[]): Option[] {
  return options.map((raw, i) => {
    const hi = stripEmoji(raw);
    const en = optionsEn?.[i] ? stripEmoji(optionsEn[i]) : "";
    const aliases = new Set<string>([hi]);
    if (en) aliases.add(en);
    // Split bilingual "लाल (Red)" or "Kamal / Lotus" into individual aliases
    for (const part of `${hi} / ${en}`.split(/[\/()]+/)) {
      const t = part.trim();
      if (!t) continue;
      aliases.add(t);
      const low = t.toLowerCase();
      if (HINGLISH_DEVANAGARI_ALIASES[low]) {
        for (const dev of HINGLISH_DEVANAGARI_ALIASES[low]) aliases.add(dev);
      }
      if (NUMBER_ALIASES[t]) {
        for (const a of NUMBER_ALIASES[t]) aliases.add(a);
      }
    }
    if (NUMBER_ALIASES[hi]) {
      for (const a of NUMBER_ALIASES[hi]) aliases.add(a);
    }
    return { id: raw, aliases: [...aliases] };
  });
}
