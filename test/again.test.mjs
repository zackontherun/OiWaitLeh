// 3.4: the first night played again, somebody who is not in the lift any more, and the last person outside.
import test from 'node:test'; import assert from 'node:assert/strict';
import { play, solve } from './lib.mjs'; import { AGAIN, flaw } from '../src/encounters.js';
test('the first night, played again: another order, still fair, sometimes with her already inside', () => {
  for (const p of AGAIN) assert.equal(flaw(p.split(' '), 1), '', p);
  const starts = new Set(); let waiting = 0;
  for (let seed = 1; seed <= 60; seed++) { const p = play({ ride: 1, seed, first: false }, solve); assert.equal(p.saved, 4, `seed ${seed}: ${JSON.stringify(p.lost)}`); const e = p.log.events.filter((x) => x.type === 'refused').map((x) => x.stop + x.id).join(); starts.add(e); if (p.ride.truth.tokens[0] !== 'new') waiting++; }
  assert.ok(waiting > 15 && waiting < 45, `${waiting} of 60 begin with her inside`);
});
test('somebody goes missing from the lift: their things stay, they come back, and it can still be won', () => {
  let seen = 0;
  for (let ride = 3; ride <= 9; ride++) for (let seed = 1; seed <= 12; seed++) {
    let hid = null, dark = false;
    const p = play({ ride, seed }, solve, { until: (r) => { const h = r.vm.people.find((q) => q.hidden); if (h) { if (!hid) { hid = h.id; dark = r.vm.cabinDark > 0.9; } assert.ok(r.encounter.cast.some((c) => c.copy && c.who === h.who), 'the one outside is the copy'); } return false; } });
    assert.equal(p.saved, 4, `night ${ride} seed ${seed}`); if (hid) { seen++; assert.ok(dark, 'only ever in the dark'); assert.ok(!p.vm.people.some((q) => q.hidden)); }
  }
  assert.ok(seen > 40, `seen on ${seen} of 84`);
});
test('after the fifth night, told and all home, somebody is still running for the lift', () => {
  let n = 0; for (let seed = 1; seed <= 12; seed++) { const p = play({ ride: 5, seed }, solve), you = p.log.events.some((e) => e.type === 'you'); assert.equal(you, !!p.vm.end.told); if (you) { n++; assert.ok(p.vm.door.open < 0.02 && p.vm.people.find((q) => q.id === 'you').d < 1); } } assert.ok(n > 0);
});
test('the camera: between floors only, never while the intercom asks, and on most nights', () => {
  let nights = 0; for (let ride = 1; ride <= 6; ride++) for (let seed = 1; seed <= 10; seed++) { let n = 0; play({ ride, seed }, solve, { until: (r) => { const f = r.vm.feed; if (f && f.on) { n++; assert.equal(r.vm.phase, 'travel'); assert.ok(!r.vm.call && !r.vm.hush); } return false; } }); if (n) nights++; } assert.ok(nights > 45, `${nights} of 60`);
});
test('somebody real who is left behind says where they are going, and can still be brought home', () => {
  const p = play({ ride: 1, seed: 3 }, (v, m, r) => r.vm.stop !== 0 && solve(v)); assert.ok(p.log.events.some((e) => e.type === 'say' && e.key === 'left')); assert.equal(p.saved, 4);
});
