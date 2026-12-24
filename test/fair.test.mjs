// How long is a human being given? Every window measured by playing it.
import test from 'node:test'; import assert from 'node:assert/strict';
import { play, solve, rng, STEP, TUNING as T } from './lib.mjs';
const N = +(process.env.FAIR || 6), stops = {}, lateList = [], WALKS = { tail: 1, race: 1, echo: 1, balk: 1, tall: 1, slow: 1, pcopy: 1, pont: 1, tcopy: 1 };
for (let i = 0; i < N * 12; i++) {                               // collect real stops from perfect nights
  const o = { ride: 1 + (i % 12), seed: 9 + i * 7919, relaxed: i % 5 === 4 }, cp = [], p = play(o, solve, { until: (r) => { const c = r.vm.stop; if (cp.length <= c && c < 6) cp.push(r.checkpoint()); return false; } });
  p.log.stops.forEach((x, k) => { if (WALKS[x.kind]) (stops[x.kind] ||= []).push({ ...o, from: cp[k], stop: k, x }); });
}
const at = (x, policy, check = false) => play({ ride: x.ride, seed: x.seed, relaxed: x.relaxed, from: x.from }, policy, { check, until: (r) => r.vm.stop > x.stop || r.vm.phase === 'loss' || (r.vm.phase === 'travel' && r.vm.phaseT > 0.1 && x.stop === 5) });
const inYet = (r, m) => { if (m.in || r.vm.people.some((q) => q.phase === 'crossing')) { m.in = true; m.t = (m.t || 0) + STEP; } return m.t || 0; };
const where = (x) => `night ${x.ride} seed ${x.seed}${x.relaxed ? ' relaxed' : ''} stop ${x.stop} ${x.x.cast.map((c) => c.id + '/' + c.path).join('+')}`;
// Hold (from the start, or by `when`), let go this long after your neighbour is in: is everybody still human?
const lets = (x, late, when = () => true) => { const p = at(x, (v, m, r) => inYet(r, m) <= late && when(v, m)); assert.ok(p.log.events.some((e) => e.type === 'cross'), 'they got in: ' + where(x)); return !p.lost; };
const measure = (list, when, from = 0.5) => Math.min(...list.map((x) => { let t = from; while (t < 4 && lets(x, t, when)) t += 0.1; return t; }));

