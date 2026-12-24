// The first ride: every branch, by every habit a thumb can have.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createRide, play, solve, curious, nothing, see, count, TUNING as T, signature } from './lib.mjs';

const crossed = (r) => r.vm.people.some((p) => p.phase === 'crossing');
const HABITS = {
  nothing,
  'snap shut': (v, m) => { m.n = (m.n || 0) + (v.open >= 1 ? 1 : 0); return m.n > 2 && m.n < 16; },
  'hold to the end': (v) => v.lit,
  'hold until one is in': (v, m, r) => !(m.in = m.in || crossed(r)),
  'let go a second late': (v, m, r) => { if (crossed(r)) m.c = (m.c || 0) + 1; return !(m.c > 60); },
  'let go too early': (v, m) => { if (v.coming.some((c) => c.d < 1.8)) m.off = true; return !m.off; },
  'grab closing doors': (v, m, r) => { if (v.closing && v.open < 0.4) m.on = true; return !!m.on && !crossed(r); },
  solve,
};
test('ride 1: every decision at every stop, from every state it can lead to', () => {
  const seen = new Map(), ends = {}, kinds = new Set(); let stops = 0; const losses = {}; const queue = [null];
  while (queue.length) {
    const from = queue.pop();
    for (const [name, habit] of Object.entries(HABITS)) {
      const at = from ? from.stop : 0, p = play({ ride: 1, seed: 1, from }, habit, { until: (r) => r.vm.stop > at && r.vm.phase !== 'travel' }); stops++;
      for (const x of p.log.stops) kinds.add(at + ' ' + signature(x) + (x.signal ? ' (' + x.signal.by + ' asks, ' + (x.signal.right ? 'right' : 'wrong') + ')' : ''));
      if (p.lost) { losses[p.lost.cause] = (losses[p.lost.cause] || 0) + 1; if (p.lost.cause === 'copy') assert.equal(p.log.stops[0].cast.some((c) => c.copy), true); assert.ok(p.ride.evidence); assert.equal(p.ride.checkpoint().stop, at); assert.ok(p.vm.storey >= 22, 'counts past the top'); continue; }
      const c = p.ride.checkpoint(), key = JSON.stringify([c.stop, [...c.aboard].sort(), Object.values(c.truth).map((t) => [t.at, t.missed, t.at === 'stairs' ? t.storey : 0]), c.learned]);
      if (c.stop === 6) { ends[p.vm.end.saved.length] = (ends[p.vm.end.saved.length] || 0) + 1; assert.equal(p.vm.end.saved.length + p.vm.end.missed.length, 4); assert.equal(p.vm.end.perfect, p.vm.end.saved.length === 4); continue; }
      if (!seen.has(key)) { seen.set(key, name); queue.push(c); }
    }
  }
  console.log(`ride 1: ${stops} stops played from ${seen.size + 1} different states, losses ${JSON.stringify(losses)}, endings by neighbours home ${JSON.stringify(ends)}`);
  console.log([...kinds].sort().map((k) => '  ' + k).join('\n'));
  assert.deepEqual(Object.keys(ends).sort(), ['1', '2', '3', '4'], 'nobody rides down alone'); assert.deepEqual(Object.keys(losses).sort(), ['alone', 'copy']);
});
test('ride 1 keeps the authored story', () => {
  const kinds = (p) => p.log.stops.map((x) => x.cast.map((c) => c.id).join('+'));
  assert.deepEqual(kinds(play({ ride: 1, seed: 1 }, solve)), ['goh', 'rajan', 'goh~', 'sim', 'nurul+rajan~', 'sim~']);
  const skip = (...n) => (v, m, r) => !n.includes(r.vm.stop) && solve(v);
  assert.deepEqual(kinds(play({ ride: 1, seed: 1 }, skip(0))), ['goh', 'rajan', 'goh', 'sim', 'nurul+rajan~', 'sim~'], 'missed once: she takes the stairs, and she is real');
  const twice = play({ ride: 1, seed: 1 }, skip(0, 2)); assert.deepEqual(kinds(twice), ['goh', 'rajan', 'goh', 'sim', 'nurul+rajan~', 'goh']); assert.equal(twice.saved, 4); assert.ok(twice.log.events.some((e) => e.key === 'call.return2'));
  assert.deepEqual(kinds(play({ ride: 1, seed: 1 }, skip(0, 1, 2, 4))), ['goh', 'rajan', 'goh', 'sim', 'nurul+sim~', 'goh+rajan'], 'two late arrivals, both real');
});
test('the scares of night 1: a perfect player meets the best one by 45 s, then fingers, then nothing at all', () => {
  const act = (e) => e.filter((x) => ['scare', 'travel_start', 'door_shut', 'say'].includes(x.type)), p = play({ ride: 1, seed: 1 }, solve, { latency: 0.35 }), e = p.log.events, s = e.filter((x) => x.type === 'scare'), leg = e.filter((x) => x.type === 'travel_start');
  assert.deepEqual(s.map((x) => [x.kind, x.who, x.level]), [['follow', 'goh', 2], ['slam', 'goh', 3], ['fingers', 'rajan', 2]]); assert.ok(s[1].t < 45 && s[1].t > 38, 'at ' + s[1].t); assert.ok(Math.abs(s[1].t - leg[2].t - 2.5) < 0.1);
  assert.ok(e.filter((x) => x.type === 'door_shut')[4].t > s[2].t, 'fingers while the doors close at storey 7'); const last = e.filter((x) => x.type === 'door_shut')[5].t; assert.ok(!act(e).some((x) => x.t > last && x.t < last + 5.6 && x.type !== 'travel_start' && x.type !== 'door_shut'), 'storey 4: silence');
  // missed at 19, real at 13: the big one waits for the next copy
  const q = play({ ride: 1, seed: 1 }, (v, m, r) => r.vm.stop !== 0 && solve(v), { latency: 0.35 }), z = q.log.events.filter((x) => x.type === 'scare'); assert.deepEqual(z.map((x) => [x.kind, x.who]), [['follow', 'rajan'], ['slam', 'rajan']]);
  console.log(`  slam at ${s[1].t.toFixed(1)} s, fingers at ${s[2].t.toFixed(1)} s`);
});
test('storey 10: one glimpse behind Uncle Sim, gone after one dip; no other ghost all night', () => {
  let seen = 0, gone = false; const p = play({ ride: 1, seed: 1 }, solve, { until: (r) => { const g = r.vm.ghost; if (g) { assert.equal(r.vm.stop, 3); assert.equal(g.kind, 'glimpse'); if (g.state === 'far' && r.vm.door.open > 0.5) { assert.ok(!gone); seen += 1 / 60; } if (g.state === 'left') gone = true; } return false; } });
  assert.ok(gone && seen > 2.5, 'seen ' + seen); assert.equal(count(p.log, 'dip'), 1);
});
test('the copy at storey 7 is never hidden: Nurul keeps to the middle, and nobody is copied who would stand in the way', () => { for (const skip of [[], [1], [3], [1, 3], [0, 2]]) { const x = play({ ride: 1, seed: 1 }, (v, m, r) => !skip.includes(r.vm.stop) && solve(v)).log.stops[4]; if (x.kind === 'tail') { assert.deepEqual(x.cast.map((c) => c.lane), [-1, 0]); assert.ok(['rajan', 'sim'].includes(x.cast[1].who)); } else assert.deepEqual(skip, [1, 3]); } });
test('stop 13: the copy stands in the corridor in full view for three seconds or more', () => {
  const p = play({ ride: 1, seed: 1 }, () => true), at = (f) => p.log.events.find(f).t; assert.equal(p.lost.who, 'goh');
  assert.ok(at((e) => e.type === 'cross' && e.id === 'goh~') - at((e) => e.type === 'gesture' && e.id === 'goh~') >= 3);
});
test('losing: doors shut by themselves, the indicator climbs past the block, evidence shows both in shot, retry brings back the same stop', () => {
  const fine = { dt: T.step }, p = play({ ride: 1, seed: 1 }, () => true, fine), ev = p.ride.evidence, who = (id) => ev.vm.people.find((x) => x.id === id), tEnd = p.log.events.find((e) => e.type === 'ride_done').t - p.log.events.find((e) => e.type === 'loss').t;
  assert.ok(Math.abs(tEnd - 5) < 0.05); assert.equal(p.vm.door.open, 0); assert.ok(p.vm.storey >= 22); assert.deepEqual(ev.focus, ['goh~', 'goh']); assert.equal(ev.vm.loss, null);
  assert.ok(who('goh~').d > 0.4 && who('goh~').d <= 1.7 && ev.vm.door.open >= 0.9); assert.equal(who('goh').phase, 'aboard');
  const c = p.ride.checkpoint(), again = play({ ride: 1, seed: 1, from: JSON.parse(JSON.stringify(c)) }, () => true, fine), rel = (l) => { const e = l.events, z = e.filter((x) => x.type === 'door_opening' && !x.again).at(-1).t; return e.filter((x) => x.t >= z - 0.001 && !['teach'].includes(x.type)).map((x) => [x.t - z, x.type, x.id, x.key]); }, L1 = rel(again.log), L2 = rel(p.log);
  assert.deepEqual(L1.map((x) => x.slice(1)), L2.map((x) => x.slice(1)), 'the first retry of the red wheel stop is the same'); assert.ok(L1.every((x, i) => Math.abs(x[0] - L2[i][0]) < 0.02)); assert.ok(again.log.events.find((e) => e.type === 'door_open').t < 2.2, 'back in quickly');
  assert.equal(play({ ride: 1, seed: 1, from: c }, solve).saved, 4);
});
test('the clock of a loss: frozen, both turn on the same step, both wrong, dark by 3.2 s; a press ends it after 2.5 s and not before', () => {
  const r = createRide({ ride: 1, seed: 1 }), at = {}; let ended = 0; r.press(); for (let i = 0; i < 60 * 80 && !r.vm.loss; i++) { if (!r.vm.button.down) r.press(); r.tick(1 / 60); } const L = r.vm.loss, who = (id) => r.vm.people.find((p) => p.id === id);
  assert.deepEqual([L.cause, L.who, L.idIn, L.idOut], ['copy', 'goh', 'goh', 'goh~']); let turned = null;
  while (L.t < 3.25) { r.tick(1 / 120); const a = who('goh'), b = who('goh~'); assert.equal(a.look === 'you', b.look === 'you'); if (a.look === 'you' && !turned) turned = L.t; if (L.t < 2) assert.ok(!a.wrong && !b.wrong); if (L.t < 2.4) assert.equal(r.skip(), false); assert.equal(r.vm.canSkip, L.t >= T.loss.skip); }
  assert.ok(turned > 2 && turned < 2.4); assert.ok(who('goh').wrong === 1 && who('goh~').wrong === 1 && r.vm.cabinDark > 0.7); assert.equal(who('rajan').wrong, 0); r.drain(); assert.equal(r.skip(), true); assert.equal(r.skip(), false); r.tick(5); assert.deepEqual(r.drain().filter((e) => e.type === 'ride_done').length, 1);
});
test('level 1 can be cut short once everybody is out', () => {
  const p = play({ ride: 1, seed: 1 }, solve, { until: (r) => r.vm.phase === 'level1' && r.vm.canSkip }), v = p.vm; assert.ok(v.end.t > v.end.order.at(-1).at + 3 && v.end.t < v.end.len - 0.5); assert.ok(p.log.events.some((e) => e.key === 'l1.hold')); assert.ok(p.ride.skip()); assert.ok(p.ride.drain().some((e) => e.type === 'ride_done'));
});
test('level 1: Mdm Goh leaves last and holds the lift for you; a partial ride looks back instead', () => {
  const a = play({ ride: 1, seed: 1 }, solve), e = a.log.events, len = e.find((x) => x.type === 'ride_done').t - e.find((x) => x.type === 'level1').t;
  assert.ok(len >= 12 && len <= 14, 'length ' + len); assert.equal(a.vm.end.order.at(-1).id, 'goh'); assert.equal(e.filter((x) => x.gesture === 'hold_door').length, 1); assert.equal(count(a.log, 'level1'), 1);
  const b = play({ ride: 1, seed: 1 }, (v, m, r) => r.vm.stop !== 1 && r.vm.stop !== 5 && solve(v)); assert.equal(b.saved, 3); assert.equal(b.log.events.find((x) => x.key === 'l1.missed').about, 'rajan');
  
});
test('pacing of the first ride', () => {
  for (const [name, policy] of [['perfect, 0.35 s reactions', solve], ['curious first-timer who holds to look, 0.45 s', curious]]) {
    const p = play({ ride: 1, seed: 1 }, policy, { latency: name.startsWith('perfect') ? 0.35 : 0.45 }), e = p.log.events, open = e.filter((x) => x.type === 'door_opening' && !x.again).map((x) => x.t), shut = e.filter((x) => x.type === 'door_shut').map((x) => x.t), end = e.find((x) => x.type === 'ride_done').t;
    console.log(`  ${name}: doors open to shut ${[19, 16, 13, 10, 7, 4].map((s, i) => s + ' ' + (shut[i] - open[i]).toFixed(1)).join(' | ')} | shut to open ${shut.map((x, i) => (open[i + 1] - x).toFixed(1)).join(' ')} | Level 1 ${(end - open[6]).toFixed(1)} | total ${end.toFixed(1)} s | home ${p.saved}`); assert.equal(p.saved, 4);
    assert.ok(p.log.longestShut < 7, 'a wait with nothing to do'); assert.ok(p.log.longestAsked < 12, 'a wait with something to do');
  }
  const t = play({ ride: 1, seed: 1 }, nothing); assert.equal(t.lost.cause, 'alone');
});
