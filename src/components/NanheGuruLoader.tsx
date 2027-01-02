'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

type Props = {
  progress: number;
  ready: boolean;
  lang?: 'hi' | 'en';
  failed?: boolean;
  firstLaunch?: boolean;
  onDone?: () => void;
  onRetry?: () => void;
};

const subscribeNoop = () => () => {};
const getClientTrue = () => true;
const getServerFalse = () => false;

const COPY = {
  hi: {
    before: 'सिर्फ़ देखना नहीं, करके सीखें',
    transform: 'अब आया नन्हे गुरु!',
    after: 'सोचो, पूछो, सीखो',
    final: 'सिर्फ़ फ़ोन मत दीजिए, सीखने की वजह दीजिए।',
    retry: 'फिर कोशिश करें',
    retryText: 'लोड होने में थोड़ा समय लग रहा है।',
  },
  en: {
    before: "Don't just watch — learn by doing",
    transform: 'Here comes Nanhe Guru!',
    after: 'Think, ask, learn',
    final: "Don't just give your child a phone. Give them a reason to learn.",
    retry: 'Try again',
    retryText: 'This is taking a little longer.',
  },
};

const DURATION_MS = 4800;
// Module scope: survives a remount, resets on a real page reload.
// Written only inside effects, so it stays 0 / false on the server.
let sharedProgress = 0;
let storyFinished = false;

export default function NanheGuruLoader({
  ready,
  lang = 'hi',
  failed = false,
  onDone,
  onRetry,
}: Props) {
  const [displayedProgress, setDisplayedProgress] = useState(() => sharedProgress);
  const hydrated = useSyncExternalStore(subscribeNoop, getClientTrue, getServerFalse);
  const [leaving, setLeaving] = useState(false);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; }, [onDone]);

  // One clock. Never goes backwards, never jumps.
  useEffect(() => {
    if (failed || storyFinished) return;
    const cap = ready ? 1 : 0.95;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(now - last, 100));
      last = now;
      sharedProgress = Math.min(cap, sharedProgress + dt / DURATION_MS);
      setDisplayedProgress(sharedProgress);
      if (sharedProgress < cap) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ready, failed]);

  // Leave only after the bar has visibly reached 100%.
  const complete = ready && !failed && displayedProgress >= 1;
  useEffect(() => {
    if (storyFinished) { done.current?.(); return; }
    if (!complete) return;
    const fade = window.setTimeout(() => setLeaving(true), 350);
    const end = window.setTimeout(() => { storyFinished = true; done.current?.(); }, 670);
    return () => { clearTimeout(fade); clearTimeout(end); };
  }, [complete]);

  // Floor, so "100%" never shows early.
  const percentage = Math.floor(displayedProgress * 100);
  const stage: 'before' | 'transform' | 'after' =
    percentage < 45 ? 'before' : percentage < 55 ? 'transform' : 'after';
  const isFinal = percentage >= 90;
  const stingPlayedRef = useRef(false);
  const stingAudioRef = useRef<HTMLAudioElement | null>(null);

  // Play the cropped 5.05s "नन्हे गुरु!" jingle synced to the 4.8s loader clock.
  // Cleans up listeners on unmount/finish so it NEVER fires late on the StartScreen.
  useEffect(() => {
    if (stingPlayedRef.current || storyFinished) return;
    stingPlayedRef.current = true;
    let disposed = false;
    const a = new Audio('/audio/nanhe_guru_sting.mp3?v=3');
    a.preload = 'auto';
    a.volume = 0.9;
    stingAudioRef.current = a;

    const tryPlaySynced = () => {
      if (disposed || storyFinished) return Promise.resolve();
      const elapsedSec = sharedProgress * (DURATION_MS / 1000);
      if (elapsedSec > 4.4) return Promise.resolve();
      try {
        if (elapsedSec > 0.15 && Number.isFinite(a.duration) && elapsedSec < a.duration - 0.3) {
          a.currentTime = elapsedSec;
        } else if (elapsedSec > 0.15) {
          a.currentTime = Math.min(elapsedSec, 4.2);
        }
        return a.play();
      } catch {
        return Promise.reject();
      }
    };

    const unlockAndPlay = () => {
      window.removeEventListener('pointerdown', unlockAndPlay);
      window.removeEventListener('keydown', unlockAndPlay);
      if (!disposed && !storyFinished) {
        void tryPlaySynced().catch(() => {});
      }
    };

    void tryPlaySynced().catch(() => {
      if (!disposed && !storyFinished) {
        window.addEventListener('pointerdown', unlockAndPlay, { once: true });
        window.addEventListener('keydown', unlockAndPlay, { once: true });
      }
    });

    return () => {
      disposed = true;
      window.removeEventListener('pointerdown', unlockAndPlay);
      window.removeEventListener('keydown', unlockAndPlay);
      try {
        a.pause();
        a.src = '';
      } catch {
        // ignore
      }
      stingAudioRef.current = null;
    };
  }, []);

  // Smoothly fade out loader jingle as the loader exits so it never bleeds onto StartScreen
  useEffect(() => {
    if (!leaving) return;
    const a = stingAudioRef.current;
    if (!a || a.paused) return;
    const startVol = a.volume;
    const steps = 6;
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      a.volume = Math.max(0, startVol * (1 - i / steps));
      if (i >= steps) {
        window.clearInterval(id);
        try { a.pause(); } catch {}
      }
    }, 45);
    return () => window.clearInterval(id);
  }, [leaving]);
  const copy = COPY[lang];

  let storyText = copy.before;
  if (stage === 'transform') storyText = copy.transform;
  if (stage === 'after') storyText = percentage >= 100 ? copy.final : copy.after;

  const skip = () => {
    if (!ready) return;
    setLeaving(true);
    window.setTimeout(() => { storyFinished = true; done.current?.(); }, 300);
  };

  if (storyFinished) return null;

  return (
    <div
      className={`ng-story ng-story-${stage}${isFinal ? ' ng-final' : ''}${hydrated ? ' ng-hydrated' : ''}${leaving ? ' ng-leaving' : ''} ng-play`}
      role="status"
      aria-live="polite"
      onPointerDown={ready ? skip : undefined}
      aria-label={lang === 'hi' ? 'नन्हे गुरु लोड हो रहा है' : 'Nanhe Guru is loading'}
      data-lang={lang}
    >
      <style>{css}</style>

      <div className="ng-bg ng-bg-warm" aria-hidden="true" />
      <div className="ng-bg ng-bg-dull" aria-hidden="true" />

      <header className="ng-story-title" lang={lang === 'hi' ? 'hi' : 'en'}>
        <h1>{lang === 'hi' ? 'नन्हे गुरु' : 'Nanhe Guru'}</h1>
      </header>

      <main className="ng-story-stage">
        <StoryArt
          label={lang === 'hi'
            ? 'फ़ोन के कचरे से सीखने तक की कहानी'
            : 'A story from phone junk to learning'}
        />
      </main>

      <div className="ng-story-copy" lang={lang === 'hi' ? 'hi' : 'en'}>{storyText}</div>

      <footer className="ng-story-progress">
        {failed ? (
          <div className="ng-story-failure" role="alert">
            <span>{copy.retryText}</span>
            {onRetry && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onRetry();
                }}
              >
                {copy.retry}
              </button>
            )}
          </div>
        ) : (
          <>
            <div
              className="ng-story-bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percentage}
            >
              <span
                className="ng-story-bar-fill"
                style={{ transform: `scaleX(${displayedProgress})` }}
              />
              <span
                className="ng-story-bar-runner"
                style={{ transform: `translateX(${percentage}%)` }}
              >
                <span className="ng-story-bar-tip">★</span>
              </span>
            </div>
            <strong>{percentage}%</strong>
          </>
        )}
      </footer>
    </div>
  );
}

