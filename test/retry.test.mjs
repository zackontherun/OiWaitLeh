// "Try that storey again": the same storey and the same people inside. What comes may be different. It is still fair.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createRide, play, solve, nothing, signature, STEP } from './lib.mjs';
const N = +(process.env.RETRY || 14), all = () => true, json = (x) => JSON.parse(JSON.stringify(x));
test('lose at any storey, three times over: still fair, still four home, hardly ever the same thing twice', () => {
  let chains = 0, same = 0, tries = 0;
  for (let i = 0; i < N; i++) {
    const o = { ride: 2 + (i % 11), seed: 17 + i * 7919 }, cp = [], base = play(o, solve, { until: (r) => { const c = r.vm.stop; if (cp.length <= c && c < 6) cp.push(r.checkpoint()); return false; } });
    for (let k = 0; k < 6; k++) {
      let from = cp[k], last = signature(base.log.stops[k]);
      for (let j = 1; j < 4; j++) {
        const lost = play({ ...o, from }, all, { until: (r) => r.vm.stop > k && r.vm.phase !== 'travel' }); if (!lost.lost) break; chains++;
        from = json(lost.ride.checkpoint()); assert.equal(from.stop, k); assert.equal(from.tries, j); assert.deepEqual(from.aboard, cp[k].aboard, 'the same people inside');
        const again = play({ ...o, from }, solve, { latency: 0.35 }); assert.equal(again.lost, null, `night ${o.ride} seed ${o.seed} stop ${k} try ${j}`); assert.equal(again.saved, 4, `night ${o.ride} seed ${o.seed} stop ${k} try ${j}`);
        const s = signature(again.log.stops[0]); tries++; if (s === last) same++; last = s; assert.equal(signature(createRide({ ...o, from }).encounter), s, 'the same attempt is the same');
      }
    }
  }
  console.log(`  ${chains} losses retried; the same people by the same way as the time before: ${same} of ${tries}`); assert.ok(same / tries < 0.2);
});
test('riding alone: the retry starts on the fourth storey, hair and all, with somebody to ask in', () => {
  for (let i = 0; i < N; i++) {
    const o = { ride: 1 + (i % 12), seed: 17 + i * 7919 }, a = play(o, nothing), from = json(a.ride.checkpoint()); assert.equal(a.lost.cause, 'alone'); assert.equal(from.stop, 3); const f = a.ride.evidence.focus[0]; assert.ok(f && a.ride.evidence.vm.people.some((q) => q.id === f), 'the replay shows who you did not wait for'); const r = createRide({ ...o, from }); assert.ok(r.vm.omen > 0.5);
    const p = play({ ...o, from }, solve, { latency: 0.35 }); assert.equal(p.lost, null); assert.ok(p.saved >= 2, `${o.ride}/${o.seed}`); assert.equal(play({ ...o, from }, nothing).lost.cause, 'alone');
  }
});
test('night 1: the first retry of the red wheel stop is the very same stop', () => {
  const p = play({ ride: 1, seed: 1 }, all), c = json(p.ride.checkpoint()), kinds = (from) => { const x = createRide({ ride: 1, seed: 1, from }).encounter; return [signature(x), x.scare]; };
  assert.deepEqual(kinds(c), ['copy:goh~/corridor', 'follow']); const two = play({ ride: 1, seed: 1, from: c }, all); assert.deepEqual(kinds(json(two.ride.checkpoint())), ['copy:goh~/corridor.', 'follow'], 'then she is already standing there');
  assert.equal(play({ ride: 1, seed: 1, from: c }, solve).saved, 4);
});
test('an identical checkpoint without a loss is not a retry', () => { const r = createRide({ ride: 5, seed: 3 }); assert.equal(r.checkpoint().tries, 0); });
