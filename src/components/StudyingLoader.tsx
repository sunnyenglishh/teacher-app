"use client";

interface StudyingLoaderProps {
  message?: string;
  subMessage?: string;
  progress?: number;
  compact?: boolean;
}

/**
 * Lightweight, zero-network animated SVG loading screen showing a child happily studying.
 * Used across dynamic 3D chunk loading, GLB model loading, and Next.js route loading.
 */
export function StudyingLoader({
  message = "पढ़ाई की दुनिया तैयार हो रही है...",
  subMessage,
  progress,
  compact = false,
}: StudyingLoaderProps) {
  const showProgress = typeof progress === "number" && Number.isFinite(progress);
  const clamped = showProgress ? Math.max(0, Math.min(100, Math.round(progress))) : 0;

  return (
    <div
      role="status"
      aria-live="polite"
      className={
        compact
          ? "pointer-events-none flex flex-col items-center justify-center gap-2 rounded-3xl border border-amber-200/40 bg-slate-950/80 px-5 py-4 text-center shadow-2xl backdrop-blur-md"
          : "flex h-full w-full flex-col items-center justify-center gap-4 bg-gradient-to-b from-sky-200 via-amber-100 to-amber-200 px-6 py-8 text-center text-slate-900"
      }
    >
      {/* Cute Animated Child Studying Illustration (0 KB extra fetch, crisp SVG) */}
      <svg
        viewBox="0 0 240 190"
        className={
          compact
            ? "h-28 w-36 drop-shadow-md"
            : "h-[clamp(140px,28vmin,220px)] w-[clamp(180px,35vmin,280px)] drop-shadow-lg"
        }
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="lampGlow" cx="50%" cy="20%" r="70%">
            <stop offset="0%" stopColor="#fef08a" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="deskTop" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d97706" />
            <stop offset="100%" stopColor="#92400e" />
          </linearGradient>
        </defs>

        {/* Warm study lamp glow */}
        <circle cx="190" cy="48" r="76" fill="url(#lampGlow)" className="loader-glow" />

        {/* Floating learning sparks above book */}
        <g className="loader-float-1" fill="#f59e0b" fontWeight="900" fontSize="15">
          <text x="64" y="42">क</text>
        </g>
        <g className="loader-float-2" fill="#0284c7" fontWeight="900" fontSize="15">
          <text x="150" y="34">A</text>
        </g>
        <g className="loader-float-3" fill="#059669" fontWeight="900" fontSize="15">
          <text x="116" y="24">123</text>
        </g>
        <path
          className="loader-float-2"
          d="M42 62 l3 6 7 1 -5 5 1 7 -6-3 -6 3 1-7 -5-5 7-1z"
          fill="#facc15"
        />

        {/* Desk lamp */}
        <path d="M196 142 L202 82 L176 58" stroke="#475569" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <rect x="182" y="138" width="28" height="8" rx="4" fill="#334155" />
        <path d="M162 66 L190 50 L182 40 L154 56 Z" fill="#0ea5e9" stroke="#0369a1" strokeWidth="2" />
        <circle cx="171" cy="60" r="6" fill="#fef08a" />

        {/* Chair back behind child */}
        <rect x="78" y="88" width="54" height="58" rx="12" fill="#0f766e" opacity="0.25" />

        {/* Child body (uniform/t-shirt) */}
        <path
          d="M72 142 C72 108 86 96 108 96 C130 96 144 108 144 142 Z"
          fill="#3b82f6"
          stroke="#1d4ed8"
          strokeWidth="2.5"
        />
        {/* Collar */}
        <path d="M98 97 L108 112 L118 97" fill="#ffffff" stroke="#1d4ed8" strokeWidth="1.5" />

        {/* Child head group (gentle reading bob) */}
        <g className="loader-head">
          {/* Ears */}
          <circle cx="83" cy="74" r="6" fill="#f1b78e" />
          <circle cx="133" cy="74" r="6" fill="#f1b78e" />
          {/* Face */}
          <circle cx="108" cy="72" r="24" fill="#f6c39c" stroke="#c2835a" strokeWidth="1.8" />
          {/* Hair */}
          <path
            d="M84 70 C83 47 96 42 109 42 C123 42 134 50 132 70 C128 57 119 54 108 56 C97 54 88 58 84 70 Z"
            fill="#1e293b"
          />
          <path d="M98 44 Q108 36 116 44" fill="#1e293b" />
          {/* Soft rosy cheeks */}
          <circle cx="94" cy="80" r="4" fill="#fb7185" opacity="0.35" />
          <circle cx="122" cy="80" r="4" fill="#fb7185" opacity="0.35" />
          {/* Eyes looking down at book (with blink) */}
          <g className="loader-blink">
            <ellipse cx="99" cy="74" rx="3.2" ry="3.6" fill="#0f172a" />
            <ellipse cx="117" cy="74" rx="3.2" ry="3.6" fill="#0f172a" />
            <circle cx="100" cy="73" r="1.1" fill="#ffffff" />
            <circle cx="118" cy="73" r="1.1" fill="#ffffff" />
          </g>
          {/* Focused happy smile */}
          <path
            d="M102 84 Q108 89 114 84"
            fill="none"
            stroke="#9a3412"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>

        {/* Hands holding open book */}
        <circle cx="78" cy="136" r="7" fill="#f6c39c" stroke="#c2835a" strokeWidth="1.5" />
        <circle cx="138" cy="136" r="7" fill="#f6c39c" stroke="#c2835a" strokeWidth="1.5" />

        {/* Wooden study desk */}
        <rect x="20" y="142" width="200" height="14" rx="6" fill="url(#deskTop)" />
        <rect x="36" y="156" width="14" height="24" rx="4" fill="#78350f" />
        <rect x="190" y="156" width="14" height="24" rx="4" fill="#78350f" />

        {/* Open colorful book on desk */}
        <g transform="translate(64, 118)">
          {/* Book cover */}
          <path d="M0 24 Q22 18 44 26 Q66 18 88 24 L92 30 L-4 30 Z" fill="#ef4444" />
          {/* Left page */}
          <path d="M2 22 Q22 16 44 24 L44 4 Q22 -2 2 4 Z" fill="#fffbeb" stroke="#cbd5e1" strokeWidth="1.2" />
          {/* Right page */}
          <path d="M86 22 Q66 16 44 24 L44 4 Q66 -2 86 4 Z" fill="#fefce8" stroke="#cbd5e1" strokeWidth="1.2" />
          {/* Animated turning page */}
          <path className="loader-page" d="M44 24 Q60 15 74 20 L74 2 Q60 -2 44 4 Z" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.2" />
          {/* Text lines */}
          <line x1="10" y1="10" x2="36" y2="10" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
          <line x1="10" y1="15" x2="32" y2="15" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
          <line x1="52" y1="10" x2="78" y2="10" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
          <line x1="52" y1="15" x2="74" y2="15" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
        </g>

        {/* Small pencil resting/tapping on desk */}
        <g className="loader-pencil" transform="translate(158, 134) rotate(-14)">
          <rect x="0" y="0" width="22" height="5" rx="1.5" fill="#facc15" stroke="#ca8a04" strokeWidth="1" />
          <polygon points="22,0 28,2.5 22,5" fill="#f5d0a9" />
          <polygon points="26,1.6 28,2.5 26,3.4" fill="#1e293b" />
        </g>
      </svg>

      {/* Loading text */}
      <div className="flex flex-col items-center gap-1">
        <p
          className={
            compact
              ? "text-sm font-extrabold tracking-tight text-amber-200"
              : "text-[clamp(0.95rem,2.6cqi,1.25rem)] font-black tracking-tight text-slate-900"
          }
        >
          {message}
          {showProgress ? ` ${clamped}%` : ""}
        </p>
        {subMessage && (
          <p
            className={
              compact
                ? "text-xs font-semibold text-slate-300"
                : "text-[clamp(0.75rem,1.8cqi,0.92rem)] font-semibold text-slate-600"
            }
          >
            {subMessage}
          </p>
        )}
      </div>

      {/* Smooth Progress Bar */}
      <div
        className={
          compact
            ? "h-2 w-44 overflow-hidden rounded-full bg-white/15"
            : "h-2.5 w-[min(72vw,260px)] overflow-hidden rounded-full bg-amber-950/15 shadow-inner"
        }
      >
        {showProgress ? (
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-emerald-400 transition-[width] duration-200 ease-out"
            style={{ width: `${clamped}%` }}
          />
        ) : (
          <div className="loader-bar-indeterminate h-full w-2/5 rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-emerald-400" />
        )}
      </div>
    </div>
  );
}