const SPARK = 'M0-8Q1.6-1.6 8 0Q1.6 1.6 0 8Q-1.6 1.6-8 0Q-1.6-1.6 0-8Z';

function StoryArt({ label }: { label: string }) {
  return (
    <svg className="ng-story-art" viewBox="0 0 360 430" role="img" aria-label={label}>
      <defs>
        <linearGradient id="ng-skin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E8B07A" />
          <stop offset="1" stopColor="#C98452" />
        </linearGradient>
        <linearGradient id="ng-shirt" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4CC3F5" />
          <stop offset="1" stopColor="#1C86D1" />
        </linearGradient>
        <linearGradient id="ng-brain-fog" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8B93A6" />
          <stop offset="1" stopColor="#5B6478" />
        </linearGradient>
        <linearGradient id="ng-brain-lit" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE9B8" />
          <stop offset="1" stopColor="#F0B84A" />
        </linearGradient>
        <linearGradient id="ng-swoosh" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#FFE9A3" stopOpacity="0" />
          <stop offset="0.4" stopColor="#FFE9A3" stopOpacity="0.95" />
          <stop offset="1" stopColor="#FFB800" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="ng-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFE9A3" stopOpacity="0.9" />
          <stop offset="0.55" stopColor="#FFC93C" stopOpacity="0.28" />
          <stop offset="1" stopColor="#FFB800" stopOpacity="0" />
        </radialGradient>
        <clipPath id="ng-phone-clip">
          <rect x="171" y="354" width="34" height="52" rx="4" />
        </clipPath>
        <clipPath id="ng-mouth-clip">
          <path d="M170 284q18 22 36 0Z" />
        </clipPath>
      </defs>

      <g className="ng-sun" aria-hidden="true">
        <circle cx="186" cy="128" r="148" fill="url(#ng-glow)" />
      </g>

      <g className="ng-sparkles" aria-hidden="true">
        <g transform="translate(48 86)"><path className="ng-spark ng-spark-1" d={SPARK} fill="#FFE7A0" /></g>
        <g transform="translate(318 102)"><path className="ng-spark ng-spark-2" d={SPARK} fill="#FFE7A0" /></g>
        <g transform="translate(40 248)"><path className="ng-spark ng-spark-3" d={SPARK} fill="#A7F3D0" /></g>
        <g transform="translate(324 262)"><path className="ng-spark ng-spark-4" d={SPARK} fill="#FDE68A" /></g>
      </g>

      <BrainFog />
      <BrainLit />
      <g className="ng-swoosh" aria-hidden="true">
        <path d="M92 132c52-82 168-108 250-64-84-8-176 22-226 92Z" fill="url(#ng-swoosh)" />
        <g transform="translate(164 62)"><path d={SPARK} fill="#FFF3C4" /></g>
        <g transform="translate(214 44)"><path d={SPARK} fill="#FFF3C4" /></g>
        <g transform="translate(262 50)"><path d={SPARK} fill="#FFF3C4" /></g>
      </g>

      <g className="ng-child">
        <ellipse cx="188" cy="418" rx="92" ry="10" fill="#050814" opacity=".28" />
        {/* Solid neck drawn BEHIND torso & head so it never detaches in any stage */}
        <rect className="ng-neck" x="172" y="290" width="32" height="58" rx="14" fill="#C98B5C" />
        <ellipse cx="188" cy="312" rx="16" ry="5" fill="#A96F47" opacity=".45" />
        <path d="M112 418c4-58 34-94 76-94s72 36 76 94Z" fill="url(#ng-shirt)" />
        <path d="M160 332q28 22 56 0" fill="none" stroke="#E0F4FF" strokeWidth="5" strokeLinecap="round" opacity=".85" />

        <g className="ng-head">
          <ellipse cx="136" cy="268" rx="11" ry="16" fill="#C98658" />
          <ellipse cx="240" cy="268" rx="11" ry="16" fill="#C98658" />
          <circle cx="188" cy="258" r="54" fill="url(#ng-skin)" />
          <path d="M136 252c-6-46 24-72 52-72 32 0 58 24 54 70-8-16-20-26-36-30-6 12-24 16-38 8-10 10-24 16-32 24Z" fill="#1B1322" />
          <path d="M176 188c-4-16 10-24 22-18-6 4-8 10-4 16Z" fill="#1B1322" />
          <path d="M158 204q16-8 34-6" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" opacity=".16" fill="none" />

          <g className="ng-face-tired">
            <ellipse cx="170" cy="262" rx="10" ry="7" fill="#F4F1EC" />
            <ellipse cx="206" cy="262" rx="10" ry="7" fill="#F4F1EC" />
            <circle cx="170" cy="265" r="4.6" fill="#2A1E2E" />
            <circle cx="206" cy="265" r="4.6" fill="#2A1E2E" />
            <path d="M158 262a12 10 0 0 1 24 0Z" fill="#D59A6D" />
            <path d="M194 262a12 10 0 0 1 24 0Z" fill="#D59A6D" />
            <path d="M159 262q11 3 22 0M195 262q11 3 22 0" stroke="#3A2B3E" strokeWidth="2.4" strokeLinecap="round" fill="none" />
            <path d="M158 248q10-2 20 2M198 250q10-4 20-2" stroke="#3A2B3E" strokeWidth="2.8" strokeLinecap="round" fill="none" />
            <path d="M178 292q10-4 20 0" stroke="#7A3A2A" strokeWidth="3" strokeLinecap="round" fill="none" />
          </g>

          <g className="ng-face-wow">
            <ellipse cx="170" cy="260" rx="11" ry="13" fill="#fff" />
            <ellipse cx="206" cy="260" rx="11" ry="13" fill="#fff" />
            <circle cx="168" cy="261" r="6" fill="#2A1E2E" />
            <circle cx="204" cy="261" r="6" fill="#2A1E2E" />
            <circle cx="170" cy="258" r="2" fill="#fff" />
            <circle cx="206" cy="258" r="2" fill="#fff" />
            <path d="M158 242q10-8 22-2M196 240q12-6 22 2" stroke="#3A2B3E" strokeWidth="2.8" strokeLinecap="round" fill="none" />
            <ellipse cx="188" cy="292" rx="7" ry="8" fill="#6B2530" />
          </g>

          <g className="ng-face-happy">
            <ellipse cx="170" cy="260" rx="8.5" ry="10.5" fill="#2A1E2E" />
            <ellipse cx="206" cy="260" rx="8.5" ry="10.5" fill="#2A1E2E" />
            <circle cx="173" cy="256" r="3.2" fill="#fff" />
            <circle cx="209" cy="256" r="3.2" fill="#fff" />
            <path d="M158 244q10-8 22-2M196 242q12-6 22 2" stroke="#3A2B3E" strokeWidth="2.8" strokeLinecap="round" fill="none" />
            <path d="M170 284q18 22 36 0Z" fill="#7A2838" />
            <g clipPath="url(#ng-mouth-clip)">
              <path d="M175 285.5q13 5 26 0l-1 3.4q-12 4.4-24 0Z" fill="#fff" />
              <ellipse cx="188" cy="296" rx="7" ry="4" fill="#FF8A9A" />
            </g>
            <ellipse cx="154" cy="278" rx="10" ry="6" fill="#FF7A8A" opacity=".4" />
            <ellipse cx="222" cy="278" rx="10" ry="6" fill="#FF7A8A" opacity=".4" />
          </g>
          <circle className="ng-shade" cx="188" cy="258" r="54" fill="#1A2238" fillOpacity=".28" />
        </g>

        <path className="ng-shade" d="M116 418c4-58 32-94 72-94s68 36 72 94Z" fill="#1A2238" fillOpacity=".28" aria-hidden="true" />

        <g className="ng-phone">
          <path d="M136 388q8 28 36 20" stroke="#2B9BE0" strokeWidth="20" strokeLinecap="round" fill="none" />
          <path d="M240 388q-8 28-36 20" stroke="#2B9BE0" strokeWidth="20" strokeLinecap="round" fill="none" />
          <rect x="166" y="346" width="44" height="66" rx="9" fill="#1C2230" stroke="#3A4458" strokeWidth="2" />
          <rect x="171" y="354" width="34" height="52" rx="4" fill="#2B3C5C" />
          <g clipPath="url(#ng-phone-clip)">
            <g className="ng-feed">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <g key={i}>
                  <rect x="174" y={356 + i * 18} width="28" height="14" rx="3" fill={['#5B6B8C', '#6B5B7E', '#4F7A7A'][i % 3]} />
                  <path d={`M184 ${359.5 + i * 18}l6 3.5-6 3.5Z`} fill="#E5E7EB" opacity=".85" />
                </g>
              ))}
            </g>
          </g>
          <circle cx="172" cy="404" r="9" fill="#D49A6D" />
          <circle cx="204" cy="404" r="9" fill="#D49A6D" />
        </g>

        <g className="ng-book">
          <ellipse cx="188" cy="358" rx="62" ry="28" fill="url(#ng-glow)" />
          <path d="M136 374q6 22 16 20" stroke="#2B9BE0" strokeWidth="20" strokeLinecap="round" fill="none" />
          <path d="M240 374q-6 22-16 20" stroke="#2B9BE0" strokeWidth="20" strokeLinecap="round" fill="none" />
          <path d="M188 352c-18-10-40-10-54-4l2 46c14-6 36-6 52 2 16-8 38-8 52-2l2-46c-14-6-36-6-54 4Z" fill="#0E9F6E" />
          <path d="M188 354c-16-8-36-8-47-3l1 38c14-5 32-5 46 2Z" fill="#FFFBEF" />
          <path d="M188 354c16-8 36-8 47-3l-1 38c-14-5-32-5-46 2Z" fill="#FDF3D6" />
          <text x="164" y="380" textAnchor="middle" fontSize="18" fill="#2563EB" fontWeight="800">अ</text>
          <text x="212" y="380" textAnchor="middle" fontSize="18" fill="#059669" fontWeight="800">A</text>
          <circle cx="144" cy="390" r="9" fill="#D49A6D" />
          <circle cx="232" cy="390" r="9" fill="#D49A6D" />
        </g>
      </g>

      <JunkStream />

      <g transform="translate(78 300)">
        <g className="ng-guru">
          <GuruLion />
        </g>
      </g>
    </svg>
  );
}

