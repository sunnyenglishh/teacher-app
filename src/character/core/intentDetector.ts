import type { BaseClipName, ConversationIntent, EmotionName } from "./types";

/**
 * Lightweight dialogue-meaning intent detector driving conversation-synced
 * gestures, head nods, eye contact, and facial expressions — without triggering
 * robotic gestures on every single word.
 */
export function detectConversationIntent(params: {
  clip: BaseClipName;
  emotion: EmotionName;
  subtitle: string;
  isSpeaking: boolean;
  isListening?: boolean;
}): ConversationIntent {
  const { clip, emotion, subtitle, isSpeaking, isListening } = params;

  if (clip === "sneeze") return "sneeze";
  if (isListening && !isSpeaking) return "listening";
  if (clip === "counting") return "count";
  if (clip === "celebrate" || clip === "happy_jump") return "praise";
  if (clip === "angry" || clip === "facepalm") return "wrong_comedy";

  const text = subtitle || "";

  if (
    /नमस्ते|hello|hi |क्लास शुरू|शुरू करते|स्वागत/i.test(text)
  ) {
    return "greeting";
  }
  if (
    /कल आना|अलविदा|बाय|फिर खेलें|चैंपियन बन गए|पूरा हुआ/i.test(text)
  ) {
    return "farewell";
  }
  if (
    /शाबाश|कमाल|सही जवाब|सही है|बढ़िया|वाह/i.test(text)
  ) {
    return "praise";
  }
  if (
    /अरे|बाप रे|गलत|धड़ाम|चक्कर|चौंक|फिर से|नहीं/i.test(text)
  ) {
    return "wrong_comedy";
  }
  if (
    emotion === "thinking" ||
    /सोचो|बताओ|कितने|कौन|क्या|\?/.test(text)
  ) {
    return isSpeaking ? "question" : "thinking";
  }
  if (isSpeaking) return "explain";
  return "idle";
}
