import type { Board, BoardItem } from "@/components/BoardView";
import optionIconMapJson from "@/data/optionIconMap.json";

const OPTION_ICON_MAP = optionIconMapJson as Record<string, string>;

export interface BoardQuestionLike {
  id: number;
  category: string;
  prompt: string;
  promptEn?: string;
  options: string[];
  optionsEn?: string[];
  answer: string;
  colorSwatch?: string;
}

const stripEmoji = (t: string) =>
  String(t || "")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0E}\u{FE0F}\u{200D}]/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();

const COLOR_PAIR_MAP: Array<[RegExp, string]> = [
  [/लाल|\bred\b/i, "#ef4444"],
  [/नीला|\bblue\b/i, "#3b82f6"],
  [/हरा|\bgreen\b/i, "#22c55e"],
  [/पीला|\byellow\b/i, "#facc15"],
  [/नारंगी|\borange\b/i, "#f97316"],
  [/गुलाबी|\bpink\b/i, "#ec4899"],
  [/बैंगनी|\bpurple\b|\bviolet\b/i, "#9333ea"],
  [/सफ़ेद|सफेद|\bwhite\b/i, "#f8fafc"],
  [/काला|\bblack\b/i, "#1e293b"],
  [/भूरा|\bbrown\b/i, "#92400e"],
];

function findIconId(text: string): string | null {
  const clean = stripEmoji(text).toLowerCase();
  if (OPTION_ICON_MAP[clean]) return OPTION_ICON_MAP[clean];
  // Check substring match for short prompts (e.g. "दिन में आसमान का रंग" -> sky/cloud)
  if (/आसमान|\bsky\b/i.test(clean)) return "cloud";
  if (/बादल|\bcloud\b/i.test(clean)) return "cloud";
  if (/बारिश|\brain\b/i.test(clean)) return "cloud-with-rain";
  if (/इंद्रधनुष|\brainbow\b/i.test(clean)) return "rainbow";
  if (/रात|\bnight\b/i.test(clean)) return "night-with-stars";
  if (/हाथ|\bhand\b|उंगलिया/i.test(clean)) return "hand-with-fingers-splayed";
  if (/सूर्य|सूरज|\bsun\b/i.test(clean)) return "sun";
  if (/पौध|धूप|भोजन|photosynthesis/i.test(clean)) return "seedling";
  if (/पानी|उबलता|boil|water/i.test(clean)) return "thermometer";
  if (/हड्डि|bone/i.test(clean)) return "bone";
  if (/ग्रह|planet|लाल ग्रह/i.test(clean)) return "ringed-planet";
  if (/बतख|duck/i.test(clean)) return "duck";
  if (/कमल|lotus/i.test(clean)) return "lotus";
  if (/गमला|pot/i.test(clean)) return "potted-plant";
  if (/रोशनी|light/i.test(clean)) return "light-bulb";
  if (/हवा|air|साँस|breath/i.test(clean)) return "wind-face";
  return null;
}

function findSwatchHex(text: string): string | null {
  for (const [re, hex] of COLOR_PAIR_MAP) {
    if (re.test(text)) return hex;
  }
  return null;
}

function shortAnswer(q: BoardQuestionLike, lang: "hi" | "en"): string {
  const ansIdx = q.options.indexOf(q.answer);
  const raw = lang === "en" && ansIdx >= 0 && q.optionsEn?.[ansIdx] ? q.optionsEn[ansIdx] : q.answer;
  return stripEmoji(raw);
}

/**
 * Deterministic, spoiler-free Board builder for all 276 questions (10 categories/templates).
 * Easy Math with active 3D tally sticks should mount CountingBoard3D instead of BoardView.
 */