function BrainShape({ fill, stroke }: { fill: string; stroke: string }) {
  return (
    <g>
      <ellipse cx="154" cy="96" rx="46" ry="40" fill={fill} stroke={stroke} strokeWidth="3" />
      <ellipse cx="222" cy="96" rx="46" ry="40" fill={fill} stroke={stroke} strokeWidth="3" />
      <ellipse cx="188" cy="118" rx="28" ry="18" fill={fill} />
      <path d="M188 60v70" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
      <path d="M142 78c10 8 10 22 0 32M166 70c8 10 8 26-2 36M210 70c-8 10-8 26 2 36M234 78c-10 8-10 22 0 32" fill="none" stroke={stroke} strokeWidth="2.6" strokeLinecap="round" opacity=".7" />
    </g>
  );
}

function BrainFog() {
  return (
    <g className="ng-fog" aria-hidden="true">
      <circle cx="176" cy="168" r="6" fill="#59627A" />
      <circle cx="182" cy="154" r="9" fill="#59627A" />
      <BrainShape fill="url(#ng-brain-fog)" stroke="#3E4558" />
      <g transform="translate(146 88)"><g className="ng-j ng-j1"><JunkThumb /></g></g>
      <g transform="translate(188 74)"><g className="ng-j ng-j2"><JunkCard /></g></g>
      <g transform="translate(230 90)"><g className="ng-j ng-j3"><JunkThumb /></g></g>
      <g transform="translate(160 118)"><g className="ng-j ng-j4"><JunkNoise /></g></g>
      <g transform="translate(214 120)"><g className="ng-j ng-j5"><JunkCard /></g></g>
    </g>
  );
}

