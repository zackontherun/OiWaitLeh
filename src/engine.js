// The ride. A door, a thumb and a stranger.
// Fixed 1/120 s steps, no wall clock, no Math.random: the same seed and the same thumb give the same night on any phone.
//
//   intro -> stop -> travel -> stop ... -> travel -> level1      (stop or travel -> loss: a copy, the Pontianak, the tall one, or riding alone)
//   door:   closed -> opening -> open -> closing -> closed       (a hold turns closing back into opening)
//   person: approach <-> wait -> blocked -> approach ... -> crossing -> aboard -> leaving -> gone
//   ghost:  far -> near -> sill -> (loss) | left
import { PLAN, PATH_LEN, SLOTS } from '../shared/plan.js';
import { WHO, newState, compose, reachedBy, signature, roll } from './encounters.js';
import { rulesFor } from './cast.js';
import { between, BETWEEN } from './between.js';

export const TUNING = {
  step: 1 / 120,
  redGrace: 1.6,             // a thumb already down when the doors open on a red button
  tap: 0.15,                 // a touch shorter than this never happened
  relaxed: 1.5,              // relaxed timing stretches grace, closing travel, every gap and both ghosts
  door: {
    open: 0.9, close: 1.6, entry: 0.45,
    grace: 2.4, graceFirst: 4.5, graceRead: 3.4,      // graceRead: stops where something inside the cabin has to be noticed too
    afterCancel: 1.2, afterLast: 0.9, graceEmpty: 0.9, graceStands: 6.4, // the call that came in; nobody left to wait for; nobody at all
    sensor: 0.42, sensorFor: 1.35,                    // below entry, the leaves wait for the heel of whoever just stepped in, and for what they pull behind them
    wide: 0.8,                                        // somebody shut out steps up again only when the leaves are this far apart
    buzzer: 5,
  },
  walk: { acc: 2.4, dec: 3.0, back: 0.9, crawl: 0.1, sill: 0.72, sillFrom: 0.9, steps: 0.88, stepsFrom: 2.95, hesitate: 0.2, hesitateTo: 0.5, hurry: 0.42, hurryIn: 0.25, run: 1.75, runTo: 2.4, queue: 0.62 },
  see: { corridor: 5.0, stairs: 4.6, near: 0.35, before: 0.4 },     // metres before the sill; seconds, for somebody already standing there; seconds before the doors would start to shut
  halt: { corridor: 4.75, stairs: 2.7, breath: 0.6, wary: [1.1, 0.5], balk: [1.25, 2.6], stands: [2.3, 4.2] },  // where they stop to wave, to get their breath back, to look at you, to look at somebody behind you
  gap: { tail: [3.0, 2.25], pair: [1.3, 2.0], front: [1.4, 2.2], check: 0.1 },   // seconds between two people reaching the sill; tail tightens from night 1 to 8
  late: 1.1,                 // from night 2 on, up to this long before anybody rounds the corner
  margin: 0.4,               // nobody can reach the sill unaided: this much after the last moment a doing-nothing door lets them in
  settle: 2.2,
  light: { edge: 0.25, hold: 0.45, cabinOff: 0.35, cabinOn: 0.7 },     // a dip: quarter of a second down, dark, quarter of a second up
  // The Pontianak. `strides` dips from the far end to the sill, one every `every` s, the first dark at `first`. spare: seconds after a racing neighbour is in during which letting go still keeps her out. tooLate: how long after her a slow one would arrive
  pontianak: { from: 9.2, first: 2.0, every: [1.7, 1.55], soonest: 1.2, strides: [6, 5], spare: [1.9, 1.25], tooLate: 1.5, near: 2 },
  // The tall one. Seconds of thumb from standing to face to face; eases back at a third of that. It shows in the doorway from `near`, and `spare` is what a late, brief hold leaves
  tall: { full: [3.6, 2.4], back: 1.5, near: 0.33, sill: 0.7, d: 2.3, spare: 1.2 },
  glimpse: { d: 10.5, dip: 4.6 },
  alone: { omenAfter: 2, takenAfter: 3, rise: 2.6, fade: 1.6, rest: 0.72, taken: 2.1 },   // stops (0 is the first); seconds into the leg when she is there
  scare: {                   // dur: seconds. at: seconds after the doors meet. rest: how long the lift waits before it goes
    stare: { dur: 2.2, at: 0.05, rest: 0.9, level: 1 }, scratch: { dur: 2.2, at: 0.6, rest: 1.7, level: 2 }, follow: { dur: 2.5, at: 0.6, rest: 0.6, level: 2 }, slam: { dur: 2.1, inside: 6.1, at: 1.7, rest: 0.45, level: 3 },
    // Two that never touch you. `extra` begins exactly like the slam from inside, and nothing happens. `ajar`: the doors part a hand's width between floors
    extra: { dur: 6.1, at: 1.2, rest: 0.45, level: 2 }, ajar: { dur: 5.4, at: 1.0, rest: 0.45, level: 2 },
    // `faces`: everybody aboard has turned to look at you. `roof`: steps on top of the lift. `glass`, the loud one: it comes back to the shut doors, and the lift has not gone yet
    faces: { dur: 5.2, at: 1.4, rest: 0.45, level: 2 }, roof: { dur: 6.6, at: 1.2, rest: 0.45, level: 2 }, glass: { dur: 5.2, at: 0.4, rest: 5.8, level: 3 },
    fingers: { from: 0.35, to: 0.02, reach: 2.8, level: 2 }, hush: 0.5, gap: 0.62,        // hush: silence after a scare before anybody speaks
  },
  unease: { night: [0.04, 0.16, 0.28, 0.4, 0.52, 0.6], down: 0.36, deck: 0.35 },
  gesture: { raise: 1.5, signal: 2.6, make_room: 1.1, make_way: 5, look_back: 1.8, grip: 4, hold_door: 99 },
  time: { intro: 2.0, introLater: 1.2, introRule: 5.8, retry: 0.7, retryDark: 1.5, level: 0.3, rest: 0.35, travel: [4.1, 3.1], travelTalk: [5.0, 4.2], travelLast: 5.4, speech: 2.6, first: 1.3, line: 1.5 },
  world: { leg: 77, start: 43 },                       // seconds the tired old lift takes for three storeys; 12.43 am
  // One clock for every way it can end. copy: a frozen, silent beat, two things moving as one, both turn, both wrong, dark, close. ghosts: the face is there at `face`, then the light comes back and everybody is looking at you
  loss: { shutAt: 0.7, tallShut: 2.6, climbAt: 1.3, blockTop: 19, topBy: 2.8, beyond: 0.5, lookAt: 2.2, wrongOut: 2.1, wrongIn: 2.45, wrongBy: 3.05, darkAt: 3.05, face: 0.15, lightAgain: 3.2, skip: 3.5, skipCopy: 5.6, done: 6.2 },
  level1: { firstOut: 1.7, between: 1.75, tail: 5.2, none: 7.5, holdAfter: 2.4, skip: 1.4, you: 9.4 },
  evidence: { d: 1.7, open: 0.9, from: 3.6 },
};
const T = TUNING, H = T.step, EPS = 1e-9;
const clone = (o) => JSON.parse(JSON.stringify(o));
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), toward = (x, y, m) => (x < y ? Math.min(y, x + m) : Math.max(y, x - m)), lerp = ([a, b], k) => a + (b - a) * k;
const ease = (x) => x * x * (3 - 2 * x);

