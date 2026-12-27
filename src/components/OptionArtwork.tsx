"use client";

import optionIconsJson from "@/data/optionIcons.json";
import optionIconMapJson from "@/data/optionIconMap.json";

const OPTION_ICONS = optionIconsJson as Record<string, { w: number; h: number; b: string }>;
const OPTION_ICON_MAP = optionIconMapJson as Record<string, string>;

const COLOR_ONLY_RE =
  /^(लाल|नीला|हरा|पीला|नारंगी|गुलाबी|बैंगनी|सफ़ेद|सफेद|काला|भूरा)(\s*\([A-Za-z]+\))?$/i;

/** Removes raw Unicode emojis & variation selectors so zero missing-font boxes (▯) ever appear. */
export function stripOptionEmoji(text: string): string {
  return text
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0E}\u{FE0F}\u{200D}]/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** Playful 2-second alive reaction spec when a child taps a wrong picture card under Meethi Madam. */
export function getAliveWrongReaction(
  wrongOpt: string,
  lang: "hi" | "en"
): { soundTag: string; line: string } {
  const clean = stripOptionEmoji(wrongOpt);
  const lower = clean.toLowerCase();
  if (clean.includes("घड़ी") || lower.includes("watch") || lower.includes("clock")) {
    return {
      soundTag: lang === "en" ? "Tick-Tock!" : "टिक-टिक!",
      line:
        lang === "en"
          ? "Hehe! That's a Clock! Tick-tock! Now find the right one!"
          : "अरे! यह तो घड़ी है। घ से घड़ी! अब सही चीज़ ढूँढो!",
    };
  }
  if (clean.includes("चश्मा") || lower.includes("glass")) {
    return {
      soundTag: lang === "en" ? "Peek-a-boo!" : "झिलमिल!",
      line:
        lang === "en"
          ? "Hehe! Those are Glasses! Now find the right picture!"
          : "अरे! यह तो चश्मा है। च से चश्मा! अब सही चीज़ ढूँढो!",
    };
  }
  if (clean.includes("छाता") || lower.includes("umbrella")) {
    return {
      soundTag: lang === "en" ? "Pop!" : "छप-छप!",
      line:
        lang === "en"
          ? "Hehe! That's an Umbrella! Now find the right one!"
          : "अरे! यह तो छाता है। छ से छाता! अब सही चीज़ ढूँढो!",
    };
  }
  if (clean.includes("गमला") || lower.includes("pot")) {
    return {
      soundTag: lang === "en" ? "Bloom!" : "खिल गया!",
      line:
        lang === "en"
          ? "That's a Flowerpot! Now let's look carefully!"
          : "अरे! यह तो गमला है। ग से गमला! अब सही चीज़ ढूँढो!",
    };
  }
  return {
    soundTag: lang === "en" ? "Boing!" : "अरे!",
    line:
      lang === "en"
        ? `Hehe! That's ${clean}! Now tap the glowing answer!`
        : `अरे! यह तो ${clean} है! अब चमकती सही चीज़ ढूँढो!`,
  };
}

