// Between floors: the intercom, the dark, and a no that is always enough.
import test from 'node:test'; import assert from 'node:assert/strict';
import { play, solve, createRide, count } from './lib.mjs';
const calls = (p, state) => p.log.events.filter((e) => e.type === 'call' && e.state === state);
test('the first five nights always tell the whole story, whatever the seed', () => {
  const want = { 2: 'year', 3: 'heard', 4: 'where', 5: 'confess' };
  for (let seed = 1; seed <= 40; seed++) for (let ride = 1; ride <= 5; ride++) { const p = play({ ride, seed: seed * 7919 }, solve), at = `${ride}/${seed}`; assert.equal(p.saved, 4, at); if (want[ride]) assert.ok(calls(p, 'answer').some((e) => e.key === want[ride]), `${want[ride]} ${at}`); assert.ok(p.log.events.some((e) => e.type === 'hush' && e.state === 'over'), 'the dark ' + at); if (ride === 5) assert.equal(p.vm.end.told, true, at); }
});
test('an honest answer costs nothing; a lie brings a face, and the next cabin is dark; nobody is lost for it', () => {
  let lies = 0; for (let seed = 1; seed <= 30; seed++) {
    const p = play({ ride: 2, seed }, (v, m, r) => { const q = r.vm; if (q.hush) return !q.hush.under; if (q.call) return q.call.state === 'ask' && !q.people.some((x) => x.who === q.call.about) && q.call.key === 'who' ; return solve(v, m); }, { answers: false }), a = calls(p, 'answer').filter((e) => e.key === 'who');
    assert.equal(p.lost, null); assert.equal(p.saved, 4); for (const e of a) { assert.equal(e.right, false); lies++; }
  } assert.ok(lies > 10);
});
test('in the dark: hold and it stays out, let go and it needs four steps', () => {
  for (const ride of [1, 3, 4]) { const p = play({ ride, seed: 5 }, (v, m, r) => (r.vm.hush ? r.vm.hush.under : solve(v, m)), { answers: false, check: false }); assert.equal(p.lost && p.lost.cause, 'between'); assert.equal(count(p.log, 'hush') >= 6, true); assert.equal(p.ride.evidence, null); }
});
test('letting go is always enough, however near the double is', () => {
  for (const near of [2, 1.2, .8, .5, .3, .1, .04]) {
    const r = createRide({ ride: 1, seed: 1 }); let down = false, no = false;
    for (let i = 0; i < 120 * 60 && r.vm.stop < 3; i++) { const v = r.vm, out = v.people.find((p) => ['approach', 'wait', 'blocked'].includes(p.phase)), copy = out && out.id === 'goh~'; const want = v.phase === 'stop' && (v.stop < 2 ? !!out : !no && v.stop === 2); if (copy && out.d < near) no = true; if (want && !no && !down && v.door.state !== 'closed') { r.press(); down = true; } else if ((!want || no) && down) { r.release(); down = false; } r.tick(1 / 120); assert.notEqual(v.phase, 'loss', 'let go at ' + near); }
    assert.ok(no);
  }
});