// ---- walking: one rule used to move people and to foresee them ----------------------------------------------------------
// b: { who, path, d, v, rush, hes, brake, halts: [{ d, t }] }.  stopAt: metres before the sill where they will not go further, or null.
function walk(b, stopAt) {
  const w = T.walk, me = WHO[b.who], halt = b.halts.length ? b.halts[0] : null;
  if (halt && b.d <= halt.d + 0.012) { b.v = 0; if ((halt.t -= H) <= 0) b.halts.shift(); return; }
  if (stopAt !== null && b.d < stopAt - 0.012) { b.v = toward(b.v, -w.back, 2 * w.dec * H); b.d = Math.min(stopAt, b.d - b.v * H); return; }      // too close to leaves that will meet: half a step back
  let want = me.speed * (1 + w.hurry * b.rush) * (b.runs && b.d > w.runTo ? w.run : 1);
  if (b.path === 'stairs' && b.d > w.stepsFrom) want *= w.steps;
  if (b.d < w.sillFrom) want *= w.sill + (1 - w.sill) * (b.d / w.sillFrom);
  if (b.hes > 0) want *= w.hesitateTo;
  if (b.brake) want = 0;
  const end = halt ? halt.d : stopAt;
  if (end !== null) { const left = b.d - end; want = left < 0.012 ? 0 : Math.min(want, Math.max(b.brake ? 0 : w.crawl, Math.sqrt(2 * w.dec * 0.8 * left))); }
  b.v = toward(b.v, want, (want > b.v ? w.acc : w.dec) * H);
  b.d -= b.v * H;
  if (end !== null && b.d < end) { b.d = end; b.v = 0; }
}
const body = (c) => {
  const near = c.near ? WHO[c.who].speed * 3.1 : 0, at = T.halt[c.path], t = c.runs ? 0 : c.path === 'stairs' ? (c.puffed ? T.halt.breath : 0) : WHO[c.who].pause, halts = t && !near ? [{ d: at, t }] : [];
  if (c.balk) halts.push({ d: T.halt.balk[0], t: T.halt.balk[1], at: c.balk }); else if (c.wary) halts.push({ d: T.halt.wary[0], t: T.halt.wary[1] });
  if (c.stands) halts.push({ d: T.halt.stands[0], t: T.halt.stands[1], stands: true });
  return { who: c.who, path: c.path, runs: !!c.runs, d: near || PATH_LEN[c.path], v: 0, rush: 0, hes: 0, brake: false, halts };
};
function walkOn(b, until = EPS) { let n = 0; while (b.d > until && n < 3600) { walk(b, null); n++; } return n * H; }
export const walkTime = (c, until) => walkOn(body(c), until);