export function buildBoardForQuestion(q: BoardQuestionLike, lang: "hi" | "en"): Board {
  const ansText = shortAnswer(q, lang);
  const ansIdx = q.options.indexOf(q.answer);
  const ansIconId =
    findIconId(q.answer) ?? (ansIdx >= 0 && q.optionsEn?.[ansIdx] ? findIconId(q.optionsEn[ansIdx]) : null);
  const ansSwatch = findSwatchHex(q.answer);

  // 1. Colors Easy (colorSwatch present — never spoil the color name!)
  if (q.category === "colors" && q.colorSwatch) {
    const before: BoardItem[] = [
      { kind: "text", zone: "title", text: lang === "en" ? "Which color?" : "कौन सा रंग?" },
      { kind: "swatch", zone: "main", color: q.colorSwatch },
      { kind: "text", zone: "note", text: lang === "en" ? "Look carefully!" : "ध्यान से देखो!" },
    ];
    return {
      before,
      explain: [
        ...before.slice(0, 2),
        { kind: "text", zone: "note", text: lang === "en" ? "Try again!" : "फिर से देखो!" },
      ],
      reveal: [
        { kind: "text", zone: "title", text: lang === "en" ? "Great job!" : "शाबाश!" },
        { kind: "swatch", zone: "main", color: q.colorSwatch },
        { kind: "text", zone: "badge", text: ansText, bg: "#059669" },
      ],
    };
  }

  // 2. Colors Hard (mixing two colors -> show the 2 input swatches, NOT the result!)
  if (q.category === "colors") {
    const foundHexes: string[] = [];
    for (const [re, hex] of COLOR_PAIR_MAP) {
      if (re.test(q.prompt) && !foundHexes.includes(hex)) foundHexes.push(hex);
    }
    const [c1, c2] = foundHexes;
    const before: BoardItem[] = [
      { kind: "text", zone: "title", text: lang === "en" ? "Color Mixing" : "रंग मिलाओ" },
      ...(c1 && c2
        ? [
            { kind: "swatch" as const, zone: "main" as const, color: c1 },
            { kind: "text" as const, zone: "main" as const, text: "+" },
            { kind: "swatch" as const, zone: "main" as const, color: c2 },
            { kind: "text" as const, zone: "main" as const, text: "= ?" },
          ]
        : [{ kind: "text" as const, zone: "main" as const, text: "? + ? = ?" }]),
    ];
    return {
      before,
      explain: [
        ...before,
        { kind: "text", zone: "note", text: lang === "en" ? "Mix them!" : "दोनों मिलाकर सोचो!" },
      ],
      reveal: [
        { kind: "text", zone: "title", text: lang === "en" ? "Result!" : "नया रंग!" },
        ...(c1 && c2
          ? [
              { kind: "swatch" as const, zone: "main" as const, color: c1 },
              { kind: "text" as const, zone: "main" as const, text: "+" },
              { kind: "swatch" as const, zone: "main" as const, color: c2 },
              { kind: "text" as const, zone: "main" as const, text: "=" },
              ...(ansSwatch ? [{ kind: "swatch" as const, zone: "main" as const, color: ansSwatch }] : []),
            ]
          : []),
        { kind: "text", zone: "badge", text: ansText, bg: "#059669" },
      ],
    };
  }

  // 3. Math (+, -, ×, ÷) — equation only, never spoil answer!
  if (q.category === "math") {
    const eq = q.prompt.replace("= ?", "").trim();
    return {
      before: [
        { kind: "text", zone: "title", text: lang === "en" ? "Solve" : "हल करो" },
        { kind: "text", zone: "main", text: `${eq} = ?` },
      ],
      explain: [
        { kind: "text", zone: "title", text: lang === "en" ? "Think!" : "ध्यान से गिनो!" },
        { kind: "text", zone: "main", text: `${eq} = ?` },
        { kind: "text", zone: "note", text: lang === "en" ? "Step by step" : "धीरे-धीरे सोचो" },
      ],
      reveal: [
        { kind: "text", zone: "title", text: lang === "en" ? "Solved!" : "बिल्कुल सही!" },
        { kind: "text", zone: "main", text: `${eq} = ${ansText}` },
        { kind: "text", zone: "badge", text: `= ${ansText}`, bg: "#059669" },
      ],
    };
  }

  // 4. English / Hindi Sequence ("A, B, C के बाद क्या आता है?" or "अ, आ, इ के बाद क्या आता है?")
  if ((q.category === "english" || q.category === "hindi") && q.prompt.includes("बाद")) {
    const seqPart = q.prompt.split("के बाद")[0].trim();
    return {
      before: [
        { kind: "text", zone: "title", text: lang === "en" ? "What comes next?" : "आगे क्या आएगा?" },
        { kind: "text", zone: "main", text: `${seqPart}, ?` },
      ],
      explain: [
        { kind: "text", zone: "title", text: lang === "en" ? "Say it aloud" : "बोलकर देखो" },
        { kind: "text", zone: "main", text: `${seqPart}, ?` },
      ],
      reveal: [
        { kind: "text", zone: "title", text: lang === "en" ? "Complete!" : "शाबाश!" },
        { kind: "text", zone: "main", text: `${seqPart}, ${ansText}` },
        { kind: "text", zone: "badge", text: ansText, bg: "#059669" },
      ],
    };
  }

  // 5. English Phonics ("A for ... ?") & Hindi Letter-Word ("क से क्या होता है?")
  const enPhonics = q.category === "english" ? q.prompt.match(/^([A-Z])\s+for/i) : null;
  const hiLetter = q.category === "hindi" ? q.prompt.match(/^([^\s]+)\s+से\s+क्या/) : null;
  if (enPhonics || hiLetter) {
    const letter = enPhonics ? enPhonics[1].toUpperCase() : hiLetter![1];
    return {
      before: [
        { kind: "text", zone: "title", text: lang === "en" ? "Letter Match" : "अक्षर पहचानो" },
        { kind: "text", zone: "main", text: enPhonics ? `${letter}  →  ?` : `${letter} से ?` },
      ],
      explain: [
        { kind: "text", zone: "title", text: lang === "en" ? "Listen to sound" : "आवाज़ सुनो" },
        { kind: "text", zone: "main", text: enPhonics ? `${letter}  →  ?` : `${letter} से ?` },
      ],
      reveal: [
        { kind: "text", zone: "title", text: enPhonics ? `${letter} for ${ansText}` : `${letter} से ${ansText}` },
        ...(ansIconId
          ? [{ kind: "icon" as const, zone: "main" as const, iconId: ansIconId }]
          : [{ kind: "text" as const, zone: "main" as const, text: ansText }]),
        { kind: "text", zone: "badge", text: ansText, bg: "#059669" },
      ],
    };
  }

  // 6. General Science / Hard English / Hard Hindi (show neutral topic icon ONLY if it doesn't match the answer icon!)
  const promptIconId = findIconId(q.prompt);
  const safePromptIcon = promptIconId && promptIconId !== ansIconId ? promptIconId : null;
  const topicLabel =
    q.category === "science"
      ? lang === "en" ? "Science" : "विज्ञान"
      : q.category === "hindi"
        ? lang === "en" ? "Hindi" : "हिंदी"
        : lang === "en" ? "English" : "अंग्रेज़ी";

  return {
    before: [
      { kind: "text", zone: "title", text: topicLabel },
      ...(safePromptIcon
        ? [{ kind: "icon" as const, zone: "main" as const, iconId: safePromptIcon }]
        : [{ kind: "text" as const, zone: "main" as const, text: "?" }]),
      { kind: "text", zone: "note", text: lang === "en" ? "Pick the right card!" : "सही जवाब चुनो!" },
    ],
    explain: [
      { kind: "text", zone: "title", text: topicLabel },
      ...(safePromptIcon
        ? [{ kind: "icon" as const, zone: "main" as const, iconId: safePromptIcon }]
        : [{ kind: "text" as const, zone: "main" as const, text: "?" }]),
      { kind: "text", zone: "note", text: lang === "en" ? "Try once more!" : "फिर से कोशिश करो!" },
    ],
    reveal: [
      { kind: "text", zone: "title", text: lang === "en" ? "Answer!" : "सही जवाब!" },
      ...(ansSwatch
        ? [{ kind: "swatch" as const, zone: "main" as const, color: ansSwatch, label: ansText }]
        : ansIconId
          ? [{ kind: "icon" as const, zone: "main" as const, iconId: ansIconId }]
          : [{ kind: "text" as const, zone: "main" as const, text: ansText }]),
      { kind: "text", zone: "badge", text: ansText, bg: "#059669" },
    ],
  };
}
