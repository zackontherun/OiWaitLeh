// The door and the thumb.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createRide, play, solve, nothing, rng, TUNING as T, WHO } from './lib.mjs';
const H = T.step;
// Runs a script of [time, 'press' | 'release' | 'cancel'] at exact moments, with any slicing of time in between.
function run(opts, script, end, slice = () => 1 / 60) {
  const r = createRide(opts), out = []; let t = 0, i = 0;
  const go = (to) => { while (to - t > 1e-9) { const d = Math.min(slice(), to - t); r.tick(d); t += d; for (const e of r.drain()) out.push([+r.vm.t.toFixed(3), e]); } };
  for (; i < script.length && script[i][0] <= end; i++) { go(script[i][0]); r[script[i][1]](); }
  go(end); return { r, out, vm: r.vm, has: (type, by) => out.filter(([, e]) => e.type === type && (!by || e.by === by)).length, at: (type) => (out.find(([, e]) => e.type === type) || [])[0] };
}
const names = (x) => x.out.map(([, e]) => JSON.stringify(e));

test('the doors open within five seconds, open in 0.9 s, wait, and shut on their own', () => {
  const a = run({ ride: 1, seed: 1 }, [], 14); assert.ok(a.at('door_open') < 5);
  assert.ok(Math.abs(a.at('door_open') - a.at('door_opening') - T.door.open) < 0.02);
  assert.ok(Math.abs(a.at('door_closing') - a.at('door_open') - T.door.graceFirst) < 0.02);
  assert.ok(Math.abs(a.at('door_shut') - a.at('door_closing') - T.door.close) < 0.02); assert.equal(a.has('cross'), 0);
});
test('relaxed timing stretches grace and closing by half', () => {
  const a = run({ ride: 1, seed: 1, relaxed: true }, [], 16);
  assert.ok(Math.abs(a.at('door_closing') - a.at('door_open') - T.door.graceFirst * 1.5) < 0.02); assert.ok(Math.abs(a.at('door_shut') - a.at('door_closing') - T.door.close * 1.5) < 0.02);
});
test('an accidental tap changes nothing, at any moment', () => {
  const calm = names(run({ ride: 1, seed: 1 }, [], 40)).join();
  for (let t = 0.5; t < 30; t += 0.37) assert.equal(names(run({ ride: 1, seed: 1 }, [[t, 'press'], [t + 0.14, 'release']], 40)).join(), calm, 'tap at ' + t);
});
test('releasing a real hold commits at once: the leaves move on the very next step', () => {
  const { r } = run({ ride: 1, seed: 1 }, [[3.5, 'press']], 5); assert.equal(r.vm.door.held, true); assert.equal(r.vm.door.open, 1);
  r.release(); assert.equal(r.vm.door.state, 'closing'); r.tick(H); assert.ok(r.vm.door.open < 1);
});
test('a thumb already down when the doors part becomes a hold once they are open; let go before that and nothing happened', () => {
  const a = run({ ride: 1, seed: 1 }, [[0.5, 'press']], 12); assert.equal(a.has('hold'), 1); assert.ok(a.at('hold') >= a.at('door_open')); assert.equal(a.vm.door.open, 1);
  assert.equal(names(run({ ride: 1, seed: 1 }, [[2.4, 'press'], [3.0, 'release']], 20)).join(), names(run({ ride: 1, seed: 1 }, [], 20)).join());
});
test('a hold turns closing doors back, right up to the last centimetre', () => {
  const calm = run({ ride: 1, seed: 1 }, [], 12), shut = calm.at('door_shut');
  const a = run({ ride: 1, seed: 1 }, [[shut - T.tap - 0.05, 'press']], shut + 1.5); assert.equal(a.has('door_shut'), 0); assert.equal(a.vm.door.open, 1);
});
test('cancel is never a decision: a short grace, then the doors close by themselves; the late release is ignored', () => {
  for (const [relaxed, k] of [[false, 1], [true, 1.5]]) {
    const a = run({ ride: 1, seed: 1, relaxed }, [[3.4, 'press'], [6, 'cancel'], [6.1, 'release']], 6 + 1.1 * k); assert.equal(a.vm.door.state, 'open'); assert.equal(a.has('release'), 0);
    const b = run({ ride: 1, seed: 1, relaxed }, [[3.4, 'press'], [6, 'cancel'], [6.1, 'release']], 6 + 1.3 * k); assert.equal(b.has('door_closing', 'timeout'), 1); assert.equal(b.has('door_closing', 'release'), 0);
  }
  assert.equal(names(run({ ride: 1, seed: 1 }, [[4, 'cancel'], [9, 'cancel']], 20)).join(), names(run({ ride: 1, seed: 1 }, [], 20)).join(), 'cancel with no thumb down');
});
test('nobody left to wait for: five seconds of holding sounds the buzzer and shuts, and holding on does not stop it', () => {
  const p = play({ ride: 1, seed: 1 }, () => true, { until: (r) => r.vm.stop === 1 }); const e = p.log.events, cross = e.find((x) => x.type === 'cross').t, buzz = e.find((x) => x.type === 'buzzer').t;
  assert.ok(Math.abs(buzz - cross - T.door.buzzer) < 0.05); assert.ok(e.some((x) => x.type === 'door_closing' && x.by === 'buzzer'));
});
test('same night at 30, 60, 120 frames a second and with a stuttering clock', () => {
  const r = rng(5), script = []; let t = 1; while (t < 95) { t = Math.round((t + 0.3 + r() * 4) * 30) / 30; script.push([t, 'press']); t = Math.round((t + 0.1 + r() * 7) * 30) / 30; script.push([t, r() < 0.2 ? 'cancel' : 'release']); }
  for (const opts of [{ ride: 1, seed: 7 }, { ride: 2, seed: 4 }, { ride: 3, seed: 2, relaxed: true }, { ride: 4, seed: 11 }, { ride: 9, seed: 5 }]) {
    const j = rng(9), base = run(opts, script, 110, () => 1 / 60), strip = (x) => JSON.stringify(x.vm) + names(x).join();
    for (const f of [() => 1 / 30, () => 1 / 120, () => 1 / 144, () => 0.002 + j() * 0.09]) assert.equal(strip(run(opts, script, 110, f)), strip(base));
  }
});
test('entry: over the sill at 0.45 or wider is safe, narrower is not, and a late runner hurries', () => {
  let made = 0, not = 0, hurried = 0;
  for (let t = 6; t < 10.4; t += 0.05) {                         // let go of Mdm Goh at every distance
    const a = run({ ride: 1, seed: 1 }, [[3.5, 'press'], [t, 'release']], 13); if (a.has('cross')) made++; else { not++; assert.equal(a.has('missed'), 1); assert.equal(made, 0, 'one clean edge'); }
    const b = createRide({ ride: 1, seed: 1 }); let down = false; for (let i = 0; i < 13 * 60; i++) { const s = i / 60; if (s >= 3.5 && s < t && !down) { b.press(); down = true; } if (s >= t && down) { b.release(); down = false; } b.tick(1 / 60); if (b.vm.people[0]?.hurry > 0.5) { hurried++; break; } }
  }
  assert.ok(made > 5 && not > 40 && hurried > 5, JSON.stringify({ made, not, hurried }));
});
test('change your mind: somebody standing shut out walks in when the doors come back', () => {
  let r = createRide({ ride: 1, seed: 1 }), seen = false; r.tick(3.5); r.press(); r.tick(5.6); r.release();
  for (let i = 0; i < 300 && !seen; i++) { r.tick(1 / 60); seen = r.vm.people[0].phase === 'blocked'; }
  assert.ok(seen); assert.ok(Math.abs(r.vm.people[0].d - 0.55) < 0.05); assert.equal(r.vm.people[0].look, 'you'); r.press(); r.tick(2.5); assert.ok(r.drain().some((e) => e.type === 'cross'));
});
test('the same thumb on a night played well: every ghost, scare and light the same at any frame rate', () => {
  for (const opts of [{ ride: 1, seed: 7 }, { ride: 2, seed: 4 }, { ride: 3, seed: 2 }, { ride: 5, seed: 8 }, { ride: 6, seed: 3 }]) {
    const p = play(opts, solve, { latency: 0.35 }), script = p.log.events.filter((e) => e.type === 'hold' || e.type === 'release').map((e) => [Math.round((e.t - (e.type === 'hold' ? 0.4 : 0)) * 120) / 120, e.type === 'hold' ? 'press' : 'release']), j = rng(3), base = run(opts, script, 100, () => 1 / 120), strip = (x) => JSON.stringify(x.vm) + names(x).join();
    assert.ok(base.has('scare') > 1 && base.has('cross') > 2, JSON.stringify([opts, base.has('scare'), base.has('cross')])); for (const f of [() => 1 / 30, () => 1 / 60, () => 0.002 + j() * 0.09]) assert.equal(strip(run(opts, script, 100, f)), strip(base));
  }
});
test('doing nothing never lets anybody in', () => { for (let ride = 1; ride <= 10; ride++) for (let seed = 1; seed <= 30; seed++) for (const relaxed of [false, true]) { const p = play({ ride, seed, relaxed }, nothing, { check: false }); assert.equal(p.log.events.filter((e) => e.type === 'cross').length, 0, `${ride}/${seed}`); assert.equal(p.lost.cause, 'alone'); } });