function BrainLit() {
  return (
    <g className="ng-bright" aria-hidden="true">
      <circle cx="176" cy="168" r="6" fill="#FFD66B" />
      <circle cx="176" cy="168" r="4" fill="#FFFBEF" />
      <circle cx="182" cy="154" r="9" fill="#FFD66B" />
      <circle cx="182" cy="154" r="7" fill="#FFFBEF" />
      <BrainShape fill="url(#ng-brain-lit)" stroke="#D97706" />

      <g transform="translate(146 90)"><g className="ng-learn ng-learn-1"><LearnTile label="अ" fill="#2563EB" /></g></g>
      <g transform="translate(230 90)"><g className="ng-learn ng-learn-2"><LearnTile label="A" fill="#059669" /></g></g>
      <g transform="translate(188 122)"><g className="ng-learn ng-learn-3"><LearnNums /></g></g>
      <g transform="translate(132 120)"><g className="ng-learn ng-learn-4"><LearnBook /></g></g>
      <g transform="translate(246 120)"><g className="ng-learn ng-learn-5"><LearnStar /></g></g>
      <g transform="translate(188 52)"><g className="ng-learn ng-learn-6"><LearnBulb /></g></g>
    </g>
  );
}

function JunkStream() {
  return (
    <g className="ng-stream" aria-hidden="true">
      <g transform="translate(188 348)"><g className="ng-drop ng-drop-1"><JunkThumb /></g></g>
      <g transform="translate(188 348)"><g className="ng-drop ng-drop-2"><JunkCard /></g></g>
      <g transform="translate(188 348)"><g className="ng-drop ng-drop-3"><JunkThumb /></g></g>
      <g transform="translate(188 348)"><g className="ng-drop ng-drop-4"><JunkNoise /></g></g>
      <g transform="translate(188 348)"><g className="ng-drop ng-drop-5"><JunkCard /></g></g>
    </g>
  );
}

