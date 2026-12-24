// Thousands of nights, played by somebody who only knows what is on the screen.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createRide, play, solve, nothing, rng, signature, STEP, TUNING as T } from './lib.mjs';
import { THREAT, PALE, TALL, NIGHTS, BOARDS, questions, flaw, read, RULE } from '../src/encounters.js'; import { rulesFor } from '../src/cast.js';
const SEEDS = +(process.env.RIDES || 360), BASE = +(process.env.FROM || 0), nightOf = (i) => 1 + (i % 12), mid = (a) => a.sort((x, y) => x - y)[a.length >> 1];

test('every plan keeps its promises: all four home, the last not before the fifth stop, one slip always repairable, three questions', () => {
  for (const n in NIGHTS) for (const x of NIGHTS[n]) assert.equal(flaw(x.split(' '), +n), '', n + ': ' + x);
  for (let ride = 5; ride < 15; ride++) for (let seed = 1; seed < 120; seed++) { const k = createRide({ ride, seed }).truth.tokens; assert.equal(flaw(k, ride), '', `${ride}/${seed} ${k.join(' ')}`); }
});
test('each night brings one new thing', () => {
  const idea = (ride) => { const set = new Set(); for (let seed = 1; seed < 60; seed++) for (const t of createRide({ ride, seed }).truth.tokens) { const x = read(t); set.add(PALE.has(x.kind) ? 'pontianak' : TALL.has(x.kind) ? 'tall' : x.kind); if (x.dark || x.cabin) set.add('no light'); } return set; };
  const known = new Set(['guest', 'thirteen', 'unit', 'new', 'copy', 'tail', 'back', 'pair', 'stairs', 'front']);          // night 1 on its different routes, and small variations on its one rule
  for (const [ride, news] of [[2, 'pontianak'], [3, 'tall'], [4, 'no light']]) { assert.deepEqual([...idea(ride)].filter((k) => !known.has(k)), [news]); known.add(news); }
  for (let seed = 1; seed < 60; seed++) for (const [ride, set, first] of [[2, PALE, 'pont'], [3, TALL, 'tall']]) assert.equal(createRide({ ride, seed }).truth.tokens.map((t) => read(t).kind).find((k) => set.has(k)), first, 'the plainest version comes first');
  const all = (r) => { const s = new Set(); for (let seed = 1; seed < 40; seed++) for (const t of createRide({ ride: r, seed }).truth.tokens) s.add(read(t).kind); return s; }; for (const [r, k] of [[5, 'slow'], [6, 'balk'], [7, 'echo'], [8, 'twins'], [9, 'front']]) assert.ok(all(r).has(k), k);
});
test('every rule that is posted is put to the test, and no other: each one new on its own night', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => rulesFor(n).join()), ['', 'list', 'thirteen', 'red', 'unit']);
  for (let ride = 1; ride < 14; ride++) for (let seed = 1; seed < 40; seed++) {
    const t = createRide({ ride, seed }).truth.tokens.map(read), met = [t.some((x) => x.kind === 'guest') && 'list', t.some((x) => x.kind === 'thirteen') && 'thirteen', t.some((x) => x.red) && 'red', t.some((x) => x.kind === 'unit') && 'unit'].filter(Boolean);
    assert.deepEqual(met.sort(), rulesFor(ride).slice().sort(), `${ride}/${seed}`); t.forEach((x, i) => { if (x.kind === 'thirteen') assert.equal(i, 2); });
  }
});
test('a red button: no thumb keeps the doors open, a thumb shuts them, and a thumb left there from habit has time to notice', () => {
  for (let seed = 1; seed < 12; seed++) {
    let from = null; play({ ride: 4, seed }, solve, { until: (r) => { if (r.vm.phase === 'stop' && r.encounter.red) { from = r.checkpoint(); return true; } return false; } }); assert.ok(from);
    const go = (press) => { const r = createRide({ ride: 4, seed, from: JSON.parse(JSON.stringify(from)) }); let open = null; for (let t = 0; t < 30 && !(open !== null && r.vm.door.state === 'closed'); t += 1 / 60) { press(r, open === null ? -1 : t - open); r.tick(1 / 60); if (open === null && r.vm.door.state === 'open') { open = t; assert.ok(r.vm.button.red); } if (r.vm.loss) return 'loss'; if (r.vm.phase === 'travel') return t - open; } return 'open'; };
    const thumb = (from_) => go((r, t) => { if (t >= from_ && !r.finger) r.press(); });
    const shut = thumb(0.5); assert.ok(shut > 1.9 && shut < 3, 'a thumb shuts them ' + shut); const early = go((r) => { if (!r.finger) r.press(); }); assert.ok(early > 2.3 && early < 3.4, 'habit ' + early);
    const none = go(() => {}); assert.ok(none === 'loss' || none > 5, 'hands off holds them ' + none);
  }
});
test(`${SEEDS} seeded nights: reading what is on the screen always brings all four home`, () => {
  const rows = {}; let idleMost = 0;
  for (let i = 0; i < SEEDS; i++) {
    const ride = nightOf(i), seed = 100 + (BASE + i) * 7919, relaxed = i % 5 === 4, at = `night ${ride} seed ${seed}`, dead = {}; let idle = 0;
    const p = play({ ride, seed, relaxed }, solve, { latency: i % 2 || relaxed ? 0.35 : 0, until: (r) => { const v = r.vm; if (v.phase === 'level1') return false; if (v.phase === 'stop' && v.door.state !== 'closed') dead[v.stop] = (dead[v.stop] || 0) + STEP; if (!(v.phase === 'stop' && v.door.open > 0.3 && (v.people.some((q) => ['approach', 'wait', 'blocked'].includes(q.phase)) || (v.ghost && v.ghost.kind !== 'glimpse')))) idle += STEP; return false; } });
    assert.equal(p.lost, null, `lost ${at}: ${p.ride.truth.tokens}`); assert.equal(p.saved, 4, `${at}: ${p.saved} home, ${p.ride.truth.tokens}`); assert.equal(p.log.stops.length, 6);
    const e = p.log.events, stops = p.log.stops, scares = e.filter((x) => x.type === 'scare'), cross = e.filter((x) => x.type === 'cross'), shut = e.filter((x) => x.type === 'door_shut'), q = new Set(stops.flatMap(questions)).size;
    assert.ok(cross[3].t > shut[3].t, 'the last neighbour is not aboard before the fifth stop: ' + at); assert.ok(q >= 3, 'three questions: ' + at);
    if (!relaxed) stops.forEach((x, k) => { if (x.kind === 'empty') { assert.ok(dead[k] < 5, 'nothing at stake is short'); idleMost = Math.max(idleMost, dead[k]); } });
    assert.ok(stops.filter((x) => THREAT.has(x.kind) || PALE.has(x.kind) || RULE.has(x.kind)).length >= 2); if (ride > 1) assert.ok(stops.some((x) => /stairs|front|echo|twins|balk/.test(x.kind) || x.ghost || x.dark || (x.signal && !x.signal.right)), 'some habit must be wrong');
    // scares: varied, rationed, and always one worth having
    scares.forEach((x, k) => { if (k) assert.notEqual(x.kind, scares[k - 1].kind, 'never the same twice running'); }); const slams = scares.filter((x) => /slam|glass/.test(x.kind)).length, first = scares.find((x) => x.kind !== 'fingers'); assert.ok(slams <= 1, `${slams} slams, ${at}`);
    if (relaxed) continue;
    const row = (rows[Math.min(ride, 7)] ||= { t: [], idle: [], q: [], n: 0, scares: 0, slams: 0, refused: 0, quiet: 0 }); row.t.push(p.vm.t); row.idle.push(idle); row.q.push(q); row.n++; row.scares += scares.filter((x, k) => x.kind !== 'slam' || !k || scares[k - 1].kind !== 'follow').length; row.slams += slams; row.refused += stops.filter((x) => x.cast.some((c) => c.copy) || (x.ghost && x.ghost.kind !== 'glimpse')).length;
  }
  console.log(`  solver: ${SEEDS}/${SEEDS} perfect, longest stop with nothing at stake ${idleMost.toFixed(1)} s\n  night   perfect play   no decision to make   questions   scares (slams)   refusals that show nothing`);
  let all = 0, none = 0;
  for (const k in rows) { const r = rows[k]; if (k > 1) { all += r.refused; none += r.refused - r.scares; } console.log(`  ${k === '7' ? '7-12' : k.padEnd(4)}    ${mid(r.t).toFixed(0).padStart(3)} s          ${mid(r.idle).toFixed(0)} s                  ${Math.min(...r.q)} to ${Math.max(...r.q)}      ${(r.scares / r.n).toFixed(1)} (${(r.slams / r.n).toFixed(1)})        ${Math.round(100 * (1 - r.scares / r.refused))}%`); }
  assert.ok(none / all > 0.25 && none / all < 0.45, 'about a third: ' + none / all);
});
test('leave somebody behind at any one of the first five stops and all four can still come home', () => {
  for (let i = 0; i < SEEDS / 5; i++) for (let k = 0; k < 5; k++) { const ride = nightOf(i), seed = 11 + (BASE + i) * 7919, p = play({ ride, seed }, (v, m, r) => r.vm.stop !== k && solve(v, m), { check: i % 4 === 0 }); assert.equal(p.lost, null, `${ride}/${seed} skip ${k}`); assert.equal(p.saved, 4, `${ride}/${seed} skip ${k}: ${p.ride.truth.tokens}`); }
});
test('never holding always ends alone; always holding always lets something in; the first friendly stop after an omen is always there', () => {
  for (let i = 0; i < SEEDS / 5; i++) {
    const ride = nightOf(i), seed = 3 + (BASE + i) * 104729, relaxed = i % 3 === 0, a = play({ ride, seed, relaxed }, nothing, { check: false }), e = a.log.events;
    assert.equal(a.lost && a.lost.cause, 'alone', `timid ${ride}/${seed}`); assert.equal(a.vm.stop, 3); assert.equal(e.filter((x) => x.type === 'omen').length, 1); const shut = e.filter((x) => x.type === 'door_shut'); assert.ok(Math.abs(e.find((x) => x.type === 'omen').t - shut[2].t) < 0.02); const l = e.find((x) => x.type === 'loss').t - shut[3].t; assert.ok(l > 1.5 && l < 3, 'during the leg after the fourth');
    const b = play({ ride, seed, relaxed }, () => true, { check: false }); assert.ok(b.lost, `greedy ${ride}/${seed}`);
    const c = play({ ride, seed, relaxed }, (v, m, r) => r.vm.stop > 2 && solve(v, m), { check: false }); assert.equal(c.lost, null, `late change of heart ${ride}/${seed}`); assert.ok(c.saved >= 2); assert.equal(c.vm.omen, 0, 'it goes away when somebody gets in');
  }
});
test('different seeds are different nights', () => { const n = new Set(); for (let seed = 1; seed <= 200; seed++) n.add(play({ ride: 6, seed }, solve).log.stops.map((x) => signature(x)).join()); console.log(`  night 6: ${n.size} different nights from 200 seeds`); assert.ok(n.size > 180); });
test('nobody can tell from the words: a copy speaks through the same event as its neighbour, and remembers last night the same way', () => {
  const lastNight = { goh: 'left', rajan: 'home', sim: 'left', nurul: 'left' };
  for (let seed = 1; seed < 40; seed++) {
    const e = play({ ride: 2 + (seed % 5), seed, lastNight }, solve).log.events.filter((x) => x.type === 'say'); assert.ok(e.length > 6);
    for (const x of e) { if (x.lastNight) assert.equal(x.lastNight, lastNight[x.who]); assert.ok(!('copy' in x) && !('cause' in x)); }
  }
  const waves = (o) => play({ ride: 2, seed: 5, ...o }, solve).log.events.filter((x) => x.gesture === 'raise').length; assert.ok(waves({}) >= 4); assert.ok(waves({ lastNight }) < waves({}), 'the ones you left do not wave');
});