test('a copy behind your neighbour: 0.8 s to let go, at the very least', () => {
  for (const x of [...stops.tail, ...stops.balk, ...stops.echo]) for (const t of [0, 0.4, 0.8]) assert.ok(lets(x, t), where(x) + ' ' + t);
  console.log(`  ${stops.tail.length} tails, shortest window ${measure(stops.tail.slice(0, 40), undefined, 0.8).toFixed(1)} s; ${stops.balk.length} refusals to get in, ${measure(stops.balk, undefined, 0.8).toFixed(1)} s; ${stops.echo.length} echoes`);
});
test('letting go and holding again, any way you like, never shortens it', () => {
  let n = 0; for (const x of [...stops.tail, ...stops.balk]) for (let j = 0; j < 8; j++) {
    const r = rng(x.seed + j * 77 + x.stop), a = 0.9 + r() * 4, b = a + 0.2 + r() * 1.3, c = b + 0.3 + r() * 1.5, d = c + (j % 2 ? 0.2 + r() : 0); n++;
    const p = at(x, (v, m, api) => { m.s = (m.s || 0) + (v.open > 0 ? STEP : 0); return inYet(api, m) <= 0.8 && !((m.s > a && m.s < b) || (m.s > c && m.s < d)); }, true); assert.equal(p.lost, null, `${where(x)} let go ${a.toFixed(2)} held ${b.toFixed(2)} again ${c.toFixed(2)} ${d.toFixed(2)}`);
  }
  console.log(`  ${n} dithered arrivals, none shortened`);
});
test('the Pontianak: a racing neighbour leaves you 1.1 s; relaxed more; hold on and she is in; let go and she is not', () => {
  for (const x of stops.race) { assert.ok(lets(x, x.relaxed ? 1.6 : 1.1), where(x)); const p = at(x, () => true, true); assert.equal(p.lost && p.lost.cause, 'pontianak', where(x)); assert.ok(p.log.events.filter((e) => e.type === 'cross').length === 1); assert.ok(p.ride.evidence.vm.ghost.d > 0 && p.ride.evidence.focus[0] === 'pontianak'); }
  const strides = (r) => stops.race.concat(stops.pont).filter((x) => x.ride === r && !x.relaxed).map((x) => at(x, () => true).log.events.filter((e) => e.type === 'stride').length); assert.ok(strides(2).every((n) => n >= 5 && n <= 6), 'night 2: ' + strides(2)); 
  for (const x of stops.pont) { const calm = at(x, () => false); assert.equal(calm.lost, null); const o = calm.log.events, len = o.find((e) => e.type === 'door_shut').t - o.find((e) => e.type === 'door_opening').t; assert.ok(len < (x.relaxed ? 7 : 5.1)); assert.equal(at(x, () => true).lost.cause, 'pontianak'); }
  console.log(`  ${stops.race.length} races, shortest window ${measure(stops.race.filter((x) => !x.relaxed), undefined, 1.1).toFixed(1)} s, relaxed ${measure(stops.race.filter((x) => x.relaxed), undefined, 1.1).toFixed(1)} s`);
});
test('Uncle Sim is too slow: you cannot save him by holding, you can see it in time, and he is on the stairs afterwards', () => {
  let sight = 9; for (const x of stops.slow) {
    const p = at(x, () => true); assert.equal(p.lost.cause, 'pontianak', where(x)); assert.equal(p.log.events.filter((e) => e.type === 'cross').length, 0); const e = p.log.events, l = e.find((y) => y.type === 'loss').t; sight = Math.min(sight, l - e.find((y) => y.type === 'say').t);
    assert.ok(p.vm.people.find((q) => q.id === 'sim').d > 0.9, 'not nearly: ' + where(x)); const q = play(x, solve, { latency: 0.35 }); assert.ok(q.log.events.some((y) => y.type === 'missed' && y.who === 'sim')); assert.equal(q.saved, 4, 'he walked, and he is home');
  }
  console.log(`  ${stops.slow.length} times; both in sight for at least ${sight.toFixed(1)} s before it is over`); assert.ok(stops.slow.length > 2 && sight > 3);
});
test('the tall one: hold from the start and you lose; hold late and you have 0.9 s to spare; you can see it coming', () => {
  const late = (d) => (v, m) => { if (v.closing) m.c = true; if (m.c) m.w = (m.w || 0) + STEP; return m.w > d; }; let warn = 9, wins = 0;
  for (const x of stops.tall) {
    const p = at(x, () => true, true); assert.equal(p.lost && p.lost.cause, 'tall', where(x)); const e = p.log.events; warn = Math.min(warn, e.find((y) => y.type === 'loss').t - e.find((y) => y.type === 'ghost' && y.state === 'near').t);
    for (const d of [0, 0.35]) assert.ok(lets(x, 0.9, late(d)), where(x) + ' held ' + d + ' s after the doors began to shut');
    // somebody who has never seen it: holds at once, lets go when the fingers come in, holds again when the doors have nearly met
    const q = at(x, (v, m, r) => { if (inYet(r, m) > 0.35) return false; const bend = v.ghost ? v.ghost.bend : 0; if (bend > 0.42) m.fear = true; if (m.fear && v.open < 0.62) { m.fear = false; m.brave = true; } return !m.fear || (m.brave && bend < 0.8); }); if (!q.lost && q.log.events.some((y) => y.type === 'cross')) wins++;
  }
  console.log(`  ${stops.tall.length} times; ${measure(stops.tall.filter((x) => !x.relaxed), late(0.35), 0.9).toFixed(1)} s to spare for a late hold; it shows ${warn.toFixed(1)} s before the end; frightened first-timer who holds, lets go and holds again wins ${Math.round((100 * wins) / stops.tall.length)}%`); assert.ok(warn >= 1.2 && wins > stops.tall.length * 0.8);
});
test('a copy with a ghost behind it: doing nothing is right', () => { for (const x of [...stops.pcopy, ...stops.tcopy]) { assert.equal(at(x, () => false).lost, null); assert.ok(at(x, () => true).lost, where(x)); } });