function JunkThumb() {
  return (
    <g>
      <rect x="-16" y="-11" width="32" height="22" rx="6" fill="#8E5468" />
      <rect x="-16" y="-12" width="32" height="22" rx="6" fill="#A8647A" />
      <path d="M-4-5 7 0-4 5Z" fill="#F3DDE3" />
    </g>
  );
}

function JunkCard() {
  return (
    <g>
      <rect x="-17" y="-12" width="34" height="24" rx="6" fill="#64748B" />
      <rect x="-12" y="-6" width="16" height="3" rx="1.5" fill="#CBD5E1" />
      <rect x="-12" y="0" width="22" height="3" rx="1.5" fill="#94A3B8" />
      <rect x="-12" y="6" width="12" height="3" rx="1.5" fill="#94A3B8" />
    </g>
  );
}

function JunkNoise() {
  return (
    <g>
      <circle r="11" fill="#6B7280" />
      <path d="M-6-2h4M-1 2h5M3-4h4" stroke="#E5E7EB" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

function LearnTile({ label, fill }: { label: string; fill: string }) {
  return (
    <g>
      <rect x="-16" y="-16" width="32" height="32" rx="9" fill={fill} />
      <text y="7" textAnchor="middle" fontSize="20" fill="#fff" fontWeight="800">{label}</text>
    </g>
  );
}

function LearnNums() {
  return (
    <g>
      <rect x="-24" y="-12" width="48" height="24" rx="12" fill="#D97706" />
      <text y="5" textAnchor="middle" fontSize="14" fill="#fff" fontWeight="800">1 2 3</text>
    </g>
  );
}

function LearnBook() {
  return (
    <g>
      <path d="M0-6c-6-6-14-6-18-2v16c5-3 12-3 18 2 6-5 13-5 18-2V-8c-4-4-12-4-18 2Z" fill="#7C3AED" />
      <path d="M0-4c-5-4-11-4-14-1v12c4-2 9-2 14 2 5-4 10-4 14-2V-5c-3-3-9-3-14 1Z" fill="#EDE9FE" />
    </g>
  );
}

function LearnStar() {
  return <path d="M0-11 3.2-3.4 11.4-3.2 5.2 1.8 7.2 9.8 0 5.4-7.2 9.8-5.2 1.8-11.4-3.2-3.2-3.4Z" fill="#FFD23F" stroke="#F59E0B" strokeWidth="1.2" />;
}

function LearnBulb() {
  return (
    <g>
      <circle r="28" fill="url(#ng-glow)" />
      <path d="M0-16c-9 0-15 6-15 14 0 6 3 10 8 13v4h14v-4c5-3 8-7 8-13 0-8-6-14-15-14Z" fill="#FFE27A" stroke="#F5B400" strokeWidth="1.8" />
      <rect x="-6" y="15" width="12" height="7" rx="2" fill="#94A3B8" />
      <g className="ng-bulb-rays">
        <path d="M0-22v-7M15-14l5-5M-15-14l-5-5M20 0h7M-20 0h-7" stroke="#FFC93C" strokeWidth="2.6" strokeLinecap="round" />
      </g>
    </g>
  );
}

function GuruLion() {
  return (
    <g className="ng-guru-bob">
      <circle cy="-8" r="54" fill="url(#ng-glow)" opacity=".8" />
      <ellipse cx="0" cy="58" rx="34" ry="8" fill="#0B1220" opacity=".28" />
      <circle cx="-26" cy="-6" r="16" fill="#D4892A" />
      <circle cx="26" cy="-6" r="16" fill="#D4892A" />
      <circle cx="-20" cy="-26" r="16" fill="#E39A32" />
      <circle cx="20" cy="-26" r="16" fill="#E39A32" />
      <circle cx="0" cy="-34" r="17" fill="#F0B24A" />
      <circle cx="-30" cy="12" r="14" fill="#C56A16" />
      <circle cx="30" cy="12" r="14" fill="#C56A16" />
      <circle cx="-12" cy="18" r="13" fill="#D4892A" />
      <circle cx="12" cy="18" r="13" fill="#D4892A" />
      <ellipse cx="-18" cy="-18" rx="8" ry="10" fill="#E8A84A" />
      <ellipse cx="18" cy="-18" rx="8" ry="10" fill="#E8A84A" />
      <ellipse cx="-18" cy="-18" rx="4" ry="5.5" fill="#F6D7A2" />
      <ellipse cx="18" cy="-18" rx="4" ry="5.5" fill="#F6D7A2" />
      <circle cx="0" cy="-8" r="24" fill="#F6D08A" />
      <ellipse cx="0" cy="4" rx="13" ry="10" fill="#F3E0B8" />
      <ellipse cx="-9" cy="-10" rx="5.2" ry="6.2" fill="#fff" />
      <ellipse cx="9" cy="-10" rx="5.2" ry="6.2" fill="#fff" />
      <circle cx="-8.2" cy="-9.2" r="3.1" fill="#3B2414" />
      <circle cx="9.8" cy="-9.2" r="3.1" fill="#3B2414" />
      <circle cx="-7.2" cy="-10.4" r="1.1" fill="#fff" />
      <circle cx="10.8" cy="-10.4" r="1.1" fill="#fff" />
      <ellipse cx="0" cy="1" rx="4.2" ry="3.1" fill="#C47A4A" />
      <path d="M-7 8q7 7 14 0" fill="none" stroke="#8A4A28" strokeWidth="2.2" strokeLinecap="round" />
      <ellipse cx="-14" cy="2" rx="4" ry="2.4" fill="#F0A090" opacity=".45" />
      <ellipse cx="14" cy="2" rx="4" ry="2.4" fill="#F0A090" opacity=".45" />
      <path d="M-22 28c2-16 12-24 22-24s20 8 22 24c-8 8-36 8-44 0Z" fill="#F59A2E" />
      <path d="M-10 18h20" stroke="#FFE7A0" strokeWidth="3" strokeLinecap="round" />
      <g className="ng-guru-arm">
        <path d="M16 22q18-4 24-20" stroke="#E8A84A" strokeWidth="8" strokeLinecap="round" fill="none" />
        <circle cx="42" cy="0" r="6" fill="#F6D08A" />
        <g transform="translate(50 -10)"><path d={SPARK} fill="#FFD23F" /></g>
      </g>
    </g>
  );
}

const css = `
.ng-story{position:fixed;inset:0;z-index:9999;overflow:hidden;isolation:isolate;display:grid;grid-template-rows:clamp(44px,9dvh,72px) minmax(0,1fr) auto clamp(58px,10dvh,82px);box-sizing:border-box;padding:max(8px,env(safe-area-inset-top,0px)) max(14px,env(safe-area-inset-right,0px)) max(10px,env(safe-area-inset-bottom,0px)) max(14px,env(safe-area-inset-left,0px));background:#0E1428;color:#F3E9B8;font-family:var(--font-baloo,var(--font-mukta),system-ui,sans-serif);text-align:center;opacity:1;transition:opacity .3s ease}
.ng-bg{position:absolute;inset:0;z-index:-1;pointer-events:none}
.ng-bg-warm{background:radial-gradient(circle at 50% 42%,rgba(255,184,0,.18),transparent 36%),linear-gradient(150deg,#10283b 0%,#182140 100%)}
.ng-bg-dull{background:radial-gradient(70% 45% at 50% 72%,rgba(125,211,252,.12),transparent 70%),linear-gradient(150deg,#202936 0%,#182140 100%)}
.ng-leaving{opacity:0;pointer-events:none}
.ng-story-title{display:flex;align-items:center;justify-content:center;min-height:0}
.ng-story-title h1{margin:0;color:#FFB800;font-size:clamp(32px,9vw,48px);line-height:1;font-weight:900;white-space:nowrap;animation:ng-title-fade .45s ease-out both}
.ng-story-stage{position:relative;width:min(100%,460px);min-height:0;margin:0 auto;display:flex;align-items:center;justify-content:center}
.ng-story-art{display:block;width:min(94vw,500px);height:min(60dvh,560px);max-height:560px;overflow:visible}
.ng-story-art text{font-family:var(--font-baloo,var(--font-mukta),system-ui,sans-serif)}
.ng-story-copy{min-height:54px;width:min(92vw,430px);margin:0 auto;display:flex;align-items:center;justify-content:center;color:#F3E9B8;font-size:clamp(18px,4.6vw,21px);line-height:1.25;font-weight:800;text-wrap:balance}
.ng-story-progress{position:relative;width:min(92vw,430px);margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr) 48px;align-items:start;gap:10px;padding-top:4px}
.ng-story-bar{position:relative;height:14px;border-radius:999px;background:rgba(243,233,184,.14);overflow:visible}
.ng-story-bar-fill{position:absolute;inset:0;border-radius:999px;transform-origin:left center;background:#94a3b8}
.ng-story-transform .ng-story-bar-fill{background:linear-gradient(90deg,#94a3b8,#FFB800)}
.ng-story-after .ng-story-bar-fill{background:linear-gradient(90deg,#FFB800,#10B981)}
.ng-story-bar-runner{position:absolute;inset:0;pointer-events:none}
.ng-story-bar-tip{position:absolute;top:-10px;left:-9px;width:18px;height:18px;display:grid;place-items:center;border-radius:50%;background:#94a3b8;color:#182140;font-size:10px}
.ng-story-transform .ng-story-bar-tip{background:#FFB800}
.ng-story-after .ng-story-bar-tip{background:#10B981;color:#fff}
.ng-story-progress>strong{color:#F3E9B8;font-size:16px;line-height:14px;font-variant-numeric:tabular-nums;text-align:right}
.ng-story-failure{grid-column:1/-1;display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;font-size:15px;font-weight:800}
.ng-story-failure button{min-height:44px;border:0;border-radius:22px;padding:0 18px;background:#FFB800;color:#182140;font:inherit;font-weight:900;cursor:pointer}

.ng-j,.ng-drop,.ng-learn,.ng-spark,.ng-swoosh,.ng-guru,.ng-guru-bob,.ng-guru-arm,.ng-head,.ng-child,.ng-feed,.ng-bulb-rays,.ng-book,.ng-phone,.ng-sun,.ng-fog,.ng-bright,.ng-stream,.ng-sparkles,.ng-shade,.ng-face-tired,.ng-face-wow,.ng-face-happy{transform-box:fill-box;transform-origin:center}
.ng-head{transform-origin:50% 92%}
.ng-guru-arm{transform-origin:0% 100%}
.ng-swoosh{transform-origin:0% 80%}

.ng-fog,.ng-stream,.ng-swoosh,.ng-shade,.ng-phone,.ng-face-tired,.ng-bg-dull{opacity:1}
.ng-bright,.ng-book,.ng-guru,.ng-sun,.ng-sparkles,.ng-face-happy,.ng-face-wow{opacity:0}

.ng-feed{animation:ng-scroll 1.45s linear infinite}
.ng-drop{opacity:0}
.ng-play .ng-drop{animation:ng-pour 1.35s ease-in infinite}
.ng-play .ng-drop-1{animation-delay:0s}
.ng-play .ng-drop-2{animation-delay:.22s}
.ng-play .ng-drop-3{animation-delay:.44s}
.ng-play .ng-drop-4{animation-delay:.66s}
.ng-play .ng-drop-5{animation-delay:.88s}
.ng-j{animation:ng-junk-bob 2.2s ease-in-out infinite}
.ng-j2{animation-delay:.2s}.ng-j3{animation-delay:.35s}.ng-j4{animation-delay:.5s}.ng-j5{animation-delay:.65s}
.ng-play .ng-head{transform:translateY(1px) rotate(6deg)}

.ng-play .ng-bg-dull{animation:ng-fade-out .8s ease 2.15s both}
.ng-play .ng-sun{animation:ng-fade-in .8s ease 2.15s both}
.ng-play .ng-guru{animation:ng-guru-arrive .9s cubic-bezier(.3,.9,.4,1) 2.05s both}
.ng-play .ng-face-tired{animation:ng-fade-out .25s linear 2.2s both}
.ng-play .ng-face-wow{animation:ng-window 1.25s linear 2.15s both}
.ng-play .ng-head{animation:ng-head-story 5s ease-in-out both}
.ng-play .ng-swoosh{animation:ng-swoosh .85s ease-out 2.7s both}
.ng-play .ng-fog{animation:ng-fog-out .55s ease-in 2.95s both}
.ng-play .ng-stream{animation:ng-fade-out .3s ease 2.35s both}
.ng-play .ng-j1{animation:ng-junk-out .55s ease-in 2.85s both}
.ng-play .ng-j2{animation:ng-junk-out .55s ease-in 2.92s both}
.ng-play .ng-j3{animation:ng-junk-out .55s ease-in 2.99s both}
.ng-play .ng-j4{animation:ng-junk-out .55s ease-in 3.06s both}
.ng-play .ng-j5{animation:ng-junk-out .55s ease-in 3.13s both}
.ng-play .ng-shade{animation:ng-fade-out .7s ease 2.7s both}
.ng-play .ng-phone{animation:ng-phone-out .4s ease-in 3.15s both}
.ng-play .ng-book{animation:ng-pop-in .55s cubic-bezier(.3,1.4,.5,1) 3.25s both}
.ng-play .ng-bright{animation:ng-pop-in .55s cubic-bezier(.3,1.3,.5,1) 3.2s both}
.ng-play .ng-learn{opacity:0;animation:ng-pop-in .5s cubic-bezier(.3,1.5,.5,1) both}
.ng-play .ng-learn-1{animation-delay:3.28s}
.ng-play .ng-learn-2{animation-delay:3.38s}
.ng-play .ng-learn-3{animation-delay:3.48s}
.ng-play .ng-learn-4{animation-delay:3.58s}
.ng-play .ng-learn-5{animation-delay:3.68s}
.ng-play .ng-learn-6{animation-delay:3.78s}
.ng-play .ng-face-happy{animation:ng-fade-in .28s linear 3.15s both}
.ng-play .ng-sparkles{animation:ng-fade-in .5s ease 3.5s both}
.ng-play .ng-child{animation:ng-story-bob 5s ease-in-out both}
.ng-guru-bob{animation:ng-bob 3s ease-in-out infinite}
.ng-play .ng-guru-arm{animation:ng-wave .8s ease-in-out 2.45s both, ng-wave-idle 2.8s ease-in-out 3.3s infinite}
.ng-spark{animation:ng-twinkle 2.4s ease-in-out infinite}
.ng-spark-2{animation-delay:.4s}.ng-spark-3{animation-delay:.8s}.ng-spark-4{animation-delay:1.2s}
.ng-bulb-rays{animation:ng-spin 12s linear infinite}

.ng-story:not(.ng-hydrated) .ng-story-bar-fill{animation:ng-css-story-progress 5s cubic-bezier(.2,.75,.25,1) forwards}
.ng-story:not(.ng-hydrated) .ng-story-bar-runner{animation:ng-css-story-tip 5s cubic-bezier(.2,.75,.25,1) forwards}
.ng-story:not(.ng-hydrated) .ng-story-progress>strong{color:transparent;position:relative}
.ng-story:not(.ng-hydrated) .ng-story-progress>strong::before{content:"0%";position:absolute;right:0;color:#F3E9B8;animation:ng-css-story-number 5s steps(1,end) forwards}
.ng-story:not(.ng-hydrated) .ng-story-copy{position:relative;color:transparent}
.ng-story:not(.ng-hydrated) .ng-story-copy::before{content:"घंटों फ़ोन... पर सीखा क्या?";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#F3E9B8;animation:ng-css-story-copy 5s steps(1,end) forwards}
.ng-story[data-lang="en"]:not(.ng-hydrated) .ng-story-copy::before{content:"Hours on the phone... what was learnt?";animation-name:ng-css-story-copy-en}
.ng-story:not(.ng-hydrated) .ng-story-title::before{content:"नन्हे गुरु";position:absolute;opacity:0;color:#FFB800;font-size:clamp(32px,9vw,48px);line-height:1;font-weight:900;animation:ng-css-title 5s steps(1,end) forwards}
.ng-story[data-lang="en"]:not(.ng-hydrated) .ng-story-title::before{content:"Nanhe Guru"}

@keyframes ng-title-fade{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}
@keyframes ng-fade-in{from{opacity:0}to{opacity:1}}
@keyframes ng-fade-out{from{opacity:1}to{opacity:0}}
@keyframes ng-window{0%{opacity:0}10%{opacity:1}86%{opacity:1}100%{opacity:0}}
@keyframes ng-pop-in{0%{opacity:0;transform:scale(.2)}60%{opacity:1;transform:scale(1.1)}100%{opacity:1;transform:scale(1)}}
@keyframes ng-scroll{from{transform:translateY(0)}to{transform:translateY(-54px)}}
@keyframes ng-pour{0%{opacity:0;transform:translate(36px,4px) scale(.4)}16%{opacity:1}50%{opacity:1;transform:translate(78px,-108px) scale(1)}100%{opacity:0;transform:translate(24px,-246px) scale(.95)}}
@keyframes ng-junk-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes ng-junk-out{from{opacity:1;transform:none}to{opacity:0;transform:translate(70px,-36px) rotate(28deg) scale(.4)}}
@keyframes ng-fog-out{from{opacity:1;transform:none}to{opacity:0;transform:translateX(48px) scale(1.08)}}
@keyframes ng-swoosh{0%{opacity:0;transform:translateX(-40px) scaleX(.35)}30%{opacity:1}100%{opacity:0;transform:translateX(28px) scaleX(1.05)}}
@keyframes ng-head-story{0%,44%{transform:translateY(1px) rotate(6deg)}56%,100%{transform:translateY(-1px) rotate(0)}}
@keyframes ng-story-bob{0%,100%{transform:translateY(0)}22%{transform:translateY(3px)}44%{transform:translateY(0)}72%{transform:translateY(-4px)}}
@keyframes ng-phone-out{from{opacity:1;transform:none}to{opacity:0;transform:translateY(22px) scale(.7)}}
@keyframes ng-guru-arrive{0%{opacity:0;transform:translate(-90px,-70px) scale(.35) rotate(-18deg)}62%{opacity:1;transform:translate(4px,6px) scale(1.06) rotate(3deg)}100%{opacity:1;transform:none}}
@keyframes ng-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes ng-wave{0%{transform:rotate(0)}30%{transform:rotate(-36deg)}65%{transform:rotate(22deg)}100%{transform:rotate(0)}}
@keyframes ng-wave-idle{0%,100%{transform:rotate(0)}50%{transform:rotate(-12deg)}}
@keyframes ng-twinkle{0%,100%{opacity:.35;transform:scale(.6)}50%{opacity:1;transform:scale(1.08)}}
@keyframes ng-spin{to{transform:rotate(360deg)}}
@keyframes ng-css-story-progress{from{transform:scaleX(0)}to{transform:scaleX(.72)}}
@keyframes ng-css-story-tip{from{transform:translateX(0)}to{transform:translateX(72%)}}
@keyframes ng-css-story-number{0%,10%{content:"0%"}11%,20%{content:"6%"}21%,30%{content:"12%"}31%,40%{content:"18%"}41%,50%{content:"24%"}51%,60%{content:"30%"}61%,70%{content:"36%"}71%,80%{content:"42%"}81%,90%{content:"48%"}91%,100%{content:"72%"}}
@keyframes ng-css-title{0%,49%{opacity:0}50%,100%{opacity:1}}
@keyframes ng-css-story-copy{0%,44%{content:"घंटों फ़ोन... पर सीखा क्या?"}45%,54%{content:"अब आया नन्हे गुरु!"}55%,79%{content:"सोचो, पूछो, सीखो"}80%,100%{content:"सिर्फ़ फ़ोन मत दीजिए, सीखने की वजह दीजिए।"}}
@keyframes ng-css-story-copy-en{0%,44%{content:"Hours on the phone... what was learnt?"}45%,54%{content:"Here comes Nanhe Guru!"}55%,79%{content:"Think, ask, learn"}80%,100%{content:"Don't just give your child a phone. Give them a reason to learn."}}

@media (max-height:700px) and (orientation:portrait){.ng-story{grid-template-rows:48px minmax(0,1fr) 58px 62px}.ng-story-art{height:50dvh;width:min(92vw,360px)}.ng-story-copy{min-height:58px;font-size:18px}.ng-story-progress{grid-template-columns:minmax(0,1fr) 44px}}
@media (orientation:landscape) and (max-height:600px){.ng-story{grid-template-columns:minmax(0,1fr) minmax(180px,240px);grid-template-rows:48px minmax(0,1fr) 56px;padding:8px 16px}.ng-story-title{grid-column:1/-1}.ng-story-stage{grid-row:2;grid-column:1}.ng-story-art{width:min(52vw,350px);height:250px}.ng-story-copy{grid-row:2;grid-column:2;align-self:center;min-height:70px;width:auto;font-size:18px}.ng-story-progress{grid-row:3;grid-column:1/-1}}
@media (prefers-reduced-motion:reduce){
  .ng-story *{animation:none!important;transition-duration:.15s!important}
  .ng-fog,.ng-stream,.ng-swoosh,.ng-shade,.ng-phone,.ng-face-tired,.ng-face-wow,.ng-bg-dull{opacity:0!important}
  .ng-bright,.ng-book,.ng-guru,.ng-sun,.ng-sparkles,.ng-face-happy,.ng-learn{opacity:1!important}
  .ng-head{transform:translateY(-1px)!important}
}
`;