const COLOR_HEX_MAP: Array<[RegExp, string]> = [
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

/**
 * Semantic dynamic tile colors so "पानी (Water)" is always blue, "मंगल (Mars)" / "खून" is red,
 * "पेड़ / हरा" is green, "सूर्य / ध्रुव तारा" is golden amber, etc.
 */
export function getSemanticOptionTileClass(optionText: string, fallbackClass: string): string {
  const clean = stripOptionEmoji(optionText);
  if (/पानी|नीर|water|बर्फ़|ice|वाष्पीकरण|बारिश|rain|समुद्र|मछली|fish|पृथ्वी|earth|आसमान|नभ|गगन|हवा|पवन|air|ऑक्सीजन|नीला|blue/i.test(clean)) {
    return "bg-gradient-to-b from-sky-500 to-blue-600 [--toy-shadow:#1e40af] text-white";
  }
  if (/पेड़|पौधा|पत्ती|जंगल|tree|plant|leaf|प्रकाश संश्लेषण|इमली|अंगूर|grapes|हरा|green|पाचन|श्वसन/i.test(clean)) {
    return "bg-gradient-to-b from-emerald-500 to-green-600 [--toy-shadow:#15803d] text-white";
  }
  if (/मंगल|mars|खून|blood|हृदय|heart|आग|अग्नि|अनल|fire|सेब|apple|टमाटर|tomato|अनार|लाल|red|100°C|200°C/i.test(clean)) {
    return "bg-gradient-to-b from-rose-500 to-red-600 [--toy-shadow:#9f1239] text-white";
  }
  if (/सूर्य|सूरज|sun|ध्रुव तारा|तारा|star|आम|mango|केला|banana|संतरा|orange|चाँद|moon|पीला|yellow|दिनकर|विटामिन/i.test(clean)) {
    return "bg-gradient-to-b from-amber-400 to-orange-500 [--toy-shadow:#b45309] text-slate-950";
  }
  if (/शनि|saturn|बृहस्पति|jupiter|बुध|mercury|शुक्र|venus|बैंगनी|purple|violet|रात|night|मस्तिष्क|brain|गुरुत्वाकर्षण|चुंबकत्व/i.test(clean)) {
    return "bg-gradient-to-b from-violet-500 to-purple-600 [--toy-shadow:#5b21b6] text-white";
  }
  return fallbackClass;
}

/**
 * Crisp local inline SVG illustrations for kids' picture cards (ZERO OS-dependent emoji boxes!).
 */
export function OptionArtwork({
  label,
  size = 44,
}: {
  label: string;
  size?: number;
}) {
  const clean = stripOptionEmoji(label);
  const lower = clean.toLowerCase();

  // 1. Pure number badge (Math)
  if (/^\d+$/.test(clean)) {
    return (
      <span
        style={{ width: size, height: size }}
        className="inline-flex items-center justify-center rounded-2xl bg-white/20 text-2xl font-black tracking-tight shadow-inner"
      >
        {clean}
      </span>
    );
  }

  // 1b. Pure color swatch circle (Colors questions)
  if (COLOR_ONLY_RE.test(clean)) {
    for (const [re, hex] of COLOR_HEX_MAP) {
      if (re.test(clean)) {
        return (
          <span
            style={{ width: size * 0.86, height: size * 0.86, backgroundColor: hex }}
            className="inline-block rounded-full border-4 border-white/90 shadow-md"
          />
        );
      }
    }
  }

  // 1c. Single alphabet letter badge (English / Hindi sequence questions)
  if (Array.from(clean).length === 1) {
    return (
      <span
        style={{ width: size * 0.88, height: size * 0.88 }}
        className="inline-flex items-center justify-center rounded-2xl border-2 border-white/35 bg-white/20 text-xl font-black tracking-tight shadow-inner"
      >
        {clean}
      </span>
    );
  }

  // 1d. Uniform MIT-licensed Microsoft Fluent Emoji Flat SVG bundle (100% offline, zero OS glyph gaps!)
  const fluentId = OPTION_ICON_MAP[lower];
  const fluentSvg = fluentId ? OPTION_ICONS[fluentId] : undefined;
  if (fluentSvg) {
    return (
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${fluentSvg.w} ${fluentSvg.h}`}
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: fluentSvg.b }}
      />
    );
  }

  // 2. Flowerpot (गमला) — replaces the Windows missing-glyph potted-plant emoji!
  if (clean.includes("गमला") || lower.includes("pot") || lower.includes("plant")) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M18 34h28l-4 22a3 3 0 0 1-3 2H25a3 3 0 0 1-3-2l-4-22Z" fill="#d97706" stroke="#92400e" strokeWidth="2.5" />
        <rect x="15" y="29" width="34" height="7" rx="3" fill="#f59e0b" stroke="#92400e" strokeWidth="2.5" />
        <path d="M32 29V16" stroke="#15803d" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M32 23c-7 0-12-4-12-10 7 0 12 4 12 10Z" fill="#22c55e" stroke="#15803d" strokeWidth="2" />
        <path d="M32 21c7 0 12-4 12-10-7 0-12 4-12 10Z" fill="#4ade80" stroke="#15803d" strokeWidth="2" />
        <circle cx="32" cy="11" r="5" fill="#f472b6" />
        <circle cx="32" cy="11" r="2.2" fill="#fde047" />
      </svg>
    );
  }

  // 3. Alarm Clock / Watch (घड़ी)
  if (clean.includes("घड़ी") || lower.includes("clock") || lower.includes("watch")) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="17" cy="17" r="7" fill="#f59e0b" stroke="#92400e" strokeWidth="2.5" />
        <circle cx="47" cy="17" r="7" fill="#f59e0b" stroke="#92400e" strokeWidth="2.5" />
        <path d="M20 51l-4 6M44 51l4 6" stroke="#92400e" strokeWidth="4" strokeLinecap="round" />
        <circle cx="32" cy="35" r="20" fill="#fef3c7" stroke="#dc2626" strokeWidth="4.5" />
        <path d="M32 35V23M32 35l9 5" stroke="#1e293b" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="32" cy="35" r="3" fill="#dc2626" />
      </svg>
    );
  }

  // 4. Glasses (चश्मा)
  if (clean.includes("चश्मा") || lower.includes("glass")) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="19" cy="35" r="12" fill="#bae6fd" stroke="#1e293b" strokeWidth="4" />
        <circle cx="45" cy="35" r="12" fill="#bae6fd" stroke="#1e293b" strokeWidth="4" />
        <path d="M31 34c1-2 2-2 2 0" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
        <path d="M7 33l4-10M57 33l-4-10" stroke="#1e293b" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M14 31l4-4M40 31l4-4" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  // 5. Umbrella (छाता)
  if (clean.includes("छाता") || lower.includes("umbrella")) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M10 34C10 20 20 12 32 12s22 8 22 22H10Z" fill="#ec4899" stroke="#9d174d" strokeWidth="2.5" />
        <path d="M22 34c0-12 4.5-22 10-22s10 10 10 22H22Z" fill="#fde047" />
        <path d="M32 10v40a5 5 0 0 1-10 0" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    );
  }

  // 6. Lotus / Rose / Flower (कमल / गुलाब)
  if (clean.includes("कमल") || clean.includes("गुलाब") || lower.includes("lotus") || lower.includes("rose") || lower.includes("flower")) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <ellipse cx="32" cy="48" rx="22" ry="7" fill="#22c55e" />
        <path d="M32 14c8 8 10 20 0 30-10-10-8-22 0-30Z" fill="#f472b6" stroke="#be185d" strokeWidth="2" />
        <path d="M22 22c-10 4-12 16 4 22-4-8-2-16-4-22Z" fill="#f9a8d4" stroke="#be185d" strokeWidth="2" />
        <path d="M42 22c10 4 12 16-4 22 4-8 2-16 4-22Z" fill="#f9a8d4" stroke="#be185d" strokeWidth="2" />
        <circle cx="32" cy="36" r="4" fill="#fde047" />
      </svg>
    );
  }

  // 7. Apple / Pomegranate / Fruit / Tomato (सेब / अनार / फल / टमाटर)
  if (
    clean.includes("सेब") || clean.includes("अनार") || clean.includes("फल") || clean.includes("टमाटर") ||
    lower.includes("apple") || lower.includes("fruit") || lower.includes("tomato")
  ) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M32 20c-12-3-20 7-19 20 1 11 8 18 15 17 2 0 4-1 4-1s2 1 4 1c7 1 14-6 15-17 1-13-7-23-19-20Z" fill="#ef4444" stroke="#991b1b" strokeWidth="2.5" />
        <path d="M32 20c1-6 4-10 8-11" stroke="#78350f" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M33 15c6-5 12-4 13 1-5 3-10 2-13-1Z" fill="#22c55e" />
        <ellipse cx="23" cy="30" rx="3.5" ry="6" fill="#fca5a5" opacity="0.65" />
      </svg>
    );
  }

  // 8. Mango (आम)
  if (clean.includes("आम") || lower.includes("mango")) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M39 14c10 4 14 18 8 30-5 10-18 14-27 8-7-5-4-17 2-26 5-7 11-14 17-12Z" fill="#facc15" stroke="#ca8a04" strokeWidth="2.5" />
        <path d="M39 14c2-4 5-6 8-6" stroke="#78350f" strokeWidth="3" strokeLinecap="round" />
        <path d="M38 14c-6-5-12-3-13 2 5 2 10 1 13-2Z" fill="#22c55e" />
      </svg>
    );
  }

  // 9. Fish (मछली)
  if (clean.includes("मछली") || lower.includes("fish")) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M16 32L6 20v24l10-12Z" fill="#0284c7" />
        <ellipse cx="36" cy="32" rx="20" ry="13" fill="#38bdf8" stroke="#0369a1" strokeWidth="2.5" />
        <circle cx="46" cy="29" r="3" fill="#0f172a" />
        <circle cx="47" cy="28" r="1" fill="#ffffff" />
        <path d="M32 22c-3 6-3 14 0 20" stroke="#bae6fd" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  // 10. House (घर)
  if (clean.includes("घर") || lower.includes("house") || lower.includes("home")) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M10 31L32 12l22 19H10Z" fill="#ef4444" stroke="#991b1b" strokeWidth="2.5" />
        <rect x="16" y="31" width="32" height="24" rx="2" fill="#fef3c7" stroke="#b45309" strokeWidth="2.5" />
        <rect x="27" y="40" width="10" height="15" rx="2" fill="#92400e" />
      </svg>
    );
  }

  // 11. Sun / Moon (सूरज / चाँद)
  if (clean.includes("सूरज") || lower.includes("sun")) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="14" fill="#fde047" stroke="#eab308" strokeWidth="3" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <line
            key={deg}
            x1="32"
            y1="8"
            x2="32"
            y2="14"
            stroke="#facc15"
            strokeWidth="3.5"
            strokeLinecap="round"
            transform={`rotate(${deg} 32 32)`}
          />
        ))}
      </svg>
    );
  }
  if (clean.includes("चाँद") || clean.includes("चंदा") || lower.includes("moon")) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M42 14a18 18 0 1 0 10 32 15 15 0 1 1-10-32Z" fill="#fef08a" stroke="#eab308" strokeWidth="2.5" />
      </svg>
    );
  }

  // 12. Kite (पतंग)
  if (clean.includes("पतंग") || lower.includes("kite")) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M32 8l18 20-18 22-18-22L32 8Z" fill="#f43f5e" stroke="#9f1239" strokeWidth="2.5" />
        <path d="M32 8v42M14 28h36" stroke="#fde047" strokeWidth="2.5" />
        <path d="M32 50c4 4-4 8 2 10" stroke="#fde047" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  // 13. Laddoo (लड्डू)
  if (clean.includes("लड्डू") || lower.includes("laddoo")) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="34" r="18" fill="#fbbf24" stroke="#b45309" strokeWidth="2.5" />
        <circle cx="26" cy="29" r="2.2" fill="#f59e0b" />
        <circle cx="37" cy="28" r="2.2" fill="#f59e0b" />
        <circle cx="31" cy="39" r="2.2" fill="#f59e0b" />
        <circle cx="39" cy="38" r="2.2" fill="#f59e0b" />
      </svg>
    );
  }

  // 14. Star (ध्रुव तारा / तारे / Star)
  if (clean.includes("तारा") || clean.includes("तारे") || lower.includes("star")) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <polygon points="32,8 39,24 56,25 43,36 47,53 32,44 17,53 21,36 8,25 25,24" fill="#fde047" stroke="#ca8a04" strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
    );
  }

  // 15. Planets (मंगल / पृथ्वी / शनि / बृहस्पति / शुक्र / बुध)
  if (/मंगल|mars/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="20" fill="#ef4444" stroke="#991b1b" strokeWidth="2.5" />
        <circle cx="24" cy="26" r="4" fill="#fca5a5" opacity="0.6" />
        <circle cx="39" cy="37" r="5" fill="#b91c1c" opacity="0.55" />
      </svg>
    );
  }
  if (/पृथ्वी|earth|धरा/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="20" fill="#38bdf8" stroke="#0369a1" strokeWidth="2.5" />
        <path d="M22 22c5 1 8 5 6 10-2 4-7 4-9 1-2-4-1-9 3-11ZM38 26c5-2 10 2 9 8-1 5-6 9-10 6-3-2-3-11 1-14Z" fill="#22c55e" />
      </svg>
    );
  }
  if (/शनि|saturn|बृहस्पति|jupiter|बुध|mercury|शुक्र|venus/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <ellipse cx="32" cy="34" rx="26" ry="8" stroke="#fde047" strokeWidth="4" fill="none" transform="rotate(-18 32 34)" />
        <circle cx="32" cy="32" r="14" fill="#f59e0b" stroke="#b45309" strokeWidth="2.5" />
      </svg>
    );
  }

  // 16. Water / Ice / Rain / Air / Clouds (पानी / बर्फ़ / बारिश / बादल / हवा)
  if (/पानी|नीर|water|वाष्पीकरण|बारिश|rain|खून|blood/i.test(clean)) {
    const isBlood = /खून|blood/i.test(clean);
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M32 10C32 10 15 29 15 41a17 17 0 0 0 34 0C49 29 32 10 32 10Z" fill={isBlood ? "#ef4444" : "#38bdf8"} stroke={isBlood ? "#991b1b" : "#0369a1"} strokeWidth="2.5" />
        <path d="M24 39a8 8 0 0 0 6 8" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
      </svg>
    );
  }
  if (/बादल|आसमान|गगन|नभ|हवा|पवन|air|cloud|ऑक्सीजन|कार्बन|नाइट्रोजन|हीलियम/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M18 46h28a10 10 0 0 0 2-19.8A14 14 0 0 0 21 23a11 11 0 0 0-3 23Z" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2.5" />
      </svg>
    );
  }

  // 17. Tree / Leaf / Science Photosynthesis (पेड़ / प्रकाश संश्लेषण / इमली)
  if (/पेड़|tree|प्रकाश संश्लेषण|जंगल|इमली|अंगूर|grapes/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="28" y="38" width="8" height="18" rx="2" fill="#92400e" />
        <circle cx="32" cy="26" r="16" fill="#22c55e" stroke="#15803d" strokeWidth="2.5" />
        <circle cx="22" cy="30" r="10" fill="#4ade80" />
        <circle cx="42" cy="30" r="10" fill="#4ade80" />
      </svg>
    );
  }

  // 18. Heart / Fire / Mountain / Book / Rainbow
  if (/हृदय|heart/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M32 52S12 39 12 24a11 11 0 0 1 20-6 11 11 0 0 1 20 6c0 15-20 28-20 28Z" fill="#f43f5e" stroke="#9f1239" strokeWidth="2.5" />
      </svg>
    );
  }
  if (/आग|अग्नि|अनल|fire|°C/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M33 10c7 11 16 17 16 29a17 17 0 0 1-34 0c0-9 6-16 11-21 0 6 3 9 5 9 0-6 0-12 2-17Z" fill="#f97316" stroke="#c2410c" strokeWidth="2.5" />
        <path d="M32 32c4 5 7 9 7 14a7 7 0 0 1-14 0c0-5 3-9 7-14Z" fill="#fde047" />
      </svg>
    );
  }
  if (/पर्वत|एवरेस्ट|अरावली|विंध्याचल|नीलगिरि|mountain/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <polygon points="8,52 28,16 48,52" fill="#64748b" stroke="#334155" strokeWidth="2.5" />
        <polygon points="28,52 44,24 58,52" fill="#94a3b8" stroke="#334155" strokeWidth="2.5" />
        <polygon points="28,16 22,27 34,27" fill="#f8fafc" />
      </svg>
    );
  }
  if (/इंद्रधनुष|rainbow/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M10 46a22 22 0 0 1 44 0" stroke="#ef4444" strokeWidth="5" fill="none" />
        <path d="M15 46a17 17 0 0 1 34 0" stroke="#facc15" strokeWidth="5" fill="none" />
        <path d="M20 46a12 12 0 0 1 24 0" stroke="#22c55e" strokeWidth="5" fill="none" />
        <path d="M25 46a7 7 0 0 1 14 0" stroke="#3b82f6" strokeWidth="5" fill="none" />
      </svg>
    );
  }

  // 18b. Everyday Toddler Picture Cards (चम्मच, थर्मस, जूता, कप, गेंद, अंडा, तितली, झंडा, ताला, नाव/जहाज़, बस/वैन, बैग, घोंसला)
  if (/चम्मच|\bspoon\b/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <ellipse cx="32" cy="18" rx="9" ry="12" fill="#e2e8f0" stroke="#475569" strokeWidth="2.5" />
        <ellipse cx="30" cy="15" rx="3" ry="5" fill="#ffffff" opacity="0.7" />
        <rect x="29" y="29" width="6" height="27" rx="3" fill="#cbd5e1" stroke="#475569" strokeWidth="2.5" />
      </svg>
    );
  }
  if (/थर्मस|\bthermos\b|\bflask\b/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="23" y="8" width="18" height="8" rx="3" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2.2" />
        <rect x="20" y="16" width="24" height="40" rx="6" fill="#0ea5e9" stroke="#0369a1" strokeWidth="2.5" />
        <rect x="20" y="28" width="24" height="10" fill="#fde047" />
        <rect x="44" y="24" width="6" height="18" rx="3" fill="#334155" />
      </svg>
    );
  }
  if (/जूता|\bshoe\b|\bboot\b/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M12 24h14l6 12h16a8 8 0 0 1 8 8v4H10V26a2 2 0 0 1 2-2Z" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2.5" strokeLinejoin="round" />
        <rect x="10" y="45" width="46" height="6" rx="3" fill="#f8fafc" stroke="#334155" strokeWidth="2" />
        <line x1="28" y1="30" x2="36" y2="30" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (/\bकप\b|\bcup\b|\bmug\b|\bjug\b/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M44 26h6a6 6 0 0 1 0 12h-6" stroke="#f59e0b" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M16 20h28v22a10 10 0 0 1-10 10h-8a10 10 0 0 1-10-10V20Z" fill="#fef3c7" stroke="#b45309" strokeWidth="2.5" />
        <rect x="18" y="22" width="24" height="5" rx="2" fill="#92400e" />
      </svg>
    );
  }
  if (/गेंद|\bball\b/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="21" fill="#f97316" stroke="#9a3412" strokeWidth="2.5" />
        <path d="M11 32h42M32 11v42" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.85" />
        <circle cx="24" cy="22" r="4" fill="#fed7aa" opacity="0.7" />
      </svg>
    );
  }
  if (/अंडा|\begg\b/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M32 10c12 0 19 16 19 27a19 19 0 0 1-38 0c0-11 7-27 19-27Z" fill="#fefce8" stroke="#ca8a04" strokeWidth="2.5" />
        <ellipse cx="26" cy="28" rx="4" ry="7" fill="#ffffff" opacity="0.8" />
      </svg>
    );
  }
  if (/तितली|\bbutterfly\b/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <ellipse cx="20" cy="25" rx="12" ry="10" fill="#ec4899" stroke="#831843" strokeWidth="2.2" />
        <ellipse cx="44" cy="25" rx="12" ry="10" fill="#ec4899" stroke="#831843" strokeWidth="2.2" />
        <ellipse cx="22" cy="40" rx="9" ry="8" fill="#facc15" stroke="#a16207" strokeWidth="2.2" />
        <ellipse cx="42" cy="40" rx="9" ry="8" fill="#facc15" stroke="#a16207" strokeWidth="2.2" />
        <rect x="29" y="18" width="6" height="30" rx="3" fill="#1e293b" />
      </svg>
    );
  }
  if (/झंडा|\bflag\b/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="16" y="10" width="5" height="46" rx="2" fill="#78350f" />
        <rect x="21" y="12" width="32" height="9" fill="#f97316" />
        <rect x="21" y="21" width="32" height="9" fill="#ffffff" />
        <circle cx="37" cy="25.5" r="3.2" stroke="#1d4ed8" strokeWidth="1.8" fill="none" />
        <rect x="21" y="30" width="32" height="9" fill="#16a34a" />
      </svg>
    );
  }
  if (/ताला|\block\b/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M22 28v-6a10 10 0 0 1 20 0v6" stroke="#64748b" strokeWidth="5" fill="none" strokeLinecap="round" />
        <rect x="16" y="28" width="32" height="24" rx="5" fill="#f59e0b" stroke="#92400e" strokeWidth="2.5" />
        <circle cx="32" cy="39" r="3.5" fill="#1e293b" />
        <rect x="30.5" y="40" width="3" height="6" fill="#1e293b" />
      </svg>
    );
  }
  if (/जहाज़|नाव|\bship\b|\bboat\b/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <polygon points="32,12 32,38 50,38" fill="#fef3c7" stroke="#b45309" strokeWidth="2" />
        <path d="M10 38h44l-6 14H16L10 38Z" fill="#0284c7" stroke="#0c4a6e" strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
    );
  }
  if (/बस|वैन|\bbus\b|\bvan\b/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <rect x="10" y="18" width="44" height="26" rx="5" fill="#facc15" stroke="#a16207" strokeWidth="2.5" />
        <rect x="14" y="23" width="10" height="9" rx="2" fill="#bae6fd" stroke="#0369a1" strokeWidth="1.5" />
        <rect x="27" y="23" width="10" height="9" rx="2" fill="#bae6fd" stroke="#0369a1" strokeWidth="1.5" />
        <rect x="40" y="23" width="10" height="9" rx="2" fill="#bae6fd" stroke="#0369a1" strokeWidth="1.5" />
        <circle cx="20" cy="46" r="6" fill="#1e293b" stroke="#64748b" strokeWidth="2" />
        <circle cx="44" cy="46" r="6" fill="#1e293b" stroke="#64748b" strokeWidth="2" />
      </svg>
    );
  }
  if (/बैग|थैला|\bbag\b/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M24 22v-4a8 8 0 0 1 16 0v4" stroke="#7c3aed" strokeWidth="4" fill="none" />
        <rect x="14" y="22" width="36" height="30" rx="7" fill="#a78bfa" stroke="#4c1d95" strokeWidth="2.5" />
        <rect x="22" y="34" width="20" height="10" rx="3" fill="#ede9fe" stroke="#5b21b6" strokeWidth="2" />
      </svg>
    );
  }
  if (/घोंसला|\bnest\b/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <ellipse cx="26" cy="30" rx="6" ry="8" fill="#bae6fd" stroke="#0284c7" strokeWidth="2" />
        <ellipse cx="38" cy="30" rx="6" ry="8" fill="#bae6fd" stroke="#0284c7" strokeWidth="2" />
        <path d="M12 34h40c0 12-9 18-20 18S12 46 12 34Z" fill="#92400e" stroke="#451a03" strokeWidth="2.5" />
      </svg>
    );
  }
  if (/हाथी|\belephant\b/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="16" cy="30" r="10" fill="#64748b" />
        <circle cx="48" cy="30" r="10" fill="#64748b" />
        <circle cx="32" cy="30" r="16" fill="#94a3b8" stroke="#334155" strokeWidth="2.5" />
        <path d="M32 36v14a4 4 0 0 1-8 0" stroke="#94a3b8" strokeWidth="8" strokeLinecap="round" fill="none" />
        <circle cx="26" cy="26" r="2.5" fill="#0f172a" />
        <circle cx="38" cy="26" r="2.5" fill="#0f172a" />
      </svg>
    );
  }
  if (/शेर|\blion\b|\btiger\b/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="32" r="20" fill="#b45309" stroke="#78350f" strokeWidth="2.5" />
        <circle cx="32" cy="33" r="13" fill="#fbbf24" />
        <circle cx="27" cy="30" r="2.3" fill="#0f172a" />
        <circle cx="37" cy="30" r="2.3" fill="#0f172a" />
        <circle cx="32" cy="35" r="2.8" fill="#78350f" />
      </svg>
    );
  }
  if (/बिल्ली|\bcat\b/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <polygon points="16,28 20,12 29,22" fill="#f59e0b" stroke="#92400e" strokeWidth="2" />
        <polygon points="48,28 44,12 35,22" fill="#f59e0b" stroke="#92400e" strokeWidth="2" />
        <circle cx="32" cy="35" r="16" fill="#fcd34d" stroke="#92400e" strokeWidth="2.5" />
        <circle cx="26" cy="32" r="2.5" fill="#0f172a" />
        <circle cx="38" cy="32" r="2.5" fill="#0f172a" />
        <circle cx="32" cy="37" r="2.5" fill="#ec4899" />
      </svg>
    );
  }
  if (/कुत्ता|\bdog\b/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <ellipse cx="16" cy="34" rx="7" ry="12" fill="#78350f" />
        <ellipse cx="48" cy="34" rx="7" ry="12" fill="#78350f" />
        <circle cx="32" cy="32" r="16" fill="#d97706" stroke="#451a03" strokeWidth="2.5" />
        <circle cx="26" cy="29" r="2.5" fill="#0f172a" />
        <circle cx="38" cy="29" r="2.5" fill="#0f172a" />
        <ellipse cx="32" cy="36" rx="4" ry="3" fill="#1e293b" />
      </svg>
    );
  }
  if (/गाय|\bcow\b/i.test(clean)) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <circle cx="32" cy="30" r="16" fill="#f8fafc" stroke="#334155" strokeWidth="2.5" />
        <circle cx="24" cy="24" r="5" fill="#1e293b" />
        <ellipse cx="32" cy="39" rx="11" ry="7" fill="#fbcfe8" stroke="#be185d" strokeWidth="2" />
        <circle cx="26" cy="28" r="2.3" fill="#0f172a" />
        <circle cx="38" cy="28" r="2.3" fill="#0f172a" />
      </svg>
    );
  }

  // 19. Color Swatch Circle
  for (const [re, hex] of COLOR_HEX_MAP) {
    if (re.test(clean)) {
      return (
        <span
          style={{ width: size * 0.86, height: size * 0.86, backgroundColor: hex }}
          className="inline-block rounded-full border-4 border-white/90 shadow-md"
        />
      );
    }
  }

  // 20. Clean Letter / Word Typographic Badge (replaces generic Sparkles for grammar/vocab options!)
  const firstGlyph = Array.from(clean)[0] || "★";
  return (
    <span
      style={{ width: size * 0.88, height: size * 0.88 }}
      className="inline-flex items-center justify-center rounded-2xl border-2 border-white/35 bg-white/20 text-xl font-black tracking-tight shadow-inner"
    >
      {firstGlyph}
    </span>
  );
}
