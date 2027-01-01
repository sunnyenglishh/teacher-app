'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';

type Props = {
  progress: number;
  ready: boolean;
  lang?: 'hi' | 'en';
  failed?: boolean;
  firstLaunch?: boolean;
  onDone?: () => void;
  onRetry?: () => void;
};

const COPY = {
  hi: {
    before: 'घंटों फ़ोन... पर सीखा क्या?',
    transform: 'अब आया नन्हे गुरु!',
    after: 'सोचो, पूछो, सीखो',
    final: 'सिर्फ़ फ़ोन मत दीजिए, सीखने की वजह दीजिए।',
    retry: 'फिर कोशिश करें',
    retryText: 'लोड होने में थोड़ा समय लग रहा है।',
  },
  en: {
    before: 'Hours on the phone... what was learnt?',
    transform: 'Here comes Nanhe Guru!',
    after: 'Think, ask, learn',
    final: "Don't just give your child a phone. Give them a reason to learn.",
    retry: 'Try again',
    retryText: 'This is taking a little longer.',
  },
};

export default function NanheGuruLoader({
  progress,
  ready,
  lang = 'hi',
  failed = false,
  firstLaunch = true,
  onDone,
  onRetry,
}: Props) {
  const [displayedProgress, setDisplayedProgress] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const bornAt = useRef(performance.now());
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => setHydrated(true), []);

  useEffect(() => {
    if (!ready) return;
    if (!firstLaunch) {
      const fade = window.setTimeout(() => setLeaving(true), 120);
      const end = window.setTimeout(() => done.current?.(), 420);
      return () => {
        clearTimeout(fade);
        clearTimeout(end);
      };
    }

    const fade = window.setTimeout(() => setLeaving(true), 1500);
    const end = window.setTimeout(() => done.current?.(), 1800);
    return () => {
      clearTimeout(fade);
      clearTimeout(end);
    };
  }, [ready, firstLaunch]);

  useEffect(() => {
    const tick = () => {
      const elapsed = Math.max(0, performance.now() - bornAt.current);
      const elapsedFloor = firstLaunch ? Math.min(1, elapsed / 5000) : 0;
      const realTarget = ready ? 1 : Math.min(0.99, Math.max(0, progress));
      const target = ready
        ? 1
        : firstLaunch
          ? Math.max(realTarget, elapsedFloor)
          : realTarget;

      setDisplayedProgress((current) => {
        if (target <= current) return current;
        const next = current + (target - current) * 0.045;
        return Math.min(target, Math.max(current, next));
      });
    };

    tick();
    const timer = window.setInterval(tick, 50);
    return () => window.clearInterval(timer);
  }, [progress, ready, firstLaunch]);

  const percentage = ready ? 100 : Math.round(displayedProgress * 100);
  const stage: 'before' | 'transform' | 'after' = !firstLaunch
    ? 'after'
    : percentage < 45
      ? 'before'
      : percentage < 55
        ? 'transform'
        : 'after';
  const copy = COPY[lang];

  let storyText = copy.before;
  if (stage === 'transform') storyText = copy.transform;
  if (stage === 'after') storyText = percentage >= 100 ? copy.final : copy.after;

  const skip = () => {
    if (!ready) return;
    setLeaving(true);
    window.setTimeout(() => done.current?.(), 300);
  };

  return (
    <div
      className={`ng-story ng-story-${stage}${hydrated ? ' ng-hydrated' : ''}${leaving ? ' ng-leaving' : ''}`}
      role="status"
      aria-live="polite"
      onPointerDown={ready ? skip : undefined}
      aria-label={lang === 'hi' ? 'नन्हे गुरु लोड हो रहा है' : 'Nanhe Guru is loading'}
    >
      <style>{css}</style>

      <header className="ng-story-title" lang={lang === 'hi' ? 'hi' : 'en'}>
        {stage === 'before' ? (
          <span aria-hidden="true" />
        ) : (
          <h1>{lang === 'hi' ? 'नन्हे गुरु' : 'Nanhe Guru'}</h1>
        )}
      </header>

      <main className="ng-story-stage">
        <svg
          className="ng-story-art"
          viewBox="0 0 300 300"
          role="img"
          aria-label={lang === 'hi'
            ? 'फ़ोन से पढ़ने और सीखने की कहानी'
            : 'A story from phone distraction to learning'}
        >
          <defs>
            <linearGradient id="ng-bg-before" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#334155" />
              <stop offset="1" stopColor="#1e293b" />
            </linearGradient>
            <linearGradient id="ng-shirt" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#38bdf8" />
              <stop offset="1" stopColor="#10b981" />
            </linearGradient>
            <filter id="ng-soft-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="5" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>

          <g className="ng-junk-cloud" aria-hidden="true">
            <path d="M55 92 C38 74 52 48 78 48 C89 27 123 31 132 48 C158 34 180 54 172 76 C198 78 205 105 186 119 C199 145 173 163 150 148 C133 169 101 158 96 140 C69 154 41 135 49 112 C39 105 43 97 55 92Z" fill="#3b4658" opacity=".92" />
            <g className="ng-junk-card ng-junk-card-1">
              <rect x="62" y="61" width="44" height="28" rx="7" fill="#64748b" />
              <circle cx="75" cy="75" r="4" fill="#94a3b8" />
              <rect x="84" y="70" width="14" height="4" rx="2" fill="#94a3b8" />
            </g>
            <g className="ng-junk-card ng-junk-card-2">
              <rect x="120" y="46" width="46" height="31" rx="8" fill="#64748b" />
              <path d="M131 65l7-9 8 6 9-10" fill="none" stroke="#94a3b8" strokeWidth="3" strokeLinecap="round" />
            </g>
            <g className="ng-junk-card ng-junk-card-3">
              <rect x="166" y="78" width="35" height="28" rx="7" fill="#64748b" />
              <text x="183" y="98" fill="#d1d5db" fontSize="17" textAnchor="middle">•••</text>
            </g>
            <g className="ng-junk-card ng-junk-card-4">
              <rect x="91" y="99" width="48" height="30" rx="8" fill="#526174" />
              <circle cx="115" cy="114" r="8" fill="#94a3b8" />
            </g>
            <g className="ng-junk-dot" fill="#94a3b8">
              <circle cx="74" cy="112" r="5" />
              <circle cx="154" cy="122" r="4" />
            </g>
            <path d="M58 142c14-16 28 12 42-4s25 14 38-2" fill="none" stroke="#78879a" strokeWidth="5" strokeLinecap="round" />
            <circle cx="197" cy="108" r="8" fill="#ef4444" opacity=".8" />
          </g>

          <circle className="ng-gold-wave" cx="150" cy="188" r="18" fill="none" stroke="#ffb800" strokeWidth="8" opacity="0" />

          <g className="ng-child" transform="translate(150 178)">
            <ellipse cx="0" cy="96" rx="70" ry="18" fill="#0f172a" opacity=".28" />
            <path d="M-54 96c4-42 25-65 54-65s50 23 54 65Z" fill="url(#ng-shirt)" />
            <path d="M-42 92c18 9 66 9 84 0" fill="none" stroke="#e2e8f0" strokeWidth="5" opacity=".7" />

            <g className="ng-head">
              <ellipse cx="-47" cy="-5" rx="10" ry="17" fill="#a86643" />
              <ellipse cx="47" cy="-5" rx="10" ry="17" fill="#a86643" />
              <circle cx="0" cy="-8" r="49" fill="#bc7a50" />
              <path d="M-45-33C-37-61 6-69 35-48c12 9 16 20 14 33-8-15-26-24-47-21-18 2-34 10-47 23Z" fill="#171821" />
              <path d="M-31-48c8-16 25-20 39-15" fill="none" stroke="#2f2f36" strokeWidth="7" strokeLinecap="round" />
              <ellipse cx="-17" cy="-7" rx="4" ry="5" fill="#1e293b" />
              <ellipse cx="17" cy="-7" rx="4" ry="5" fill="#1e293b" />
              <g className="ng-face-bored">
                <path d="M-17 28c10-5 24-5 34 0" fill="none" stroke="#7f3f2f" strokeWidth="4" strokeLinecap="round" />
                <path d="M-24-18c7-5 13-5 18 0M6-18c7-5 13-5 18 0" fill="none" stroke="#1e293b" strokeWidth="3" strokeLinecap="round" />
              </g>
              <g className="ng-face-surprised">
                <ellipse cx="-17" cy="-7" rx="7" ry="9" fill="#fff" />
                <ellipse cx="17" cy="-7" rx="7" ry="9" fill="#fff" />
                <ellipse cx="-17" cy="-6" rx="4" ry="5" fill="#1e293b" />
                <ellipse cx="17" cy="-6" rx="4" ry="5" fill="#1e293b" />
                <ellipse cx="0" cy="29" rx="9" ry="11" fill="#fff" />
              </g>
              <g className="ng-face-happy">
                <path d="M-20 0c5 5 10 5 15 0M5 0c5 5 10 5 15 0" fill="none" stroke="#1e293b" strokeWidth="4" strokeLinecap="round" />
                <path d="M-18 20c10 12 26 12 36 0Z" fill="#fff" />
                <path d="M-18 20c10 12 26 12 36 0" fill="none" stroke="#7f3f2f" strokeWidth="3" strokeLinecap="round" />
              </g>
            </g>

            <g className="ng-phone">
              <rect x="-31" y="10" rx="9" width="62" height="106" fill="#111827" stroke="#94a3b8" strokeWidth="3" />
              <rect className="ng-phone-screen" x="-26" y="18" rx="6" width="52" height="88" fill="#64748b" />
              <circle cx="0" cy="111" r="4" fill="#cbd5e1" />
              <path className="ng-phone-glow" d="M-18 22h36v82h-36z" fill="#22b8f0" opacity=".15" />
            </g>

            <g className="ng-answer" aria-hidden="true">
              <rect x="-49" y="52" width="98" height="48" rx="12" fill="#f8fafc" />
              <text x="-25" y="82" fill="#334155" fontSize="16" fontWeight="800">2 + 2 =</text>
              <circle cx="38" cy="76" r="14" fill="#10b981" />
              <path d="M30 76l6 6 12-14" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </g>

          <g className="ng-learning-items" aria-hidden="true">
            <g className="ng-learning-item ng-item-1"><circle cx="38" cy="150" r="18" fill="#dbeafe" /><text x="38" y="157" textAnchor="middle" fill="#2563eb" fontSize="22" fontWeight="900">अ</text></g>
            <g className="ng-learning-item ng-item-2"><circle cx="70" cy="78" r="18" fill="#dcfce7" /><text x="70" y="85" textAnchor="middle" fill="#16a34a" fontSize="20" fontWeight="900">A</text></g>
            <g className="ng-learning-item ng-item-3"><circle cx="230" cy="82" r="18" fill="#fef3c7" /><text x="230" y="89" textAnchor="middle" fill="#b45309" fontSize="18" fontWeight="900">1+2</text></g>
            <g className="ng-learning-item ng-item-4"><circle cx="260" cy="150" r="18" fill="#ede9fe" /><text x="260" y="157" textAnchor="middle" fill="#7c3aed" fontSize="24" fontWeight="900">?</text></g>
            <g className="ng-learning-item ng-item-5"><circle cx="54" cy="218" r="18" fill="#cffafe" /><text x="54" y="225" textAnchor="middle" fill="#0891b2" fontSize="21" fontWeight="900">क</text></g>
            <g className="ng-learning-item ng-item-6"><circle cx="246" cy="220" r="18" fill="#dcfce7" /><text x="246" y="227" textAnchor="middle" fill="#16a34a" fontSize="22" fontWeight="900">✓</text></g>
            <g className="ng-learning-item ng-item-7"><circle cx="82" cy="132" r="14" fill="#fef9c3" /><path d="M82 120v24M70 132h24" stroke="#d97706" strokeWidth="4" strokeLinecap="round" /></g>
            <g className="ng-learning-item ng-item-8"><circle cx="218" cy="132" r="14" fill="#fee2e2" /><text x="218" y="138" textAnchor="middle" fill="#dc2626" fontSize="18" fontWeight="900">●</text></g>
          </g>

          <g className="ng-bulb" filter="url(#ng-soft-glow)" aria-hidden="true">
            <circle cx="150" cy="55" r="20" fill="#fff3b0" />
            <path d="M150 41c-8 0-14 6-14 14 0 6 3 10 8 13v7h12v-7c5-3 8-7 8-13 0-8-6-14-14-14Z" fill="#ffb800" />
            <path d="M146 75h8M147 81h6" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
          </g>
        </svg>
      </main>

      <div className="ng-story-copy" aria-live="polite">{storyText}</div>

      <footer className="ng-story-progress">
        {failed ? (
          <div className="ng-story-failure" role="alert">
            <span>{copy.retryText}</span>
            {onRetry && <button type="button" onClick={(event) => { event.stopPropagation(); onRetry(); }}>{copy.retry}</button>}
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
              <span className="ng-story-bar-fill" style={{ transform: `scaleX(${displayedProgress})` }} />
              <span className="ng-story-bar-tip" style={{ left: `clamp(0px, calc(${percentage}% - 9px), calc(100% - 18px))` }}>
                ★
              </span>
            </div>
            <strong>{percentage}%</strong>
          </>
        )}
      </footer>
    </div>
  );
}

