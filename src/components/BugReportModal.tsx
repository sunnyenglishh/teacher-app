"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Send, ShieldCheck, Wrench, X } from "lucide-react";
import {
  submitBugReport,
  type BugReportCategory,
} from "@/lib/backendClient";

export interface BugReportModalProps {
  open: boolean;
  lang: "hi" | "en";
  teacher?: string;
  questionId?: string | number | null;
  screen?: string;
  appVersion?: string;
  onClose: () => void;
}

const CATEGORIES: Array<{
  id: BugReportCategory;
  emoji: string;
  labelHi: string;
  labelEn: string;
}> = [
  { id: "audio", emoji: "🔊", labelHi: "ऑडियो / आवाज़", labelEn: "Audio / Voice" },
  { id: "3d", emoji: "🦁", labelHi: "3D टीचर", labelEn: "3D Teacher" },
  { id: "question", emoji: "❓", labelHi: "सवाल गलत है", labelEn: "Wrong Question" },
  { id: "slate", emoji: "✍️", labelHi: "सुलेख स्लेट", labelEn: "Writing Slate" },
  { id: "other", emoji: "🛠️", labelHi: "अन्य", labelEn: "Other" },
];

export function BugReportModal(props: BugReportModalProps) {
  if (!props.open) return null;
  return <BugReportModalContent {...props} />;
}

function BugReportModalContent({
  lang,
  teacher,
  questionId,
  screen,
  appVersion = "0.1.0",
  onClose,
}: BugReportModalProps) {
  const [category, setCategory] = useState<BugReportCategory>("audio");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedState, setSubmittedState] = useState<{
    synced: boolean;
  } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 2) {
      setError(
        lang === "hi"
          ? "कृपया समस्या के बारे में कम से कम 2 अक्षर लिखें।"
          : "Please write a short note describing the issue."
      );
      return;
    }
    setSubmitting(true);
    setError(null);
    const res = await submitBugReport({
      category,
      message: trimmed,
      teacher,
      lang,
      questionId: questionId ?? null,
      screen,
      appVersion,
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(
        res.error ||
          (lang === "hi" ? "रिपोर्ट भेजने में समस्या आई।" : "Could not submit report.")
      );
      return;
    }
    setSubmittedState({ synced: res.synced });
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={lang === "hi" ? "बग रिपोर्ट और सहायता" : "Bug Report & Support"}
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-white/15 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
              <Wrench className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-extrabold leading-tight text-amber-100">
                {lang === "hi" ? "बग रिपोर्ट / सहायता" : "Bug Report & Support"}
              </h2>
              <p className="text-xs font-medium text-slate-400">
                {lang === "hi"
                  ? "ऐप को बेहतर बनाने में मदद करें"
                  : "Help us fix any issue quickly"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === "hi" ? "बंद करें" : "Close"}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        {submittedState ? (
          <div className="flex flex-col items-center gap-4 px-5 py-8 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
              <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-lg font-black text-white">
                {lang === "hi" ? "धन्यवाद! रिपोर्ट मिल गई" : "Thank you! Report received"}
              </h3>
              <p className="mt-1.5 text-xs font-medium leading-relaxed text-slate-300">
                {submittedState.synced
                  ? lang === "hi"
                    ? "आपकी रिपोर्ट हमारी टीम को भेज दी गई है। हम इसे जल्द ठीक करेंगे!"
                    : "Your report has been sent to our team. We will look into it soon!"
                  : lang === "hi"
                    ? "आपकी रिपोर्ट इस डिवाइस पर सुरक्षित सेव हो गई है और ऑनलाइन होते ही भेज दी जाएगी।"
                    : "Saved safely on this device — it will sync automatically when online."}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 min-h-11 rounded-2xl bg-emerald-500 px-6 text-sm font-black text-slate-950 hover:bg-emerald-400 cursor-pointer"
            >
              {lang === "hi" ? "ठीक है" : "Done"}
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-3.5 overflow-y-auto px-4 py-4 sm:px-5">
            {/* Category Chips */}
            <div>
              <p className="mb-2 text-xs font-extrabold text-slate-200">
                {lang === "hi" ? "समस्या किस बारे में है?" : "What is the issue about?"}
              </p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={lang === "hi" ? "समस्या श्रेणी" : "Issue category"}>
                {CATEGORIES.map((cat) => {
                  const selected = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setCategory(cat.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-2 text-xs font-bold transition cursor-pointer ${
                        selected
                          ? "border-amber-400 bg-amber-400/15 text-amber-200 shadow-sm"
                          : "border-slate-700/80 bg-slate-800/70 text-slate-300 hover:border-slate-500 hover:text-white"
                      }`}
                    >
                      <span aria-hidden="true">{cat.emoji}</span>
                      <span>{lang === "hi" ? cat.labelHi : cat.labelEn}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Message Textarea */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="bug-report-message" className="text-xs font-extrabold text-slate-200">
                  {lang === "hi" ? "थोड़ा विवरण लिखें" : "Describe what happened"}
                </label>
                <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                  {message.length}/500
                </span>
              </div>
              <textarea
                id="bug-report-message"
                rows={4}
                maxLength={500}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={
                  lang === "hi"
                    ? "जैसे: सवाल पढ़ते समय आवाज़ कट गई, या 3D टीचर लोड नहीं हुआ..."
                    : "e.g. Audio cut off during the question, or 3D teacher didn't load..."
                }
                className="w-full resize-none rounded-2xl border-2 border-slate-700/90 bg-slate-950/80 px-3.5 py-2.5 text-sm font-medium text-white placeholder-slate-500 outline-none focus:border-amber-400"
              />
            </div>

            {/* Auto-attached Technical Context (non-PII) */}
            <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] text-slate-300">
              <div className="mb-1 font-bold text-slate-200">
                {lang === "hi" ? "स्वतः जुड़ी तकनीकी जानकारी:" : "Auto-attached app context:"}
              </div>
              <div className="flex flex-wrap gap-1.5 font-mono text-[10px] text-slate-300">
                <span className="rounded-md bg-slate-800 px-2 py-0.5">
                  teacher: {teacher || "none"}
                </span>
                <span className="rounded-md bg-slate-800 px-2 py-0.5">
                  lang: {lang.toUpperCase()}
                </span>
                {questionId !== undefined && questionId !== null && String(questionId) !== "" && (
                  <span className="rounded-md bg-slate-800 px-2 py-0.5">
                    Q#{String(questionId)}
                  </span>
                )}
                {screen && (
                  <span className="rounded-md bg-slate-800 px-2 py-0.5">
                    screen: {screen}
                  </span>
                )}
              </div>
            </div>

            {/* Privacy Assurance */}
            <div className="flex items-start gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-[11px] font-medium text-emerald-200">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
              <span>
                {lang === "hi"
                  ? "बच्चे का कोई भी निजी डेटा (नाम, ईमेल, फ़ोन या फ़ोटो) नहीं लिया जाता।"
                  : "Zero child personal data (no name, email, phone, or photo) is ever collected."}
              </span>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200">
                {error}
              </div>
            )}

            {/* Submit Actions */}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-11 rounded-2xl border border-white/15 bg-slate-800 px-4 text-xs font-extrabold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                {lang === "hi" ? "रद्द करें" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={submitting || message.trim().length < 2}
                className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-amber-400 px-5 text-sm font-black text-slate-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {submitting
                  ? lang === "hi"
                    ? "भेज रहे हैं…"
                    : "Sending…"
                  : lang === "hi"
                    ? "रिपोर्ट भेजें"
                    : "Send Report"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
