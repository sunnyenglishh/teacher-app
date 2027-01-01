'use client';
import { useEffect, useRef, useState } from 'react';

type Props = {
  progress: number;          // real asset progress, 0..1
  ready: boolean;            // first scene can be shown
  onDone: () => void;
  onRetry?: () => void;
};

const MANE = Array.from({ length: 12 }, (_, i) => ({
  x: Math.round(50 + 30 * Math.cos((i * Math.PI) / 6)),
  y: Math.round(50 + 30 * Math.sin((i * Math.PI) / 6)),
  c: i % 2 ? '#D97706' : '#F59E0B',
}));

export default function NanheGuruLoader({ progress, ready, onDone, onRetry }: Props) {
  const [leaving, setLeaving] = useState(false);
  const [slow, setSlow] = useState<0 | 1 | 2>(0);
  const born = useRef(0);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    born.current = Date.now();
    const a = setTimeout(() => setSlow(1), 3000);
    const b = setTimeout(() => setSlow(2), 12000);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);

  useEffect(() => {
    if (!ready) return;
    let end: ReturnType<typeof setTimeout>;
    const start = setTimeout(() => {
      setLeaving(true);
      end = setTimeout(() => done.current(), 300);
    }, Math.max(0, 800 - (Date.now() - born.current)));   // no flash on fast loads
    return () => { clearTimeout(start); clearTimeout(end); };
  }, [ready]);

  const p = ready ? 1 : Math.min(0.95, Math.max(0, progress || 0));
  const lit = Math.floor(p * 7);
  const copy = [
    ['क्लास सज रही है…', 'Getting class ready…'],
    ['बस थोड़ा सा और…', 'Just a little more…'],
    ['इंटरनेट धीमा लग रहा है', 'The internet seems slow'],
  ][slow];

  return (
    <div className={`ng${leaving ? ' ng-out' : ''}`}>
      <style>{css}</style>
      <svg className="ng-lion" viewBox="0 0 100 100" aria-hidden="true">
        {MANE.map((m, i) => <circle key={i} cx={m.x} cy={m.y} r="13" fill={m.c} />)}
        <circle cx="50" cy="50" r="31" fill="#D97706" />
        <circle cx="30" cy="28" r="8" fill="#FFD27A" /><circle cx="70" cy="28" r="8" fill="#FFD27A" />
        <circle cx="50" cy="51" r="28" fill="#FFD27A" />
        <g className="ng-eyes" fill="#2A1A12">
          <ellipse cx="39" cy="46" rx="4" ry="5.5" /><ellipse cx="61" cy="46" rx="4" ry="5.5" />
        </g>
        <ellipse cx="44" cy="62" rx="9" ry="7" fill="#FFF3DA" /><ellipse cx="56" cy="62" rx="9" ry="7" fill="#FFF3DA" />
        <path d="M44 55Q50 52 56 55Q54 61 50 62Q46 61 44 55Z" fill="#5C2D16" />
        <path d="M44 69Q50 75 56 69" fill="none" stroke="#5C2D16" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <h1><span lang="hi">नन्हे गुरु</span><small>Nanhe Guru</small></h1>
      <div className="ng-stars" role="progressbar" aria-label="Loading"
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)}>
        {Array.from({ length: 7 }, (_, i) => <i key={i} className={i < lit ? 'on' : ''}>★</i>)}
      </div>
      <p aria-live="polite"><span lang="hi">{copy[0]}</span><br />{copy[1]}</p>
      {slow === 2 && !ready && onRetry && <button onClick={onRetry}>फिर कोशिश करें · Retry</button>}
    </div>
  );
}

const css = `
.ng{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;
gap:16px;padding:calc(24px + env(safe-area-inset-top,0px)) 24px calc(24px + env(safe-area-inset-bottom,0px));
box-sizing:border-box;background:#0c1220;color:#FFF8E7;text-align:center;transition:opacity .3s;
font-family:var(--font-baloo,'Baloo 2'),system-ui,sans-serif}
.ng-out{opacity:0;pointer-events:none}
.ng-lion{width:min(44vw,176px);animation:ng-b 2.4s ease-in-out infinite}
.ng-eyes{transform-origin:50px 46px;animation:ng-k 3.2s infinite}
.ng h1{margin:0;font-size:40px;line-height:1.3;color:#FBBF24}
.ng small{display:block;font-size:18px;color:#FFF8E7}
.ng-stars{display:flex;gap:10px;font-size:26px}
.ng-stars i{font-style:normal;color:#334155;transition:color .3s,transform .3s}
.ng-stars i.on{color:#FFE27A;transform:scale(1.15)}
.ng p{margin:0;font-size:16px;line-height:1.6;min-height:52px}
.ng button{min-height:48px;padding:0 24px;border:0;border-radius:24px;background:#FBBF24;color:#0c1220;font-family:inherit;font-size:16px;font-weight:700}
@keyframes ng-b{50%{transform:translateY(-8px)}}
@keyframes ng-k{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
@media (prefers-reduced-motion:reduce){.ng *{animation:none!important;transition:none!important}.ng{transition:opacity .2s}}
`;
