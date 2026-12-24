// A player made of rules: what can be seen, what to do about it, and a referee who watches every step.
import assert from 'node:assert/strict';
import { createRide, TUNING } from '../src/engine.js';
import { WHO, signature } from '../src/encounters.js';
import { rulesFor } from '../src/cast.js';
export { createRide, TUNING, WHO, signature };
export const STEP = 1 / 60;

// Only what is on the screen: no ids, no flags, no truth. A copy looks like its neighbour, so all you get is `who`.
export function see(vm) {
  const rules = rulesFor(vm.night), seen = vm.door.open > 0.3, corner = { corridor: 5.35, stairs: 5.6 }, g = vm.ghost;
  return {
    t: vm.t, night: vm.night, open: vm.door.open, closing: vm.door.state === 'closing', holding: vm.door.held, down: vm.button.down, lit: vm.button.lit,
    aboard: vm.people.filter((p) => p.phase === 'aboard' || p.phase === 'crossing').map((p) => p.who),
    coming: seen ? vm.people.filter((p) => ['approach', 'wait', 'blocked'].includes(p.phase) && p.d < corner[p.path]).map((p) => ({ who: p.who, d: p.d, path: p.path, stands: p.phase === 'wait', broken: (p.as && rules.includes('list')) || (vm.storey === 13 && rules.includes('thirteen')) || (p.said === 'unit' && rules.includes('unit')) })) : [],
    red: vm.button.red, stop: vm.stop, dark: vm.dip > 0.5, ghost: seen && g && g.kind !== 'glimpse' ? { kind: g.kind, d: g.d, bend: g.bend } : null,
  };
}
const eta = (c) => c.d / WHO[c.who].speed + (c.d > 4.75 ? WHO[c.who].pause : 0);
// What a player learns by watching her: how big a stride is and how long between two of them. Before the first one: she is far.
export function watchHer(v, m) {
  const g = v.ghost; if (!g || g.kind !== 'pontianak') { m.her = null; return 99; }
  const h = (m.her ||= { d: g.d, far: g.d, at: null, every: m.pace || (m.relaxed ? 2.4 : 1.6) });
  if (g.d < h.d - 0.01) { if (h.at !== null) h.every = m.pace = v.t - h.at; h.stride = h.d - g.d; h.at = v.t; h.d = g.d; }
  return h.at === null ? (m.relaxed ? 11.5 : 8) : Math.ceil(g.d / h.stride - 0.05) * h.every - (v.t - h.at);
}
// The whole game in a few lines. If they are already in here, that is not them out there. Whoever gets here first decides.
// If she would be here before the doors are shut behind them, let go. If the tall one is there, hold late and only while you must.
export function solve(v, m = {}) {
  if (m.stop !== v.stop) { m.stop = v.stop; m.with = v.aboard.length; }
  if (v.red && !v.coming.length) return !v.closing && v.aboard.length === m.with;                                       // a red button: hands off until there is a reason
  const her = watchHer(v, m), soonest = (a) => Math.min(...a.map(eta), 99);
  const known = v.coming.filter((c) => c.broken || v.aboard.includes(c.who)), good = v.coming.filter((c) => !c.broken && !v.aboard.includes(c.who)), first = soonest(good);
  if (!good.length || first >= soonest(known) || first + 1.5 > her) return false;
  if (v.ghost && v.ghost.kind === 'tall' && !v.holding && !v.down) return v.closing;
  return true;
}
export const nothing = () => false;
export const curious = (v, m) => {                                // a first-timer: holds until a face is close enough to be sure, then thinks like solve
  if (!v.ghost && v.coming.some((c) => c.d > 1.9 && v.aboard.includes(c.who)) && !v.coming.some((c) => c.d <= 1.9 && v.aboard.includes(c.who))) return true;
  return solve(v, m);
};

