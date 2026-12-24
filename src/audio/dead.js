// The sounds of whoever is not a neighbour. They follow the same clock as the picture: vm.dip, vm.ghost, vm.scare, vm.loss.
// Before anything loud the building stops: `bed` is how much of it is left, 0..1. What the dead do goes round that, on its own way out.
import { SLOTS } from '../../shared/plan.js';
import { TUNING } from '../engine.js';

const PHRASE = [0.75, 4.33, 7.31], HUSHED = [0.62, 3.44, 5.86];           // where a sob begins in d:weep and in d:near
const FROM = TUNING.pontianak.from, KNOCKS = 0.14;                        // the copy's picture cuts here
const OWN = { goh: ['knock', 'knock'], sim: ['pot', 'pot'], rajan: ['shoe', 'carton'], nurul: ['run', 'ice'] };
const MALE = { rajan: 1.05, sim: 0.95 }, FEMALE = { goh: 0.93, nurul: 1.08 };

export function createDead(A) {
  const { db, clamp, ease, glide, hit, car, out, unison, later } = A;
  let cry = null, creak = null, bed = 1, quiet = { to: 1, until: -1 }, bend = 0, dipping = 0, cabin = 0, still = 0, sob = 0, next = 0, home = 0, turn = 0, was = -1;
  const bus = () => A.bus, now = () => A.now(), gentle = () => A.soft(), side = (vm) => (vm.scare && vm.scare.side) || 1;
  const near = (name, g, o = {}) => hit(name, g, { to: bus().near, wet: [[bus().nearCar, 0.3]], ...o });
  // One of the loud ones. The softer setting never gets it: the same moment comes up slowly, low, ten decibels down.
  function face(name, g = 0, o = {}) { if (gentle()) return hit('f:swell', g - 10, { to: bus().fright, wander: 0, rate: o.slow || 1.43 }); hit('f:' + name, g, { to: bus().fright, wander: 0, ...o }); }
  const drop = (to, sec) => { quiet = { to, until: A.clock() + sec }; };

  // ---- her crying: loud, wet and far; then quiet, dry and beside you. Every time it is dark it stops
  function weep(d) {
    hushCry(0.05); const k = clamp(1 - d / FROM), B = bus(), g = A.gain(0), s = A.source('d:weep', PHRASE[sob % 3], g, true), n = A.source('d:near', HUSHED[sob++ % 3], g, true), far = db(-7 - 17 * k), close = k > 0.4 ? db(-26 + 4 * k) : 0; if (!s || !n) return;
    const f = A.low(4200 - 1500 * k), pan = A.pan(0.34 * (1 - k)), w1 = A.gain(0.55 * (1 - k) + 0.05, B.inLanding), w2 = A.gain(0.75 * (1 - k) + 0.03, B.inStair);
    s.g.gain.value = far; n.g.gain.value = close; g.connect(f); f.connect(pan); pan.connect(B.door); f.connect(w1); f.connect(w2); g.gain.setTargetAtTime(1, now(), 0.05);
    cry = { g, stop(tc) { g.gain.setTargetAtTime(0, now(), tc); for (const x of [s, n]) x.s.stop(now() + tc * 6 + 0.02); if (A.live) setTimeout(() => [g, f, pan, w1, w2].forEach((x) => x.disconnect()), 3000 + tc * 6000); } };
  }
  function hushCry(tc = 0.05) { if (cry) { cry.stop(tc); cry = null; } }

  // ---- the tall one: how far down it is, in dry wood. Pitch and pace are vm.ghost.bend, nothing else
  function stretch(g, step) {
    const b = clamp(g.bend), v = step > 0 ? (b - bend) / step : 0; bend = b;
    if (!creak) { const pan = A.pan(-0.4), f = A.low(3600), v0 = A.gain(0, f), s = A.source('loop:strain', 0, v0, true); if (!s) return; f.connect(pan); pan.connect(bus().door); f.connect(A.gain(0.35, bus().inLanding)); creak = { s: s.s, g: v0.gain, rate: s.s.playbackRate, pan: pan.pan, at: 0.06, nodes: [v0, f, pan] }; }
    const hold = b > 0.86 ? 0 : 1, up = clamp(v / 0.3), down = clamp(-v / 0.1) * 0.3;                                 // the last of the way it makes no sound at all
    glide(creak.g, hold * (up + down) * db(-19 + 11 * b), hold ? 0.08 : 0.015); glide(creak.rate, 0.62 + 0.75 * b, 0.05); glide(creak.pan, -0.4 * (1 - b), 0.1);
    if (hold && v > 0 && b >= creak.at) { creak.at = b + 0.05 + 0.03 * A.rnd(); out('d:joint', -15 + 9 * b, { p: -0.4 * (1 - b), rate: 0.72 + 0.62 * b, wander: 0.08 }); }
    if (v < 0) { if (creak.at - b > 0.17) { creak.at = b + 0.02; out('d:joint', -24 + 6 * b, { p: -0.4 * (1 - b), rate: 0.66 + 0.6 * b }); } }
    if (g.state !== 'left') still = 1 - ease((b - 0.70) / 0.12);
  }
  function rest() { if (creak) { const c = creak; creak = null; glide(c.g, 0, 0.03); try { c.s.stop(now() + 0.3); } catch { /* it never began */ } if (A.live) setTimeout(() => c.nodes.forEach((n) => n.disconnect()), 900); } bend = 0; still = 1; }

  // ---- things the one you shut out carries, heard through a door
  function own(who, g, o) { const s = OWN[who]; if (!s) return near('d:brush', g - 4, o); hit(s[0], g, { to: bus().near, ...o }); hit(s[1], g - 3, { to: bus().near, ...o, at: (o.at || 0) + (o.gap || 0.2) }); }
  function scare(e, vm) {
    const c = vm.scare; if (!c) return; const p = side(vm) * 0.35, D = c.dur || 1, soft = gentle() ? -8 : 0;
    if (c.kind === 'stare') { drop(0, 0.88); later(0.88, () => drop(0.22, D - 0.88)); }                                         // the hum stops. That is all
    if (c.kind === 'scratch') { drop(0.3, D); near('d:scratch', -8 + soft, { p, rate: 2.2 / D, wander: 0 }); }
    if (c.kind === 'fingers') {                                                                                                // they land one by one, not together, and are drawn back
      const tall = c.who === 'tall'; drop(0.55, D); [0.22, 0.33, 0.38, 0.51, 0.60].forEach((u, i) => near('d:nail', -9 + soft - [0, 3, 1, 4, 2][i], { at: u * D, p: p * 0.6, rate: (tall ? 0.68 : 1) * (1 + 0.05 * (i % 3)) })); near('d:drag', -13 + soft, { at: 0.75 * D, p: p * 0.6, rate: tall ? 0.7 : 1 }); if (tall) near('d:joint', -10 + soft, { at: 0.42 * D, rate: 0.8, p: p * 0.6 });
    }
    if (c.kind === 'follow') {                                                                                                 // three floors, the same somebody, nearer; then half a second of nothing
      drop(0.5, D * 0.76); [0, 1, 2].forEach((n) => own(c.who, [-15, -8, -2][n] + soft / 2, { at: n * D / 3 + 0.03, gap: 0.13, f: [700, 1800, 5000][n], p: p * [1, 1, 0.7][n], wet: [[bus().nearCar, [0.7, 0.45, 0.25][n]]] })); later(D * 0.76, () => drop(0, D * 0.24 + 0.1));
    }
    if (c.kind === 'slam') { drop(0, D + 0.25); if (c.who === 'pontianak') face('pont', 0, { from: 0.15, slow: 1.5 }); else face('slam', 2.5, { slow: 1.5, p: p * 0.25 }); }
  }
  function loss(vm) {
    hushCry(0.02); rest(); const c = vm.loss && vm.loss.cause; still = 1; was = -1;
    if (c === 'pontianak') face('pont'); else if (c === 'tall') face('tallrun'); else if (c === 'alone' || c === 'between') face('above');
    drop(c && c !== 'copy' ? 0 : 1, 2.4);
  }
  function lossFrame(vm) {
    const l = vm.loss || {}, t = l.t || 0, copy = !l.cause || l.cause === 'copy', x = (SLOTS[l.who] && SLOTS[l.who].x) || 0.4; if (was < 0) was = t; const at = (s) => was < s && t >= s;
    if (copy) {
      if (at(0.95) || at(2.2)) unison(l.who, x);
      if (at(3.2)) { if (!gentle()) { unison(l.who, x, 7, bus().fright); unison(l.who, x, 7, bus().fright, KNOCKS - 0.01); } const m = MALE[l.who]; face(m ? 'two_m' : 'two_f', 0, { at: gentle() ? 0 : KNOCKS, rate: m || FEMALE[l.who] || 1 }); }
    } else {
      if (at(2.4)) car('d:sag', -20, { from: 0.68, p: 0 });                                                                 // a little light comes back
      if (at(2.75)) { if (l.cause === 'tall') near('d:joint', -11, { rate: 0.62, p: 0.1 }); else near(l.cause === 'alone' ? 'd:gasp' : 'd:near', l.cause === 'alone' ? -15 : -13, { from: l.cause === 'alone' ? 0 : HUSHED[0], p: 0.75, len: 1.5 }); }      // soft, so she is near
      if (at(3.7) && l.cause === 'tall') near('d:joint', -14, { rate: 0.52, p: -0.2 });
    }
    was = t;
  }

  function event(e, vm) {
    switch (e.type) {
      case 'dip': out('d:sag', e.kind === 'glimpse' ? -17 : -13, { p: 0.08, wander: 0.02 }); hushCry(0.06); dipping = 1;
        if (e.kind === 'pontianak' && vm.ghost && e.n >= vm.ghost.strides && vm.door.open > 0.2) later(0.02, () => drop(0, 1.1));                             // the last stride, whether or not you have let go
        if (e.kind === 'glimpse') later(1.15, () => { weep(FROM); if (cry) cry.g.gain.setTargetAtTime(0.16, now(), 0.02); later(1.5, () => hushCry(0.35)); });
        break;
      case 'ghost': if (e.state === 'left') { hushCry(0.12); rest(); } else if (e.kind === 'pontianak' && e.state === 'sill' && vm.phase !== 'loss') near('d:laugh', gentle() ? -20 : -13, { at: 0.12, p: 0.12, f: 3400 });
        if (e.kind === 'tall' && e.state === 'far' && !bend) out('d:joint', -17, { p: -0.45, rate: 0.7, at: 0.5 }); break;
      case 'door_open': if (vm.petals && !home) { home = 1; out('d:petal', -13, { at: 0.35, p: -0.12 }); } break;
      case 'omen': car('d:brush', -17, { at: 0.6 }); car('drip', -15, { at: 3.0, rate: 0.72, p: 0.1 }); next = A.clock() + 7; break;
      case 'scare': scare(e, vm); break;
      case 'loss': quiet = { to: 1, until: -1 }; loss(vm); break;
      case 'balk': near('d:gasp', -17, { to: bus().door, p: 0.05 }); break;
      case 'travel_start': rest(); hushCry(0.05); home = 0; dipping = 0;
        if (Math.abs(vm.phaseT - TUNING.scare.slam.rest) < 0.04 && vm.phaseT >= TUNING.scare.slam.rest) later(TUNING.scare.slam.at - 0.55 - vm.phaseT, () => drop(0, 0.7)); break;      // a lift that waits this long is about to be hit
      case 'level1': case 'ride_start': rest(); hushCry(0.05); home = 0; quiet = { to: 1, until: -1 }; break;
    }
  }
  function frame(vm, step) {
    const g = vm.ghost, going = step > 0;
    const d = vm.dip || 0; if (dipping && d > 0.9) dipping = 2; if (dipping === 2 && d < 0.35) dipping = 0;
    if (going && !cry && !dipping && vm.phase === 'stop' && g && g.kind === 'pontianak' && g.met && g.state !== 'sill' && g.state !== 'left') weep(g.d);
    if (going && vm.phase === 'stop' && g && g.kind === 'tall') stretch(g, step); else if (creak && !going) glide(creak.g, 0, 0.05);
    if (vm.phase !== 'stop' && cry && vm.phase !== 'loss' && !(g && g.kind === 'glimpse')) hushCry(0.1);
    if (going && vm.omen > 0.3 && vm.phase !== 'loss' && A.clock() > next) { next = A.clock() + 5 + 5 * A.rnd(); turn++; if (turn % 2) car('d:brush', -23, { p: A.rnd() - 0.5 }); else car('drip', -21, { rate: 0.7, p: A.rnd() - 0.5 }); }
    const c = vm.cabinDark || 0; if (going && vm.phase !== 'loss') { if (c > 0.12 && cabin <= 0.12) car('d:sag', -15, { len: 0.5 }); if (c < 0.6 && cabin >= 0.6) car('tink', -19); } cabin = c;
    if (vm.phase === 'loss' && going) lossFrame(vm);
    const taken = vm.phase === 'travel' && vm.omen > 0.9 && vm.phaseT > TUNING.alone.taken - 0.6;                             // she is up there. Everything holds its breath
    const want = Math.min(A.clock() < quiet.until ? quiet.to : 1, vm.phase === 'stop' ? still : 1, taken ? 0 : 1); if (Math.abs(want - bed) > 0.004 || want !== bed) { glide(bus().bed.gain, want < 0.01 ? 0 : want, want < bed ? 0.03 : 0.45); bed = want; }
    return bed;
  }
  function reset() { hushCry(0.05); rest(); quiet = { to: 1, until: -1 }; dipping = 0; home = 0; was = -1; next = 0; cabin = 0; }
  return { event, frame, reset, quieten: drop, get bed() { return bed; } };
}