const css = `
.ng-story{position:fixed;inset:0;z-index:9999;overflow:hidden;display:grid;grid-template-rows:clamp(44px,9dvh,72px) minmax(0,1fr) auto clamp(58px,10dvh,82px);box-sizing:border-box;padding:max(8px,env(safe-area-inset-top,0px)) max(14px,env(safe-area-inset-right,0px)) max(10px,env(safe-area-inset-bottom,0px)) max(14px,env(safe-area-inset-left,0px));background:linear-gradient(150deg,#0E1428 0%,#182140 100%);color:#F3E9B8;font-family:var(--font-baloo,var(--font-mukta),system-ui,sans-serif);text-align:center;opacity:1;transition:opacity .3s ease}
.ng-story-before{background:linear-gradient(150deg,#202936 0%,#182140 100%)}
.ng-story-transform{background:radial-gradient(circle at 50% 55%,rgba(255,184,0,.22),transparent 28%),linear-gradient(150deg,#18284a 0%,#182140 100%)}
.ng-story-after{background:radial-gradient(circle at 50% 48%,rgba(16,185,129,.16),transparent 34%),linear-gradient(150deg,#10283b 0%,#182140 100%)}
.ng-leaving{opacity:0;pointer-events:none}
.ng-story-title{display:flex;align-items:center;justify-content:center;min-height:0}
.ng-story-title h1{margin:0;color:#FFB800;font-size:clamp(32px,9vw,48px);line-height:1;font-weight:900;white-space:nowrap;animation:ng-title-fade .45s ease-out both}
.ng-story-stage{position:relative;width:min(100%,430px);min-height:0;margin:0 auto;display:flex;align-items:center;justify-content:center}
.ng-story-art{display:block;width:min(92vw,430px);height:min(56dvh,520px);max-height:520px;overflow:visible;filter:saturate(.58)}
.ng-story-after .ng-story-art,.ng-story-transform .ng-story-art{filter:saturate(1)}
.ng-child{transform-origin:150px 178px}
.ng-story-before .ng-child{transform:translateY(4px) rotate(-2deg);opacity:.92}
.ng-story-transform .ng-child{animation:ng-child-up .55s ease-out both}
.ng-story-after .ng-child{animation:ng-child-after 2.8s ease-in-out infinite}
.ng-head{transform-origin:0 -8px}
.ng-story-before .ng-head{transform:translateY(8px) rotate(8deg)}
.ng-story-transform .ng-head{transform:translateY(-4px) rotate(-2deg);transition:transform .55s ease}
.ng-story-after .ng-head{transform:translateY(-8px);transition:transform .55s ease}
.ng-phone{transform-origin:0 60px}
.ng-story-before .ng-phone{transform:rotate(-4deg)}
.ng-story-after .ng-phone{transform:scale(.92)}
.ng-phone-screen{transition:fill .45s ease}
.ng-story-before .ng-phone-screen{fill:#64748b}
.ng-story-after .ng-phone-screen{fill:#22b8f0}
.ng-phone-glow{transition:opacity .45s ease}
.ng-story-after .ng-phone-glow{opacity:.5}
.ng-face-bored,.ng-face-surprised,.ng-face-happy{opacity:0;transition:opacity .25s ease}
.ng-story-before .ng-face-bored{opacity:1}
.ng-story-transform .ng-face-surprised{opacity:1}
.ng-story-after .ng-face-happy{opacity:1}
.ng-junk-cloud{transform-origin:150px 110px;opacity:1;transition:opacity .45s ease,transform .55s ease}
.ng-junk-card{transform-origin:center;animation:ng-junk-drift 2.4s ease-in-out infinite alternate}
.ng-junk-card-2{animation-delay:.2s}.ng-junk-card-3{animation-delay:.35s}.ng-junk-card-4{animation-delay:.5s}
.ng-story-before .ng-junk-cloud{opacity:1;transform:scale(.92)}
.ng-story-transform .ng-junk-cloud{opacity:0;transform:scale(1.12) translateX(180px)}
.ng-story-after .ng-junk-cloud{opacity:0;transform:scale(.7) translateX(220px)}
.ng-gold-wave{transform-origin:150px 188px}
.ng-story-transform .ng-gold-wave{animation:ng-gold-wave .7s ease-out both}
.ng-learning-items{opacity:0}
.ng-story-after .ng-learning-items{opacity:1}
.ng-learning-item{opacity:0;transform-origin:center;transform-box:fill-box}
.ng-story-after .ng-learning-item{animation:ng-item-rise .55s cubic-bezier(.2,.9,.3,1.2) forwards}
.ng-story-after .ng-item-1{animation-delay:.05s}.ng-story-after .ng-item-2{animation-delay:.12s}.ng-story-after .ng-item-3{animation-delay:.19s}.ng-story-after .ng-item-4{animation-delay:.26s}.ng-story-after .ng-item-5{animation-delay:.33s}.ng-story-after .ng-item-6{animation-delay:.40s}.ng-story-after .ng-item-7{animation-delay:.47s}.ng-story-after .ng-item-8{animation-delay:.54s}
.ng-bulb{opacity:0}
.ng-story-after .ng-bulb{animation:ng-bulb-glow 1.2s .55s ease-in-out infinite alternate}
.ng-answer{opacity:0;transform-origin:center;transform-box:fill-box}
.ng-story-after .ng-answer{animation:ng-answer-in .55s 1s ease-out forwards}
.ng-story-copy{min-height:54px;width:min(92vw,430px);margin:0 auto;display:flex;align-items:center;justify-content:center;color:#F3E9B8;font-size:clamp(18px,4.6vw,21px);line-height:1.25;font-weight:800;text-wrap:balance}
.ng-story-progress{position:relative;width:min(92vw,430px);margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr) 48px;align-items:start;gap:10px;padding-top:4px}
.ng-story-bar{position:relative;height:14px;border-radius:999px;background:rgba(243,233,184,.14);overflow:visible}
.ng-story-bar-fill{position:absolute;inset:0;border-radius:999px;transform-origin:left center;transition:transform .18s ease-out;background:#94a3b8;animation:ng-css-story-progress 5s cubic-bezier(.2,.75,.25,1) forwards}
.ng-story.ng-hydrated .ng-story-bar-fill{animation:none}
.ng-story-transform .ng-story-bar-fill{background:linear-gradient(90deg,#94a3b8,#FFB800)}
.ng-story-after .ng-story-bar-fill{background:linear-gradient(90deg,#FFB800,#10B981)}
.ng-story-bar-tip{position:absolute;top:-10px;width:18px;height:18px;display:grid;place-items:center;border-radius:50%;background:#94a3b8;color:#182140;font-size:10px;transition:left .18s ease-out;animation:ng-css-story-tip 5s cubic-bezier(.2,.75,.25,1) forwards}
.ng-story.ng-hydrated .ng-story-bar-tip{animation:none}
.ng-story-transform .ng-story-bar-tip{background:#FFB800}.ng-story-after .ng-story-bar-tip{background:#10B981;color:#fff}
.ng-story-progress>strong{position:relative;color:transparent;font-size:16px;line-height:14px;font-variant-numeric:tabular-nums;text-align:right}
.ng-story-progress>strong::before{content:"0%";animation:ng-css-story-number 5s steps(1,end) forwards}
.ng-story.ng-hydrated .ng-story-progress>strong{color:#F3E9B8}
.ng-story.ng-hydrated .ng-story-progress>strong::before{display:none}
.ng-story-failure{grid-column:1/-1;display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;font-size:15px;font-weight:800}
.ng-story-failure button{min-height:44px;border:0;border-radius:22px;padding:0 18px;background:#FFB800;color:#182140;font:inherit;font-weight:900;cursor:pointer}
html[data-ng-loader-seen="1"] .ng-story-before,html[data-ng-loader-seen="1"] .ng-story-transform{display:none}
html[data-ng-loader-seen="1"] .ng-story-after{display:grid}
@keyframes ng-title-fade{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:translateY(0)}}
@keyframes ng-junk-drift{from{transform:translateY(-2px) rotate(-1deg)}to{transform:translateY(4px) rotate(2deg)}}
@keyframes ng-gold-wave{0%{opacity:1;transform:scale(.5)}100%{opacity:0;transform:scale(8)}}
@keyframes ng-child-up{from{transform:translateY(8px) rotate(-2deg)}to{transform:translateY(-4px) rotate(0)}}
@keyframes ng-child-after{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-4px) rotate(.5deg)}}
@keyframes ng-item-rise{from{opacity:0;transform:translateY(24px) scale(.7)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes ng-bulb-glow{from{opacity:.65;transform:scale(.92)}to{opacity:1;transform:scale(1.08)}}
@keyframes ng-answer-in{from{opacity:0;transform:translateY(12px) scale(.8)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes ng-css-story-progress{from{transform:scaleX(0)}to{transform:scaleX(.72)}}
@keyframes ng-css-story-tip{from{left:-9px}to{left:calc(72% - 9px)}}
@keyframes ng-css-story-number{0%,10%{content:"0%"}11%,20%{content:"6%"}21%,30%{content:"12%"}31%,40%{content:"18%"}41%,50%{content:"24%"}51%,60%{content:"30%"}61%,70%{content:"36%"}71%,80%{content:"42%"}81%,90%{content:"48%"}91%,100%{content:"72%"}}
.ng-story:not(.ng-hydrated).ng-story-before{animation:ng-css-story-bg 5s linear forwards}
.ng-story:not(.ng-hydrated) .ng-story-title::before{content:"नन्हे गुरु";position:absolute;opacity:0;color:#FFB800;font-size:clamp(32px,9vw,48px);line-height:1;font-weight:900;animation:ng-css-title 5s steps(1,end) forwards}
.ng-story:not(.ng-hydrated) .ng-story-copy{position:relative;color:transparent}
.ng-story:not(.ng-hydrated) .ng-story-copy::before{content:"घंटों फ़ोन... पर सीखा क्या?";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#F3E9B8;animation:ng-css-story-copy 5s steps(1,end) forwards}
.ng-story:not(.ng-hydrated) .ng-junk-cloud{animation:ng-css-junk 5s linear forwards}
.ng-story:not(.ng-hydrated) .ng-gold-wave{animation:ng-css-gold 5s ease-out forwards}
.ng-story:not(.ng-hydrated) .ng-face-bored{animation:ng-css-face-bored 5s linear forwards}
.ng-story:not(.ng-hydrated) .ng-face-surprised{animation:ng-css-face-surprised 5s linear forwards}
.ng-story:not(.ng-hydrated) .ng-face-happy{animation:ng-css-face-happy 5s linear forwards}
.ng-story:not(.ng-hydrated) .ng-head{animation:ng-css-head 5s ease-in-out forwards}
.ng-story:not(.ng-hydrated) .ng-learning-item,.ng-story:not(.ng-hydrated) .ng-bulb,.ng-story:not(.ng-hydrated) .ng-answer{animation:ng-css-learning 5s ease-out forwards}
.ng-story:not(.ng-hydrated) .ng-learning-items{animation:ng-css-learning-parent 5s ease-out forwards}
html[data-ng-loader-seen="1"] .ng-story:not(.ng-hydrated){background:radial-gradient(circle at 50% 48%,rgba(16,185,129,.16),transparent 34%),linear-gradient(150deg,#10283b 0%,#182140 100%)}
html[data-ng-loader-seen="1"] .ng-story:not(.ng-hydrated) .ng-junk-cloud{opacity:0;animation:none!important}
html[data-ng-loader-seen="1"] .ng-story:not(.ng-hydrated) .ng-face-bored{opacity:0;animation:none!important}
html[data-ng-loader-seen="1"] .ng-story:not(.ng-hydrated) .ng-face-happy{opacity:1;animation:none!important}
html[data-ng-loader-seen="1"] .ng-story:not(.ng-hydrated) .ng-learning-items{opacity:1;animation:none!important}
html[data-ng-loader-seen="1"] .ng-story:not(.ng-hydrated) .ng-learning-item,html[data-ng-loader-seen="1"] .ng-story:not(.ng-hydrated) .ng-bulb,html[data-ng-loader-seen="1"] .ng-story:not(.ng-hydrated) .ng-answer{animation:none!important;opacity:1}
html[data-ng-loader-seen="1"] .ng-story:not(.ng-hydrated) .ng-story-copy::before{content:"सोचो, पूछो, सीखो";animation:none}
html[data-ng-loader-seen="1"] .ng-story:not(.ng-hydrated) .ng-story-title::before{opacity:1;content:"नन्हे गुरु";animation:none}
@keyframes ng-css-story-bg{0%,44%{background:linear-gradient(150deg,#202936 0%,#182140 100%)}45%,54%{background:radial-gradient(circle at 50% 55%,rgba(255,184,0,.22),transparent 28%),linear-gradient(150deg,#18284a 0%,#182140 100%)}55%,100%{background:radial-gradient(circle at 50% 48%,rgba(16,185,129,.16),transparent 34%),linear-gradient(150deg,#10283b 0%,#182140 100%)}}
@keyframes ng-css-title{0%,49%{opacity:0}50%,100%{opacity:1}}
@keyframes ng-css-story-copy{0%,44%{content:"घंटों फ़ोन... पर सीखा क्या?"}45%,54%{content:"अब आया नन्हे गुरु!"}55%,79%{content:"सोचो, पूछो, सीखो"}80%,100%{content:"सिर्फ़ फ़ोन मत दीजिए, सीखने की वजह दीजिए।"}}
@keyframes ng-css-junk{0%,44%{opacity:1;transform:scale(.92)}45%,54%{opacity:.45;transform:scale(1.05) translateX(40px)}55%,100%{opacity:0;transform:scale(.7) translateX(220px)}}
@keyframes ng-css-gold{0%,49%{opacity:0;transform:scale(.5)}50%{opacity:1;transform:scale(.5)}55%{opacity:0;transform:scale(8)}56%,100%{opacity:0}}
@keyframes ng-css-face-bored{0%,49%{opacity:1}50%,100%{opacity:0}}
@keyframes ng-css-face-surprised{0%,44%{opacity:0}45%,54%{opacity:1}55%,100%{opacity:0}}
@keyframes ng-css-face-happy{0%,54%{opacity:0}55%,100%{opacity:1}}
@keyframes ng-css-head{0%,44%{transform:translateY(8px) rotate(8deg)}45%,54%{transform:translateY(-4px) rotate(-2deg)}55%,100%{transform:translateY(-8px) rotate(0)}}
@keyframes ng-css-learning{0%,54%{opacity:0;transform:translateY(24px) scale(.7)}55%,100%{opacity:1;transform:translateY(0) scale(1)}}
@keyframes ng-css-learning-parent{0%,54%{opacity:0}55%,100%{opacity:1}}
@media (max-height:700px) and (orientation:portrait){.ng-story{grid-template-rows:48px minmax(0,1fr) 58px 62px}.ng-story-art{height:48dvh;width:min(88vw,330px)}.ng-story-copy{min-height:58px;font-size:18px}.ng-story-progress{grid-template-columns:minmax(0,1fr) 44px}}
@media (orientation:landscape) and (max-height:600px){.ng-story{grid-template-columns:minmax(0,1fr) minmax(180px,240px);grid-template-rows:48px minmax(0,1fr) 56px;padding:8px 16px}.ng-story-title{grid-column:1/-1}.ng-story-stage{grid-row:2;grid-column:1}.ng-story-art{width:min(52vw,350px);height:250px}.ng-story-copy{grid-row:2;grid-column:2;align-self:center;min-height:70px;width:auto;font-size:18px}.ng-story-progress{grid-row:3;grid-column:1/-1}}
@media (prefers-reduced-motion:reduce){.ng-story *{animation:none!important;transition-duration:.15s!important}.ng-story-transform .ng-gold-wave{opacity:.6;transform:scale(4)}}
`;