const OUT = new Set(['approach', 'wait', 'blocked']), IN = new Set(['aboard', 'crossing', 'leaving']), must = (ok, why) => { if (!ok) assert.fail(why()); };
export function referee(ride) {
  let last = {}, stop = -1, sig = '', aboard = [], clock = 0, shutAt = null, asked = false, was = { dip: 0, dark: 0, omen: ride.vm.omen, gd: 0, gk: null, t: 0, scare: null }, lit = -9;
  const missed = Object.fromEntries(Object.entries(ride.truth.truth).map(([w, t]) => [w, t.missed])), log = { stops: [], events: [], longestShut: 0, longestAsked: 0 };
  return {
    log,
    look() {
      const vm = ride.vm, now = {}, dt = vm.t - was.t, inside = vm.people.filter((p) => IN.has(p.phase)).map((p) => p.id), g = vm.ghost, open = vm.door.open;
      must(new Set(vm.people.map((p) => p.id)).size === vm.people.length, () => 'one body per id');
      for (const id of aboard) must(inside.includes(id) || vm.phase === 'level1', () => id + ' left before Level 1');
      aboard = inside;
      for (const p of vm.people) {
        must(Number.isFinite(p.d) && Number.isFinite(p.v) && p.d >= 0 && p.hurry >= 0 && p.hurry <= 1 && p.wrong >= 0 && p.wrong <= 1, () => 'sane numbers');
        const out = OUT.has(p.phase), fake = p.id !== p.who, l = last[p.id];
        must(!p.wrong || vm.phase === 'loss', () => 'a true face during play');
        if (fake && vm.phase === 'stop') must(p.rule || inside.includes(p.who), () => 'a copy needs its original aboard: ' + p.id);
        if (!fake && out) must(!inside.includes(p.who), () => 'nobody is in two places');
        if (out && open < 0.3 && vm.phase !== 'loss') must(p.d >= 0.42, () => `the door meets nobody: ${p.id} ${p.d.toFixed(2)} at ${open.toFixed(2)}`);
        if (out) for (const q of vm.people) if (q !== p && OUT.has(q.phase) && p.d < 1.25 && q.d < 1.25 && open < 0.2) must(Math.abs(p.d - q.d) > 0.35, () => 'nobody stands inside somebody');
        if (p.phase === 'crossing' && p.tIn < 0.5) must(open > 0.4, () => 'not on the heels of ' + p.id);
        if (l && out && l.phase !== 'gone') must(Math.abs(l.d - p.d) <= 2.75 * (vm.t - l.t) + 1e-6, () => 'no teleporting ' + p.id);
        now[p.id] = { d: p.d, t: vm.t, phase: p.phase };
      }
      last = now;
      // light and ghosts: smooth, slow, and only by their own rule
      must(Math.abs(vm.dip - was.dip) <= dt * 6.5 + 1e-6 || vm.phase !== 'stop' || was.phase !== 'stop', () => 'the light jumps'); must(Math.abs(vm.cabinDark - was.dark) <= dt * 4.1 + 1e-6, () => 'the cabin light jumps'); must(Math.abs(vm.omen - was.omen) <= dt * 1.3 + 1e-6, () => 'the hair jumps');
      if (vm.dip > 0.5 && was.dip <= 0.5) { must(vm.t - lit > 1.2, () => 'no strobe'); lit = vm.t; }
      if (g && was.gk === g.kind && g.kind === 'pontianak' && was.phase === 'stop') { must(g.d <= was.gd + 1e-9, () => 'she never goes back'); if (g.d < was.gd - 1e-9) must(vm.dip > 0.97 && was.gd - g.d < 2.4, () => 'she is never seen moving'); }
      if (g && g.kind === 'tall' && was.gk === 'tall' && g.bend > was.bend + 1e-9) must((vm.door.held && vm.button.down && open > 0) || vm.phase === 'loss', () => 'it bends only for the thumb');
      if (vm.scare) must(vm.scare.t <= vm.scare.dur + 0.02 && [1, 2, 3].includes(vm.scare.level), () => 'scares end'); if (vm.scare && vm.scare.kind === 'fingers') must(open <= 0.36 && open > 0, () => 'fingers belong in the gap');
      must(!g || g.kind !== 'pontianak' || vm.petals, () => 'petals come with her'); must(vm.unease >= 0 && vm.unease <= 1, () => 'unease');
      was = { dip: vm.dip, dark: vm.cabinDark, omen: vm.omen, gd: g ? g.d : 0, gk: g && g.kind, bend: g ? g.bend : 0, t: vm.t, scare: vm.scare, phase: vm.phase };
      const [h, m] = vm.clock.split('.').map(Number), c = (h % 12) * 60 + m; must(c >= clock, () => 'time goes forward'); clock = c;
      if (vm.stop !== stop && vm.phase !== 'travel') {
        stop = vm.stop;
        if (stop < 6) {
          const x = ride.encounter, s = signature(x); assert.notEqual(s, sig, 'same situation twice running'); sig = s; log.stops.push(x);
          for (const k of x.cast) {
            if (k.rule) assert.ok(ride.vm.night > 1 && k.copy); else if (k.copy) assert.ok(inside.includes(k.who) || k.after === x.cast[0].who, 'copy only of somebody aboard');
            else { const t = ride.truth.truth[k.who]; assert.equal(t.missed, missed[k.who] || 0); assert.equal(k.path === 'stairs' && k.puffed, t.missed > 0, 'returns by the stairs'); if (t.missed) assert.ok(t.arrived <= ride.truth.world + 1e-6, `${k.who} could not be here yet`); }
          }
        }
      }
    },
    hear(e) {
      log.events.push({ t: +ride.vm.t.toFixed(4), ...e });
      if (e.type === 'say') assert.ok(!was.scare || e.place === 'out', `${e.key} during ${was.scare && was.scare.kind}`);
      if (e.type === 'loss') { const g = ride.vm.ghost; if (e.cause === 'pontianak') assert.ok(ride.vm.door.open >= TUNING.door.entry - 0.03 && g.d === 0); if (e.cause === 'tall') assert.ok(g.bend === 1); if (e.cause === 'alone') assert.equal(ride.truth.aboard.length, 0); }
      if (e.type === 'missed') missed[e.who] = (missed[e.who] || 0) + 1;
      if (e.type === 'door_shut') { shutAt = ride.vm.t; asked = false; } if (e.type === 'call' || e.type === 'hush' || e.type === 'trick' || (e.type === 'scare' && /extra|ajar|slam|faces|roof|glass/.test(e.kind))) asked = true;
      if (e.type === 'door_opening' && shutAt !== null) { const k = asked ? 'longestAsked' : 'longestShut'; log[k] = Math.max(log[k], ride.vm.t - shutAt); shutAt = null; }
    },
  };
}

