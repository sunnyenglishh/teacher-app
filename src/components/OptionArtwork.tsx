"use client";

import { Sparkles } from "lucide-react";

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

  // 14. Color Swatch Circle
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

  // 15. Clean Lucide Sparkles badge (never renders a broken OS glyph!)
  return (
    <span
      style={{ width: size * 0.86, height: size * 0.86 }}
      className="inline-flex items-center justify-center rounded-2xl bg-white/18"
    >
      <Sparkles className="h-5 w-5 text-amber-200" aria-hidden="true" />
    </span>
  );
}
