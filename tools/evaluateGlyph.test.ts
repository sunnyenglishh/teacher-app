import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateGlyphAttempt as ev, nextSlateProgress, freshSlateProgress, type Pt } from '../src/lib/evaluateGlyph';

const line = (x0: number, y0: number, x1: number, y1: number): Pt[] =>
  Array.from({ length: 21 }, (_, i) => ({ x: x0 + (x1 - x0) * i / 20, y: y0 + (y1 - y0) * i / 20 }));
const F = [line(30, 20, 30, 80), line(30, 20, 70, 20), line(30, 50, 60, 50)];
const HI = [line(35, 45, 65, 45), line(65, 22, 65, 80), line(25, 22, 75, 22)]; // synthetic, with top bar
const o = { band: '5-6' as const, stage: 1 as const, isHindi: false };

test('wobbly, wrong-order, reversed F still passes (no order bonus)', () => {
  const w = [F[2], F[1], [...F[0]].reverse()].map(s => s.map((p, i) => ({ x: p.x + (i % 2 ? 4 : -2), y: p.y + 3 })));
  const r = ev(w, F, o);
  assert.equal(r.passed, true); assert.equal(r.schoolOrder, false);
  assert.equal(ev(F, F, o).schoolOrder, true);
});
test('missing shirorekha is named', () => {
  const r = ev([HI[0], HI[1]], HI, { ...o, isHindi: true });
  assert.equal(r.state, 'missing_shirorekha'); assert.deepEqual(r.missing, [2]);
});
test('scribble never passes, in any band', () => {
  const z = Array.from({ length: 12 }, (_, i) => line(20, 18 + i * 6, 80, 24 + i * 6)).flat();
  for (const band of ['3-4', '5-6', '7-8', '9-10'] as const)
    assert.equal(ev([z], F, { ...o, band }).state, 'too_messy_scribble');
});
test('E is not accepted as F; tiny F is too_small; missing bar is named', () => {
  assert.equal(ev([...F, line(30, 80, 70, 80)], F, o).passed, false);
  assert.equal(ev(F.map(s => s.map(p => ({ x: p.x * 0.35 + 30, y: p.y * 0.35 + 30 }))), F, o).state, 'too_small');
  assert.equal(ev([F[0], F[1]], F, o).state, 'missing_one_stroke');
});
test('memory stage forgives offset; three fails step the guide back up', () => {
  const moved = F.map(s => s.map(p => ({ x: p.x + 20, y: p.y + 10 })));
  assert.equal(ev(moved, F, { ...o, stage: 3 }).state, 'passed_freehand');
  let p = { ...freshSlateProgress(), stage: 3 as 1 | 2 | 3 };
  const bad = ev([F[0]], F, o);
  for (let i = 0; i < 3; i++) p = nextSlateProgress(p, bad, '5-6', '2027-01-01');
  assert.equal(p.stage, 2);
});