// ---- the ride -----------------------------------------------------------------------------------------------------------
export function createRide({ ride = 1, seed = 1, relaxed = false, from = null, lastNight = null, first = true } = {}) {
  const slow = relaxed ? T.relaxed : 1, CLOSE = T.door.close * slow, SHUTTING = (1 - T.door.entry) * CLOSE;                       // SHUTTING: from letting go until the gap is too narrow for anybody
  const s = from ? clone(from) : newState(ride, seed, lastNight, !first);          // where everybody really is. Everything a checkpoint needs.
  const again = !!from, night = s.ride, deep = clamp((night - 2) / 3);
  let snapshot = clone(s), events = [], acc = 0;
  let spec = null, coming = [], bodies = new Map(), opened = false, timer = 0, sT = 0, steps = 0, idle = 0, locked = false, downFor = 0, lastSaid = -9, legs = null, best = {}, watch = [], refused = null, hunt = null, mind = null, haunt = null, hushed = [], uneven = false, over = false, lunged = false, blink = null, finger = false, flip = false, flipT = 0;

  const vm = {
    t: 0, night, phase: 'intro', phaseT: 0, stop: s.stop, storey: PLAN.storeys[s.stop], nextStorey: PLAN.storeys[Math.min(6, s.stop + 1)], travel: 0, clock: '', dark: false,
    feed: null, dip: 0, behind: { a: 0, k: 0 }, cabinDark: 0, sign: null, omen: s.omen ? T.alone.rest : 0, petals: false, unease: 0, ghost: null, scare: null, canSkip: false, call: null, hush: null,
    door: { open: 0, state: 'closed', held: false }, button: { down: false, lit: false, red: false }, people: [], loss: null, end: null,
  };
  const api = {
    vm, evidence: null, press: () => { finger = true; flip ? release() : press(); }, release: () => { finger = false; flip ? press() : release(); }, cancel: () => { finger = false; cancel(); }, get finger() { return finger; }, skip, tick, drain() { const e = events; events = []; return e; }, get truth() { return s; }, get encounter() { return spec; },
    checkpoint: () => { const c = clone(snapshot); if (vm.loss) { c.tries++; c.lost = signature(spec); } return c; },      // the start of this storey. After a loss it remembers what happened there, so it need not happen again
  };

  const emit = (type, o = {}) => events.push({ type, ...o });
  const person = (id) => vm.people.find((p) => p.id === id);
  const inside = () => vm.people.filter((p) => p.phase === 'aboard' || p.phase === 'crossing');
  const outside = (p) => p.phase === 'approach' || p.phase === 'wait' || p.phase === 'blocked';
  function add(id, who, path, o) { const p = { id, who, phase: 'approach', path, d: 0, v: 0, lane: 0, hurry: 0, puffed: false, tIn: 0, pT: 0, gesture: null, gT: 0, look: null, wrong: 0, ...o }; vm.people.push(p); return p; }
  function phase(p, name) { if (p.phase !== name) { p.phase = name; p.pT = 0; } }
  function gesture(p, name) { p.gesture = name; p.gT = 0; if (name) emit('gesture', { id: p.id, who: p.who, gesture: name }); }
  function say(p, key, place, about) {
    const n = (s.said[p.id + key] = (s.said[p.id + key] || 0) + 1); lastSaid = vm.t;
    emit('say', { id: p.id, who: p.who, key, place, n, stop: vm.stop, ride: night, night, storey: vm.storey, missed: s.truth[p.who].missed, lastNight: s.lastNight[p.who] || null, aboard: s.aboard.slice(), ghost: (spec && spec.ghost && spec.ghost.kind) || null, ...(about ? { about } : {}), ...(p.as ? { as: p.as } : {}) }); if (key === 'call.unit') p.said = 'unit';
  }
  const teach = (key) => { if (night === 1) emit('teach', { key }); };
  function to(name) { vm.phase = name; vm.phaseT = 0; }
  const clockAt = (w) => { const m = T.world.start + Math.floor(w / 60); return (m < 60 ? '12.' + m : '1.' + String(m - 60).padStart(2, '0')); };

  // ---- the thumb --------------------------------------------------------------------------------------------------------
  function press() { if (!vm.button.down) { vm.button.down = true; downFor = 0; } }
  function release() {
    if (!vm.button.down) return;
    vm.button.down = false; downFor = 0;
    if (!vm.door.held) return;                                    // a brush of the thumb: nothing happened
    vm.door.held = false; emit('release'); shut('release');
  }
  function cancel() {                                             // a call came in, the finger slid off the glass: never a decision
    vm.button.down = false; downFor = 0;
    if (vm.door.held) { vm.door.held = false; timer = T.door.afterCancel * slow; }
  }
  // A red button works backwards: from the moment the doors are open, no thumb holds them and a thumb shuts them. `button.down` goes on meaning `the doors are being held`
  function red(on) {
    if (on === flip) return; flip = on; flipT = 0; vm.button.down = on || finger; downFor = 0; if (!on) vm.button.red = false; else emit('red');
  }
  function skip() {                                               // enough. The end of a loss, or an empty void deck
    if (!vm.canSkip || over) return false;
    over = true; vm.canSkip = false; emit('ride_done', { skipped: true }); return true;
  }
  function thumb() {
    if (flip && finger && vm.button.down && (flipT += H) > T.redGrace) release();               // a thumb left on from habit has this long to notice
    if (vm.button.down) downFor += H;
    if (!vm.door.held && vm.button.down && vm.button.lit && opened && downFor > T.tap - EPS) {
      vm.door.held = true; idle = 0; emit('hold');
      if (vm.door.state === 'closing') { vm.door.state = 'opening'; emit('door_opening', { again: true }); if (vm.scare && vm.scare.kind === 'fingers') vm.scare = null; }
    }
  }

  // ---- the door ---------------------------------------------------------------------------------------------------------
  function shut(by) { if (vm.door.state === 'open' || vm.door.state === 'opening') { vm.door.state = 'closing'; if (anyone()) uneven = true; emit('door_closing', { by }); for (const p of vm.people) if (outside(p) && bodies.has(p.id)) startle(p); } }
  function door() {
    const o = vm.door;
    if (o.state === 'opening') {
      o.open = Math.min(1, o.open + H / T.door.open);
      if (o.open >= 1) { o.state = 'open'; emit('door_open'); if (!opened) { opened = true; timer = spec.grace * slow; if (spec.red) red(true); } }
    } else if (o.state === 'open') {
      if (!o.held && vm.phase === 'stop') { if (!anyone()) timer = Math.min(timer, spec.cast.length ? T.door.afterLast : timer); if ((timer -= H) <= 0) shut('timeout'); }
    } else if (o.state === 'closing') {
      const heel = vm.people.some((p) => p.phase === 'crossing' && p.tIn < T.door.sensorFor), next = o.open - H / CLOSE;
      o.open = heel && o.open >= T.door.sensor ? Math.max(T.door.sensor, next) : Math.max(0, next);
      if (haunt === 'fingers' && vm.phase === 'stop' && o.open <= T.scare.fingers.from && o.open > 0.2) reach();
      if (o.open <= 0) { o.state = 'closed'; o.held = false; emit('door_shut'); }
    }
  }
  const anyone = () => coming.length > 0 || vm.people.some(outside), pale = () => vm.ghost && vm.ghost.kind !== 'glimpse';

  // ---- arriving -----------------------------------------------------------------------------------------------------------
  function arrive() {                                             // the lift is level with a landing; decide who is really there
    snapshot = clone(s); vm.stop = s.stop; vm.storey = PLAN.storeys[s.stop]; vm.nextStorey = PLAN.storeys[Math.min(6, s.stop + 1)]; vm.travel = 0;
    vm.people = vm.people.filter((p) => p.phase === 'aboard'); bodies.clear(); best = {}; watch = []; opened = false; locked = false; idle = 0; sT = 0; refused = null; hunt = null; mind = null; uneven = false; hushed = []; lunged = false;
    vm.ghost = null; vm.petals = false; vm.scare = null; vm.dip = 0; vm.feed = null;
    if (s.stop === 6) return;
    spec = compose(s, T); if (s.lied) { s.lied = false; if (spec.cast.length) spec.cabin = true; } vm.dark = !!spec.dark; haunt = spec.scare; if (!spec.cast.length && !spec.ghost) spec.grace = T.door.graceEmpty; running();
    // The first to arrive cannot make it on a door nobody is holding. A second one follows at an exact distance in time.
    const shutsAt = T.door.open + spec.grace * slow, soonest = shutsAt + SHUTTING + T.margin;
    let sill = 0;
    coming = spec.cast.map((c, i) => {
      const w = walkTime(c), after = w - walkTime(c, T.see[c.path]), seen = shutsAt - T.see.before + after;              // after: seconds from first sight to the sill. seen: arrive by then and you have seen them before the doors start to move
      if (c.when) sill = meet(c, soonest, seen);
      else if (i === 0) { sill = Math.max(soonest, w + 0.3); const call = sill - after; sill += clamp(shutsAt - call, 0, spec.late || 0); }
      else if (!c.after) sill += c.sees ? Math.max(c.gap * slow, after - 2.1) : c.gap * slow;
      if (!c.copy) { const tr = s.truth[c.who]; if (tr.missed) tr.arrived = reachedBy(s, c.who, vm.storey); tr.at = 'landing'; tr.storey = vm.storey; tr.since = s.world; }
      return { ...c, w, start: c.after ? null : c.near ? 0 : sill - w, go: sill - w, sill: c.after ? null : sill };
    });
    if (coming.length > 1 && !coming[0].copy && coming[1].copy && !coming[1].after) mind = { lead: coming[0], tail: coming[1], gap: coming[1].sill - coming[0].sill };
    if (spec.ghost) summon(spec.ghost.kind);
    vanish();
  }
  // Once a night, late on: the light goes, and when it is back one of them is not in the lift. The trolley is. Then the doors open, and guess who is waiting.
  // It is a copy like any other, and it looks like one. What is still standing in the lift is what gives it away.
  // quiet things that nobody in the lift will explain. Counted once each, and only when they really showed: the ending says how many
  function odd(k) { const o = (s.odd ||= []); if (!o.includes(k)) o.push(k); }
  function vanish() {
    if (night < 3 || s.vanished || spec.signal || spec.cabin || spec.dark || !/^(copy|stairs|tail|tcopy|front|pcopy|twins)$/.test(spec.kind)) return;
    const c = spec.cast.find((x) => x.copy && !x.rule && x.who !== 'nurul'), p = c && person(c.who); if (!p || p.phase !== 'aboard') return;
    s.vanished = true; blink = { id: p.id, hide: true }; emit('vanish', { who: p.who });
    const other = vm.people.find((q) => q !== p && q.phase === 'aboard'); if (other) blink.tell = other.id;
  }
  // When somebody comes who is not the only thing on the landing. Seconds after the doors begin to part.
  function meet(c, soonest, seen) {
    const P = T.pontianak, every = lerp(P.every, deep) * slow, strides = Math.round(lerp(P.strides, deep)), full = P.first + (strides - 1) * every, spare = lerp(P.spare, deep) * slow;
    if (c.when === 'tall') return soonest + Math.max(0, lerp(T.tall.full, clamp((night - 3) / 2)) * slow - SHUTTING - T.margin - T.tall.spare) * 0.5;      // near already: a late, short hold is enough
    if (c.when === 'balk') return soonest + T.halt.balk[1] + 0.3;
    let sill, her;
    if (c.when === 'slow') { sill = Math.min(full + P.tooLate * slow, seen); her = sill - P.tooLate * slow; } else { sill = Math.max(soonest, Math.min(full - SHUTTING - spare, seen)); her = sill + SHUTTING + spare; }
    hunt = stalk(her, strides, every); return sill;
  }
  // Even steps in the dark, the last one at `at`. Her pace is the same all night, so that it can be learned: only where she starts to count changes.
  function stalk(at, strides, every) {
    const P = T.pontianak, n = Math.max(4, Math.min(strides, 1 + Math.floor((at - P.soonest) / every))), e = Math.min(every, (at - P.soonest) / (n - 1)); return { n, every: e, first: at - (n - 1) * e, from: P.from };
  }
  function summon(kind) {
    const P = T.pontianak, every = lerp(P.every, deep) * slow, n = Math.round(lerp(P.strides, deep));
    if (kind === 'pontianak') { hunt ||= stalk(P.first + (n - 1) * every, n, every); vm.petals = true; } else if (kind === 'glimpse') hunt = { n: 1, every: 9, first: T.glimpse.dip, from: T.glimpse.d };
    vm.ghost = { kind, d: kind === 'tall' ? T.tall.d : hunt.from, step: 0, bend: 0, state: 'far', t: 0, strides: kind === 'tall' ? 0 : hunt.n };
    if (kind !== 'tall') Object.assign(hunt, { told: false });
  }
  function appear(c) {
    const b = body(c), p = add(c.id, c.who, c.path, { d: b.d, lane: c.lane, puffed: c.puffed, hurry: WHO[c.who].hurry, ...(c.as ? { as: c.as } : {}), ...(c.rule ? { rule: c.rule } : {}) });
    if (c.near) { phase(p, 'wait'); b.go = c.go; }
    for (let t = c.start; t < -EPS; t += H) walk(b, null);          // already on their way when the doors parted
    p.d = b.d; p.v = b.v;
    bodies.set(p.id, Object.assign(b, { c, saw: false, near: c.near }));
    emit('appear', { id: p.id, who: p.who, path: p.path });
  }
  function startle(p) { const b = bodies.get(p.id); if (b.d > 0.5 && p.phase !== 'blocked') b.hes = T.walk.hesitate; b.sure = undefined; }
  // Would they be over the sill before the gap is too narrow, if they hurried from now?
  function canMake(b) { const x = { ...b, halts: clone(b.halts) }; for (let left = (vm.door.open - T.door.entry) * CLOSE - 2 * H; left > 0; left -= H) { x.rush = Math.min(1, x.rush + H / T.walk.hurryIn); walk(x, null); if (x.d <= 0) return true; } return false; }
  // Doors that open and shut hold up whoever is in front. The one behind must not gain by it: the time you were promised between them stays.
  function keepApart() {
    const m = mind; if (!m || !uneven || steps % Math.round(T.gap.check / H)) return;
    const a = person(m.lead.id), b = person(m.tail.id), ba = bodies.get(m.lead.id), bb = bodies.get(m.tail.id);
    if (a && !outside(a)) { if (bb) bb.brake = false; mind = null; return; }
    const free = (x) => walkOn({ ...x, hes: 0, rush: 0, brake: false, halts: clone(x.halts) }), due = (a ? free(ba) : m.lead.go + m.lead.w - sT) + m.gap + T.gap.check;
    if (b) bb.brake = free(bb) < due; else m.tail.start = Math.max(m.tail.start, sT + due - m.tail.w);
  }

  function comeCloser(p) {
    const b = bodies.get(p.id), c = b.c, closing = vm.door.state === 'closing', narrow = vm.door.open < T.door.entry || (vm.door.state === 'opening' && vm.door.open < T.door.wide && b.d > PLAN.standBlocked - 0.02);
    if (b.go > 0 && sT < b.go) { if (!b.saw && sT > T.door.open + T.see.near) notice(p, b); return; }                    // standing there already
    if (!b.saw && b.d <= T.see[p.path] && vm.door.open > 0.7) notice(p, b);
    if (b.hes > 0) b.hes -= H;
    let stopAt = null;
    if (narrow) stopAt = PLAN.standBlocked;
    else if (closing && b.hes <= 0) { if (b.sure === undefined) b.sure = canMake(b); if (!b.sure) stopAt = PLAN.standBlocked; }
    if (closing && c.copy && b.d < 0.425) { stopAt = PLAN.standBlocked; if (b.v > 0) b.v = -1.8 * T.walk.back; if (!lunged) { lunged = true; haunt = s.scare.slams || night % 3 !== 2 ? 'ajar' : 'slam'; emit('lunge', { id: p.id, who: p.who }); } }      // you have let go. That is a no, and a no is always enough: it runs, and it meets the doors
    b.rush = toward(b.rush, closing && b.sure ? 1 : 0, H / T.walk.hurryIn);
    if (stopAt !== null) for (const q of vm.people) if (q !== p && q.phase === 'blocked' && q.d < b.d) stopAt = Math.max(stopAt, q.d + T.walk.queue);
    else if (q !== p && outside(q) && q.d < b.d && narrow && q.d < 1) stopAt = PLAN.standBlocked + T.walk.queue;
    walk(b, stopAt);
    if (b.d <= 0 && vm.door.open >= T.door.entry) return cross(p, b);
    b.d = Math.max(0, b.d); p.d = b.d; p.v = b.v; p.hurry = Math.max(WHO[p.who].hurry, b.rush, c.runs && b.d > T.walk.runTo ? 1 : 0);
    const halt = b.halts[0];
    if (stopAt !== null && Math.abs(b.d - stopAt) < 0.03) { if (p.phase !== 'blocked') { phase(p, 'blocked'); p.v = b.v = 0; gesture(p, null); p.look = 'you'; emit('blocked', { id: p.id, who: p.who }); } }
    else if (stopAt === null || p.phase !== 'blocked') { const stands = halt && b.v === 0 && b.d <= halt.d + 0.012; phase(p, stands ? 'wait' : 'approach'); if (c.balk && b.saw) balk(p, b, stands && halt.at); }
    if (halt && halt.stands && b.v === 0 && !b.stood && p.phase === 'wait') { b.stood = true; p.look = 'you'; gesture(p, null); odd('stands'); emit('stands', { id: p.id, who: p.who }); const own = person(p.who); if (own && vm.t - lastSaid > 0.8) say(own, 'inside.dont', 'in'); }
    if (c.copy && !best[p.id]?.sure) consider(p);
  }
  // Somebody comes round the corner running. Neighbours do that. But if they are standing beside you already, the one outside stops, and only looks.
  function running() {
    const c = spec.cast[0]; if (night < 2 || spec.cast.length !== 1 || spec.ghost || spec.dark || c.rule || c.near || c.path !== 'corridor' || c.who === 'nurul') return;
    if (c.copy) { if (!s.stood) { s.stood = true; c.runs = c.stands = true; spec.grace = T.door.graceStands; } } else if ((s.seed + night + s.stop) % 2 === 0) c.runs = true;
  }
  // They will not get in: they are looking at somebody who is already here. A moment later you see why.
  function balk(p, b, at) {
    if (at && b.balked !== at) { b.balked = at; p.look = at; gesture(p, null); emit('balk', { id: p.id, who: p.who, about: at }); }
    else if (!at && b.balked && p.look === b.balked) p.look = 'you';
  }
  function notice(p, b) {                                         // the lift is open and there is somebody in it: you
    b.saw = true; p.look = 'you'; if (!b.c.wary) gesture(p, 'raise'); say(p, b.c.key, 'out');                          // left behind last night: no wave, only the eyes
    if (night === 1 && !s.learned) teach('hold');
    const own = person(p.who), sig = spec.signal;
    if (b.c.copy && own) watch.push(night < 3 ? { at: sT + 0.45, id: p.who, on: p.id } : { d: night < 5 ? 2.4 : 1.5, id: p.who, on: p.id });
    if (sig && sig.about === p.who && person(sig.by)) watch.push({ at: sT + 0.75, id: sig.by, on: p.id, signal: true });
    if (b.c.sees) for (const q of vm.people) if (bodies.get(q.id)?.balked && q.phase === 'wait') { q.look = p.id; gesture(q, 'look_back'); }
  }
  function cross(p, b) {
    b.d = p.d = 0; p.v = b.v; phase(p, 'crossing'); p.tIn = 0; p.look = null; gesture(p, null);
    emit('cross', { id: p.id, who: p.who });
    if (b.c.copy) return lose(b.c.rule ? 'rule' : 'copy', p);
    s.aboard.push(p.who); s.truth[p.who].at = 'aboard'; s.omen = false;
    const echo = coming.find((c) => c.after === p.who); if (echo) { echo.start = sT; echo.sill = sT + echo.w; }
    if (vm.door.held && !s.learned) { s.learned = true; teach(null); }
    for (const q of vm.people) if (q.phase === 'aboard' && !q.gesture) gesture(q, 'make_room');
  }

  // ---- what else is on the landing ------------------------------------------------------------------------------------------
  function mood(name) { const g = vm.ghost; if (g.state !== name) { g.state = name; emit('ghost', { kind: g.kind, state: name, step: g.step }); } }
  function prowl() {                                              // she moves only when nobody can see her do it
    const g = vm.ghost, h = hunt, L = T.light; if (!g) return;
    g.t += H; if (!g.met && vm.door.open > 0.3) { g.met = true; emit('ghost', { kind: g.kind, state: g.state, step: g.step }); }
    if (g.kind === 'tall') {
      const full = lerp(T.tall.full, clamp((night - 3) / 2)) * slow;
      g.bend = vm.door.held ? Math.min(1, g.bend + H / full) : Math.max(0, g.bend - (H * T.tall.back) / full);
      if (g.bend >= 0.55 && !best.tall) best.tall = { vm: clone(vm) };
      if (g.bend >= 1) { g.state = 'sill'; return lose('tall'); }
      return mood(g.bend >= T.tall.sill ? 'sill' : g.bend >= T.tall.near ? 'near' : g.bend < T.tall.near * 0.6 ? 'far' : g.state);
    }
    const next = h.first + g.step * h.every, last = next - h.every;
    const off = Math.min(g.step < h.n ? Math.abs(next - sT) : 9, g.step > 0 ? Math.abs(sT - last) : 9);
    vm.dip = ease(clamp((L.hold / 2 + L.edge - off) / L.edge));
    if (g.step < h.n && !h.told && sT >= next - L.hold / 2 - L.edge) { h.told = true; emit('dip', { n: g.step + 1, kind: g.kind }); if (g.kind === 'pontianak' && g.step >= h.n - 2) best.pontianak ||= { vm: clone(vm) }; }
    if (g.step < h.n && sT >= next - EPS) {
      g.step++; h.told = false; if (g.kind === 'glimpse') return mood('left');
      g.d = g.step < h.n ? h.from * (1 - g.step / h.n) : 0; mood(g.step >= h.n ? 'sill' : h.n - g.step <= T.pontianak.near ? 'near' : 'far'); emit('stride', { n: g.step, d: g.d });
    }
    if (g.kind === 'pontianak' && g.step >= h.n && vm.door.open >= T.door.entry) { if (vm.door.state !== 'closing') lose('pontianak'); else if (!lunged) { lunged = true; haunt = s.scare.slams ? 'scratch' : 'slam'; } }
  }

  // ---- after you have said no -------------------------------------------------------------------------------------------------
  function frighten(kind, who, dur = T.scare[kind].dur, mode = null) {      // a slam comes one of two ways: 'gap', through the doors, or 'inside', where it already is
    if (kind === 'slam') { mode ||= 'gap'; }
    const at = kind === 'glass' ? 2.2 + 0.35 * ((night * 2 + s.stop) % 4) : kind !== 'slam' ? 0 : mode === 'inside' ? 3.4 + 0.4 * ((s.scare.slams * 3 + night * 5 + s.stop * 3) % 4) : T.scare.gap; if (kind === 'slam' && mode === 'inside') dur = at + 1.5;                // at: when it moves. Never the same wait twice running
    vm.scare = { kind, who, mode, at, t: 0, dur, side: who === 'tall' ? -1 : SLOTS[who] ? (SLOTS[who].x > 0 ? -1 : 1) : 1, level: T.scare[kind].level };     // the glass on the side its original does not hide
    if (kind !== 'slam' || s.scare.last !== 'follow') s.scare.met++; s.scare.last = kind; if (T.scare[kind].level === 3) s.scare.slams++; if (kind === 'roof') for (const p of inside()) p.look = 'up'; if (kind === 'follow') s.scare.big = true;
    emit('scare', { kind, who, level: vm.scare.level });
  }
  function reach() {                                              // the doors are nearly shut, and something is not finished
    const F = T.scare.fingers, p = vm.people.filter((q) => outside(q) && bodies.get(q.id).c.copy && q.d < F.reach).sort((a, b) => a.d - b.d)[0], tall = vm.ghost && vm.ghost.kind === 'tall';
    if (p || tall) { haunt = null; frighten('fingers', p ? p.who : 'tall', (vm.door.open - F.to) * CLOSE); }
  }
  function fright() { const c = vm.scare; if (c && (c.t += H) >= c.dur) { vm.scare = null; if (c.kind === 'roof') for (const p of inside()) if (p.look === 'up') p.look = null; } }

  // ---- everyone in the cabin ------------------------------------------------------------------------------------------------
  function cabin() {
    const out = vm.people.filter((p) => outside(p)).sort((a, b) => a.d - b.d)[0];
    for (const p of vm.people) {
      p.pT += H; if (p.gesture && (p.gT += H) > T.gesture[p.gesture]) p.gesture = null;
      if (p.phase === 'crossing' || p.phase === 'aboard') {
        const was = p.tIn; p.tIn += H;
        if (p.phase === 'crossing') {
          p.v = Math.max(0, p.v - 0.4 * H);
          if (vm.phase !== 'loss' && was < 0.75 && p.tIn >= 0.75) { const line = [p.id, s.truth[p.who].missed ? 'board.return' : 'board.first', null]; if (haunt === 'fingers' || vm.scare) hushed.push(line); else say(p, line[1], 'in'); }     // not a word while the doors are about to do that
          if (p.tIn >= T.settle) { phase(p, 'aboard'); p.v = 0; emit('settled', { id: p.id, who: p.who }); if (out && vm.phase === 'stop') { p.look = out.id; gesture(p, 'look_back'); } }
        } else if (vm.phase === 'stop' && !p.gesture && p.look !== 'you') p.look = out && out.d < 4 ? out.id : pale() && vm.ghost.state !== 'far' ? 'door' : null;
      }
    }
    for (const w of watch) {                                      // an original feels her copy arrive; somebody inside asks you to wait
      const p = person(w.id), q = person(w.on); if (w.done || !p || !q || p.phase !== 'aboard') continue;
      if (w.at !== undefined ? sT >= w.at : q.d <= w.d) { w.done = true; p.look = w.signal ? 'you' : w.on; gesture(p, w.signal ? 'signal' : 'grip'); if (w.signal) say(p, 'inside.signal', 'in', q.who); }
    }
  }
  function consider(p) {                                          // the picture that would have told you
    if (vm.door.open < 0.5 || p.d > T.evidence.from || p.d < 0.4 || (!p.rule && !person(p.who))) return;
    const sure = p.d <= T.evidence.d && vm.door.open >= T.evidence.open && (p.rule || person(p.who).tIn > 1.4);
    if (sure || !best[p.id] || vm.t - best[p.id].t > 0.2) best[p.id] = { t: vm.t, sure, vm: clone(vm) };
  }
  function air() {                                                // light, hair, nerves: slow things that never jump
    const A = T.alone, U = T.unease, L = T.light, lit = vm.phase === 'stop' ? vm.door.state !== 'closed' && vm.door.open > 0.05 : vm.phase === 'travel' && (vm.phaseT < 1.2 || vm.scare || (legs && legs.scare));
    if (vm.phase === 'stop' || vm.phase === 'travel') {
      const want = vm.hush && vm.hush.on ? (vm.button.down !== vm.hush.under ? 0.8 : 1) : (spec.cabin && lit) || (blink && !blink.done) ? 1 : 0; vm.cabinDark = toward(vm.cabinDark, want, H / (want > vm.cabinDark ? L.cabinOff : L.cabinOn));
    }
    if (blink) {
      const p = person(blink.id); if (!blink.done && vm.cabinDark > 0.98) { blink.done = true; if (p) { p.hidden = blink.hide; if (blink.hide) odd('gone'); else p.look = 'you'; } }
      if (blink.done && blink.tell && vm.cabinDark < 0.1 && vm.phase === 'stop' && vm.t - lastSaid > 0.6) { const q = person(blink.tell); blink.tell = null; for (const o of vm.people) if (o !== p && o.phase === 'aboard' && !o.look) o.look = 'you'; if (q && p) say(q, 'inside.left', 'in', p.who); }
    }
    vm.worn = s.lies || 0;                                         // every lie costs a tube, until morning
    // Somebody is behind you, in the door glass. She is only there for part of each floor, and never seen to move: only nearer the next time
    const leg = legs && vm.phase === 'travel' ? s.stop - (night === 1 ? 1 : 0) : 0, u = vm.travel, there = leg > 0 && !vm.scare && !vm.hush && !legs.taken && !s.omen ? clamp((u - 0.08) / 0.16) * (1 - clamp((u - 0.88) / 0.08)) : 0;
    if (vm.behind.a === 0) vm.behind.k = clamp((leg - 1) / (night === 1 ? 3 : 4)); vm.behind.a = toward(vm.behind.a, there, H / (there > vm.behind.a ? 0.8 : 0.3)); if (vm.behind.a > 0.9) odd('glass');
    if (vm.phase !== 'stop') vm.dip = Math.max(0, vm.dip - H * 1.6);
    const want = !s.omen ? 0 : legs && legs.taken ? 1 : A.rest; vm.omen = toward(vm.omen, want, H / (want > vm.omen ? (legs && legs.taken ? 1.2 : A.rise) : A.fade));
    const base = U.night[Math.min(night, U.night.length) - 1] + U.down * clamp((s.stop + vm.travel) / 6); vm.unease = vm.phase === 'level1' ? toward(vm.unease, base * U.deck, H * 0.2) : clamp(base);
  }

  // ---- the lift ---------------------------------------------------------------------------------------------------------------
  function depart() {
    let left = null;
    const lost = vm.people.find((p) => p.hidden); blink = lost ? { id: lost.id, hide: false } : null;                  // back where they were, as if they had never been away
    let near = null;
    for (const p of vm.people) if (outside(p)) {
      const c = bodies.get(p.id).c;
      if (c.copy) { refused = c; if (!near || p.d < near.d) near = { who: p.who, as: p.as, d: p.d }; emit('refused', { id: p.id, who: p.who }); } else { miss(p.who); left ||= p; }
      phase(p, 'gone'); p.v = 0; p.gesture = null;
    }
    for (const c of coming) if (!c.copy) miss(c.who);
    coming = []; if (pale()) mood('left');
    const calm = night === 1 && s.stop === 5 && refused, who = haunt === 'scratch' || !near ? (vm.ghost && vm.ghost.kind === 'pontianak' ? 'pontianak' : null) : near.who;
    const S = !haunt || haunt === 'fingers' || !who ? null : { kind: haunt, who, ...T.scare[haunt], ...(lunged ? { at: 0.12 } : {}) }; haunt = null;
    if (S && S.kind === 'slam') { S.mode = 'gap'; }
    if (refused && near && !S && !lunged && !calm) { const p = person(refused.id); if (p) say(p, 'shut', 'out'); }              // it has something to say about that, through the doors
    else if (left && !refused && !S && !lunged) say(left, 'left', 'out');                                                       // the stairs are still there. So are they, further down
    if (!s.aboard.length && s.stop === T.alone.omenAfter) { s.omen = true; emit('omen'); }
    const taken = !s.aboard.length && s.stop >= T.alone.takenAfter;
    const crowd = inside(), sorry = crowd.length && s.missedNow;
    for (const p of crowd) p.look = sorry || (s.lastNight[p.who] === 'left' && s.stop % 2) ? 'you' : null;           // they saw you do that. Or they remember last night
    s.missedNow = false;
    const lines = hushed; hushed = [];
    if (crowd.length && vm.stop < 6 && !calm) {
      const own = refused && !refused.rule && person(refused.who), quiet = crowd.filter((p) => p.tIn > 4), pick = quiet[(vm.stop + night) % (quiet.length || 1)];
      if (own && (night === 4 || night === 5) && !s.swapped) { s.swapped = true; lines.push([own.id, 'inside.swap', null]); }      // it is one of them. It has no reason to lie
      else if (own && (night === 1 || (night > 5 && (vm.stop + s.seed) % 2 === 0))) lines.push([own.id, 'inside.after', own.who]);
      if (pick && !s.friend && s.stop >= 3 && s.aboard.length) { s.friend = true; lines.length = 0; lines.push([pick.id, 'inside.friend', null]); for (const p of crowd) p.look = 'behind'; }      // they can see who is standing behind you
      else if ((!own || night < 6) && pick && !lines.length && vm.stop < 5) lines.push([pick.id, 'inside.small', null]);
    }
    const rest = S ? S.rest : T.time.rest, till = S ? S.at + S.dur : 0, speak = Math.max(T.time.first, till ? till + T.scare.hush : 0);
    const len = Math.max(s.stop === 5 ? T.time.travelLast : (lines.length ? T.time.travelTalk : T.time.travel)[night > 1 ? 1 : 0], (lines.length ? speak + T.time.line + (lines.length - 1) * T.time.speech : till + 0.7) - rest);
    legs = { from: vm.storey, w: s.world, lines, len, rest, off: false, scare: S, speak, taken, quick: S && S.kind === 'follow' ? 0.62 : 1, u: 0, x: null };
    if (!taken && !s.omen && !(night === 1 && s.stop === 1) && !calm) { const x = between(s, !!S); if (x) { legs.x = { ...x, t: S ? -till : 0, held: 0, dark: 0, step: 0, said: 0, stage: '' }; legs.lines = legs.lines.slice(-1); } }
    legs.feed = watchful(crowd); to('travel');
  }
  // What the lift's own camera adds to this floor. Never while the intercom is asking what you can see, never a clue, and not every time
  function watchful(crowd) {
    if (legs.x || legs.scare || legs.taken || s.omen || vm.stop > 5 || (night === 1 && vm.stop < 1)) return null;
    const n = Math.imul((s.seed | 0) + night * 131 + vm.stop * 7919, 2654435761) >>> 16, some = crowd.filter((p) => p.tIn > 4); if (s.feeds && n % 5 > 2) return null;
    // stare: they all look up at the camera, and not one of them says why
    const kinds = ['turn', 'behind', 'double', 'gone', 'stare'].filter((k) => k !== s.fed && (k !== 'gone' || some.length) && (k !== 'stare' || some.length > 1)); s.feeds = (s.feeds || 0) + 1; s.fed = kinds[(n >> 3) % kinds.length]; return { kind: s.fed, who: some.length ? some[n % some.length].id : null, on: false };
  }
  // Between floors. Returns true if it ended the night.
  function meanwhile(x) {
    const B = BETWEEN, slowly = relaxed ? T.relaxed : 1, room = B.window * slowly * (night === 1 ? B.firstCall : 1), t = (x.t += H), at = (y) => t - H < y && t >= y, down = vm.button.down; if (x.done) return false;
    if (x.kind === 'call') {
      if (at(B.ring)) { vm.call = { key: x.key, about: x.about, n: x.n, state: 'ring', k: 0, left: 1 }; emit('call', { state: 'ring', key: x.key }); for (const p of vm.people) p.look = 'door'; }
      if (at(B.ask)) { x.fresh = !down; x.from = B.ask; vm.call.stale = down; vm.call.state = 'ask'; emit('call', { state: 'ask', key: x.key, about: x.about, n: x.n, night }); for (const p of vm.people) p.look = 'you'; }      // they all want to know what you will say
      if (vm.call && vm.call.state === 'ask') {
        if (!down || t > B.ask + B.lift) x.fresh = true; if (!x.fresh) x.from = t; vm.call.stale = !x.fresh; x.held = down && x.fresh ? x.held + H : 0; vm.button.lit = true;                 // a thumb left on from before is not an answer. The question waits for it to lift, up to a point
        const end = x.from + room; vm.call.k = clamp(x.held / B.yes); vm.call.left = clamp((end - t) / room);
        if (x.held >= B.yes || (t >= end && !x.held)) {
          const yes = x.held >= B.yes, right = x.truth === null || yes === x.truth; vm.call.state = yes ? 'yes' : 'no'; vm.button.lit = false; x.end = t + B.reply; x.wrong = !right; if (x.key === 'count' && yes && right) { x.more = x.end - 0.1; x.end += B.more; }
          if (x.key === 'confess') s.told = yes; emit('call', { state: 'answer', yes, right, key: x.key, about: x.about, n: x.n, night }); for (const p of vm.people) p.look = right ? null : 'you';
        }
      }
      if (x.more && at(x.more)) { emit('call', { state: 'more', key: x.key, n: x.n, night }); for (const p of vm.people) p.look = 'door'; }
      if (x.end && x.wrong && t >= x.end - 0.9 && !x.hit) { x.hit = true; s.lied = true; s.lies = (s.lies || 0) + 1; frighten(s.scare.slams || night === 1 ? 'extra' : 'slam', x.about || s.aboard[s.aboard.length - 1], undefined, 'inside'); x.end = t + vm.scare.dur + 0.4; }      // you lied about somebody. Here is somebody
      if (x.end && t >= x.end) { x.done = true; vm.call = null; L_after(); }
      return false;
    }
    if (x.kind === 'false') {
      const F = B.false; if (at(F.at)) { vm.sign = '1'; emit('trick', { state: 'home', n: s.aboard.length, night }); for (const p of vm.people) p.look = 'door'; }
      if (at(F.still)) { vm.sign = null; emit('trick', { state: 'still', night }); for (const p of vm.people) p.look = 'you'; } if (at(F.stare)) frighten(s.scare.last === 'stare' ? 'scratch' : 'stare', s.aboard[s.aboard.length - 1]);
      if (at(F.done)) { x.done = true; emit('trick', { state: 'over' }); L_after(); } return false;
    }
    const D = B.hush, kind = night === 1 ? D.first : 1; if (at(D.at)) { vm.hush = { under: x.under, t: 0, who: x.who, step: 0, steps: D.steps, k: 0, on: true }; emit('hush', { state: 'dark', who: x.who, night, under: x.under }); for (const p of vm.people) p.look = 'door'; }
    if (!vm.hush) return false; const h = vm.hush; h.t += H; vm.button.lit = h.on;
    vm.sign = h.on && night > 1 && h.t > 0.7 ? String(Math.min(29, 20 + Math.floor((h.t - 0.7) * 1.7))) : null;             // a block of nineteen storeys
    if (at(D.cue)) emit('hush', { state: 'cue', night, under: x.under });
    if (h.on && t > D.cue) {
      if (down !== x.under) { x.held += H; x.dark = 0; if (x.said < D.calls.length && x.held >= D.calls[x.said]) emit('hush', { state: 'call', n: x.said++, who: x.who, night, under: x.under }); }
      else if (t > D.cue + D.grace * slowly * kind || x.held > 0) { x.dark += H; if (x.dark >= D.step * slowly * kind) { x.dark = 0; h.step++; emit('hush', { state: 'step', n: h.step, who: x.who, under: x.under }); if (h.step >= D.steps) { lose('between', null, x.who); vm.loss.under = x.under; return true; } } }
      h.k = clamp(x.held / D.held); if (x.held >= D.held) { h.on = false; vm.button.lit = false; x.end = t + D.after; emit('hush', { state: 'over', who: x.who, night }); for (const p of vm.people) p.look = 'you'; }
    }
    if (x.end && t >= x.end) { x.done = true; vm.hush = null; L_after(); }
    return false;
  }
  function L_after() { legs.speak = vm.phaseT + 0.4; for (const p of vm.people) p.look = null; }
  function miss(who) { const tr = s.truth[who]; tr.missed++; tr.at = 'stairs'; tr.storey = vm.storey; tr.since = s.world; s.missedNow = true; emit('missed', { who }); }
  function travel() {
    const L = legs;
    if (!L.off && vm.phaseT >= L.rest) { L.off = true; vm.people = vm.people.filter((p) => p.phase !== 'gone'); vm.ghost = null; vm.petals = false; vm.dark = false; emit('travel_start', { from: L.from, to: vm.nextStorey }); if (night === 1 && s.stop === 1) teach('rule'); const g = person('goh'); if (g && !L.x && !L.feed && (night === 1 ? s.stop === 0 : s.stop === 4 && (s.seed + night) % 3 === 0)) L.way = g; }
    if (L.way && vm.travel > 0.22 && L.way.phase === 'aboard') { const g = L.way; L.way = null; g.look = 'nobody'; gesture(g, 'make_way'); odd('way'); }      // she moves over for somebody. There is nobody there
    if (L.scare && vm.phaseT >= L.scare.at) { const c = L.scare; L.scare = null; frighten(c.kind, c.who, undefined, c.mode); }
    if (L.feed) { const on = vm.travel > 0.14 && vm.travel < 0.80; if (on && !L.feed.on) { odd('cctv'); emit('feed', { kind: L.feed.kind }); } if (L.feed.kind === 'stare' && on !== L.feed.on) for (const p of vm.people) if (p.phase === 'aboard' && (on ? !p.look : p.look === 'camera')) p.look = on ? 'camera' : null; L.feed.on = on; vm.feed = L.feed; }
    if (L.off && L.x && meanwhile(L.x)) return;
    if (vm.phaseT > L.rest) L.u += H / L.len; if (L.x && !L.x.done) L.u = Math.min(L.u, L.x.kind === 'hush' ? BETWEEN.hush.cap : 0.8);
    if (L.lines.length) L.u = Math.min(L.u, L.x ? 0.9 : 1);
    const u = clamp(L.u); vm.travel = ease(Math.pow(u, L.quick));                              // `quick`: two floors have gone by before the glass is hit
    vm.storey = Math.round(L.from + (vm.nextStorey - L.from) * vm.travel); s.world = L.w + T.world.leg * vm.travel;
    if (L.taken && vm.phaseT >= T.alone.taken) return lose('alone');
    if (L.lines.length && vm.phaseT > L.speak && !vm.scare && (!L.x || L.x.done) && vm.t - lastSaid > T.time.speech) { const [id, key, about] = L.lines.shift(); say(person(id), key, 'in', about); }
    if (u >= 1) { vm.call = vm.hush = vm.sign = null; for (const p of vm.people) p.look = null; s.stop++; s.tries = 0; s.lost = ''; if (night === 1 && s.stop === 2) teach(null); s.stop === 6 ? home() : (arrive(), emit('travel_stop', { coming: spec.cast.map((c) => ({ who: c.who, path: c.path })), ghost: spec.ghost && spec.ghost.kind }), to('stop')); }
  }

  // ---- the ways it ends -----------------------------------------------------------------------------------------------------------
  function lose(cause, p = null, face = null) {
    blink = null; for (const q of vm.people) q.hidden = false;
    vm.call = vm.hush = vm.sign = null; vm.button.lit = false;
    red(false); vm.loss = { cause, who: face || (p ? p.who : cause === 'tall' ? 'tall' : 'pontianak'), idIn: p && !p.rule ? p.who : null, ...(p && p.rule ? { rule: p.rule, ...(p.as ? { as: p.as } : {}) } : {}), idOut: p ? p.id : cause === 'tall' ? 'tall' : 'pontianak', t: 0, quiet: s.tries % 2 === 1 || (cause === 'copy' && s.scare.slams > 0) }; s.scare.slams++; vm.door.held = false; coming = []; vm.scare = null; haunt = null;
    const proof = best[p ? p.id : cause], seen = proof ? proof.vm : clone(vm); seen.loss = null;
    api.evidence = cause === 'between' ? null : { cause, vm: seen, focus: p ? [p.id, p.rule ? null : p.who] : cause === 'alone' ? [proof ? proof.id : null, null] : [vm.loss.idOut, null] };
    for (const q of vm.people) { if (outside(q)) q.v = 0; q.gesture = null; q.look = null; }
    vm.loss.from = vm.storey; emit('loss', { cause, who: vm.loss.who }); to('loss');
  }
  function lossStep() {
    const L = T.loss, was = vm.loss.t, t = (vm.loss.t += H), at = (x) => was < x && t >= x, own = [vm.loss.idIn, vm.loss.idOut], copy = vm.loss.cause === 'copy';
    if (vm.door.state !== 'closing' && vm.door.state !== 'closed' && t >= (vm.loss.cause === 'tall' ? L.tallShut : L.shutAt)) shut('timeout');
    if (copy) {
      for (const p of vm.people) {
        if (!own.includes(p.id)) { if (at(0.4)) p.look = vm.loss.idOut; if (at(1.4)) p.look = vm.loss.idIn; if (at(L.lookAt)) p.look = 'door'; continue; }            // the others look from one to the other, and then at nothing
        if (at(L.lookAt)) p.look = 'you';                                                                                                                              // on the same step, both of them
        const a = p.id === vm.loss.idOut ? L.wrongOut : L.wrongIn; p.wrong = ease(clamp((t - a) / (L.wrongBy - a)));
      }
      vm.cabinDark = Math.max(vm.cabinDark, clamp((t - L.darkAt) / T.light.edge));
    } else {
      for (const p of vm.people) { if (at(H)) p.look = 'door'; if (at(L.lightAgain)) p.look = 'you'; }
      vm.cabinDark = t < L.lightAgain ? Math.max(vm.cabinDark, clamp((t - L.face) / T.light.edge)) : Math.max(0.4, vm.cabinDark - H / T.light.cabinOn);
      if (vm.ghost) vm.ghost.t += H;
    }
    if (t >= L.climbAt) vm.storey = t < L.topBy ? Math.floor(vm.loss.from + (L.blockTop - vm.loss.from) * clamp((t - L.climbAt) / (L.topBy - L.climbAt))) : L.blockTop + Math.floor((t - L.topBy) / L.beyond + EPS);
    vm.canSkip = !over && t >= (copy ? L.skipCopy : L.skip);
    if (at(L.done)) finish();
  }
  function finish() { if (over) return; over = true; vm.canSkip = false; emit('ride_done'); }
  function home() {
    arrive();
    const saved = s.aboard.slice(), missed = Object.keys(s.truth).filter((w) => !saved.includes(w)), perfect = !missed.length, L = T.level1;
    const line = ['rajan', 'nurul', 'sim', 'goh'].filter((w) => saved.includes(w));                                    // Mdm Goh is always the last to leave
    vm.end = { saved, missed, perfect, told: s.told ?? null, t: 0, order: line.map((id, i) => ({ id, at: L.firstOut + i * L.between })), scares: s.scare.met, odd: (s.odd || []).slice() };
    vm.end.len = line.length ? vm.end.order[line.length - 1].at + L.tail + (perfect ? 0.8 : 0) : L.none;
    // Everybody home, the truth told, and one more person wants the lift
    if (night === 5 && perfect && s.told) { vm.end.you = { at: vm.end.order[line.length - 1].at + L.holdAfter + 3.2 }; vm.end.len = vm.end.you.at + L.you; }
    if (perfect && night > 1 && !vm.end.you && (s.seed + night) % 3 === 0) { vm.end.stays = true; vm.end.odd.push('stays'); }      // they walk out. On the CCTV nobody has moved
    to('level1'); emit('travel_stop', { coming: [] }); emit('level1', { saved, missed, perfect });
  }
  function level1Step() {
    const e = vm.end, was = e.t, t = (e.t += H), at = (x) => was < x && t >= x, L = T.level1;
    if (at(T.time.level)) { vm.door.state = 'opening'; emit('door_opening'); }
    e.order.forEach(({ id, at: go }, i) => {
      const p = person(id), last = i === e.order.length - 1; if (!p) return;
      if (at(go)) { phase(p, 'leaving'); p.look = null; if (!last && i % 2 === 0) say(p, 'l1.out', 'in'); }
      if (p.phase === 'leaving') { p.v = WHO[p.who].speed; p.d = 0; }
      if (last && at(go + L.holdAfter)) { p.look = 'you'; if (e.perfect) { gesture(p, 'hold_door'); say(p, 'l1.hold', 'out'); } else { gesture(p, 'look_back'); say(p, 'l1.missed', 'out', e.missed[0]); } }
    });
    const last = e.order.length ? e.order[e.order.length - 1].at + L.holdAfter : L.firstOut; vm.canSkip = !over && t >= last + L.skip;                 // everybody is out, and has said it
    if (e.you) {
      const y = e.you.at; vm.canSkip = false; vm.dip = clamp((t - y + 0.5) / 0.4) * (1 - clamp((t - y - 0.4) / 0.6));
      vm.cabinDark = vm.dip;
      if (at(y)) for (const p of vm.people) phase(p, 'gone');
      if (at(y + 1.9)) emit('you');                                                                      // long enough to think that it is over
      if (at(y + 2.6)) add('you', 'nurul', 'corridor', { d: 5.4, v: 2.0, wave: 0 });
      const me = person('you'); if (me) { me.v = toward(me.v, me.d > 0.62 ? 2.0 : 0, 9 * H); me.d = Math.max(0.42, me.d - me.v * H); if (me.v === 0) phase(me, 'blocked'); me.wave = ease(clamp((t - y - 5.9) / 0.7)); }
      if (t >= y + 7.2) { vm.button.red = vm.button.lit = vm.button.down = true; } if (at(y + 7.2)) emit('button', { by: 'nobody' });      // red works backwards: pressing it shuts
      if (at(y + 7.7)) shut('timeout');
    }
    if (at(e.len)) finish();
  }

  // ---- one step --------------------------------------------------------------------------------------------------------------------
  function step() {
    vm.t += H; vm.phaseT += H; steps++;
    if (vm.phase !== 'travel') s.world += H;
    if (vm.phase === 'intro') {
      if (night === 1 && !again && vm.phaseT >= 0.15 && vm.phaseT < 0.15 + H) teach('goal');
      if (vm.phaseT >= (again ? (spec.cabin ? T.time.retryDark : T.time.retry) : night > 1 ? (rulesFor(night).length ? T.time.introRule : T.time.introLater) : T.time.intro)) to('stop');
    } else if (vm.phase === 'stop') {
      if (vm.door.state === 'closed' && !opened && vm.phaseT >= T.time.level) { vm.door.state = 'opening'; emit('door_opening'); if (!spec.cast.length && !spec.ghost) emit('sound', { key: 'stairs', at: 'stairs' }); }
      if (vm.door.state !== 'closed') sT += H;
      vm.button.lit = !locked && (vm.door.state !== 'closed'); if (vm.phaseT <= H + EPS) vm.button.red = !!spec.red;
      thumb(); door(); keepApart();
      for (const c of coming.slice()) if (c.start !== null && sT >= c.start) { coming.splice(coming.indexOf(c), 1); appear(c); }
      for (const p of vm.people.slice()) if (vm.phase === 'stop' && outside(p)) comeCloser(p);
      if (vm.phase === 'stop') prowl();
      if (vm.phase === 'stop') {
        cabin(); fright();
        if (s.omen && s.stop >= T.alone.takenAfter && steps % 12 === 0 && vm.door.open > 0.6) { const q = vm.people.find((p) => outside(p) && p.d < 4.9); if (q) best.alone = { id: q.id, vm: clone(vm) }; }
        if (vm.door.held && !anyone() && !pale()) { if ((idle += H) > T.door.buzzer) { locked = true; vm.door.held = false; vm.button.lit = false; emit('buzzer'); shut('buzzer'); } } else idle = 0;
        if (vm.door.state === 'closed' && opened) { red(false); vm.button.lit = false; if (vm.scare) vm.scare = null; depart(); }
      }
    } else if (vm.phase === 'travel') { cabin(); fright(); travel(); }
    else if (vm.phase === 'loss') { vm.button.lit = false; door(); cabin(); lossStep(); }
    else if (vm.phase === 'level1') { vm.button.lit = false; door(); cabin(); level1Step(); }
    air(); vm.clock = clockAt(s.world);
  }
  function tick(dt) { acc += Math.max(0, dt) || 0; while (acc > H - 1e-7) { acc -= H; step(); } if (acc < 0) acc = 0; }

  // Begin: neighbours already saved (after a retry) are standing where they stood.
  for (const w of s.aboard) add(w, w, 'corridor', { phase: 'aboard', tIn: 20 });
  arrive(); air(); vm.clock = clockAt(s.world); emit('ride_start', { ride: night, stop: s.stop, retry: again }); emit('night', { n: night });
  return api;
}
