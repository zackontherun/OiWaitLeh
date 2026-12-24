// A drunk thumb on thousands of nights: the referee in lib.mjs watches every step for a broken rule.
import test from 'node:test'; import assert from 'node:assert/strict';
import { play, solve, rng, STEP } from './lib.mjs';
const SEEDS = +(process.env.RIDES || 600), BASE = +(process.env.FROM || 0);
test(`${SEEDS} nights with a drunk thumb: no broken rule on any branch`, () => {
  const ends = {}; let stops = 0;
  for (let i = 0; i < SEEDS; i++) {
    const ride = 1 + (i % 12), seed = 5 + (BASE + i) * 104729, r = rng(seed), nerve = 0.2 + r() * 0.8, quick = r() < 0.4; let want = false, left = 0;
    const policy = (v, m, api) => { if (r() < 0.002) api.cancel(); if ((left -= STEP) <= 0) { want = r() < nerve; left = quick || r() < 0.15 ? r() * 0.9 : r() * 5; } if (r() < 0.003) want = solve(v); return want; };
    let p; try { p = play({ ride, seed, relaxed: i % 7 === 0 }, policy, { answers: i % 2 === 0 }); } catch (e) { e.message = `night ${ride} seed ${seed}: ${e.message}`; throw e; } stops += p.log.stops.length; assert.ok(p.done, 'always ends');
    const k = p.lost ? p.lost.cause : 'home ' + p.saved; ends[k] = (ends[k] || 0) + 1;
    if (p.lost) { const e = p.ride.evidence; if (p.lost.cause === 'between') continue; assert.ok(e && e.vm.loss === null && e.vm.people.every((q) => !q.wrong)); if (p.lost.cause === 'copy') assert.ok(e.focus.every((id) => e.vm.people.some((q) => q.id === id)), 'evidence holds both'); JSON.stringify(e); } else assert.equal(p.vm.end.missed.length, 4 - p.saved);
  }
  console.log(`  ${SEEDS} nights, ${stops} stops: ${JSON.stringify(ends)}`); for (const k of ['copy', 'pontianak', 'tall', 'alone', 'between', 'home 3', 'home 4']) assert.ok(ends[k] > 0, k);
});