// The intercom only asks what can be seen from where you stand. A story question has no wrong answer.
export const answer = (vm) => { const ab = vm.people.filter((p) => p.phase === 'aboard').map((p) => p.who); return vm.call.key === 'who' ? ab.includes(vm.call.about) : vm.call.key === 'count' ? ab.length === vm.call.n : vm.call.key !== 'name'; };
// Plays a ride with a policy: (what you see, memory) -> should the thumb be down? latency = seconds of human delay.
export function play(opts, policy, { latency = 0, until = () => false, dt = STEP, check = true, max = 400, answers = true } = {}) {
  const ride = createRide(opts), ref = referee(ride), m = { relaxed: !!opts.relaxed }, queue = [], thumb = []; let done = false;
  for (let i = 0; !done && i < max / dt; i++) {
    queue.push(!!policy(see(ride.vm), m, ride)); let want = queue.length > Math.round(latency / dt) ? queue.shift() : false;
    const q = ride.vm; if (answers && (q.call || q.hush)) want = q.hush ? !q.hush.under : q.call.state === 'ask' && answer(q);
    if (q.button.red) want = !want;                                    // the policy says what the doors should do. The thumb does the opposite
    if (want && !ride.finger && ride.vm.button.lit) { ride.press(); thumb.push([Math.round(ride.vm.t * 120) / 120, 'press']); } else if (!want && ride.finger) { ride.release(); thumb.push([Math.round(ride.vm.t * 120) / 120, 'release']); }
    ride.tick(dt); if (check) ref.look();
    for (const e of ride.drain()) { ref.hear(e); if (e.type === 'ride_done') done = true; }
    if (until(ride, ref.log)) break;
  }
  return { ride, vm: ride.vm, log: ref.log, thumb, done, saved: ride.vm.end ? ride.vm.end.saved.length : null, lost: ride.vm.loss };
}
export const count = (log, type) => log.events.filter((e) => e.type === type).length;
export function rng(seed) { let a = seed | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
