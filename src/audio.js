// Sound. Samples are synthesised offline by tools-audio/sounds.py; here they are placed, timed and filtered from the view model.
// Rules: feet and wheels move only when somebody moves. What you hear is always true, it just does not say who it is.
import { SLOTS, pathAt } from '../shared/plan.js';
import { createDead } from './audio/dead.js';
import { askCopy, moreCopy, replyCopy, pleadCopy } from './story.js';
import { loadSave } from './progression.js';

const db = (x) => 10 ** (x / 20), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), soft = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const WHEEL = Math.PI * 0.236;                                        // one turn of the red wheel, metres
const TREAD = 0.26, STAIR = [2.917, 5.257];                          // metres to the sill at the foot and the top of the flight we can see
const FEET = {                                                       // stride and sole; how a body sounds going down stairs we cannot see
  goh: { set: 'slip', stride: 0.52, g: -15, beat: 0.57, breath: ['breath0', 1.06] },
  rajan: { set: 'shoe', stride: 0.70, g: -13, beat: 0.46, breath: ['breath1', 0.92] },
  sim: { set: 'sandal', stride: 0.48, g: -15, beat: 0.52, breath: ['breath1', 1.0] },
  nurul: { set: 'run', stride: 0.92, g: -14, beat: 0.31, breath: ['breath0', 1.18] },
};
const COUNT = { knock: 4, drop: 3, pot: 2, slip: 5, shoe: 5, sandal: 5, run: 5, floor: 3, sill: 3, relay: 3, tick: 3, meet: 2, tink: 2, carton: 2, bag: 4, ice: 3, drip: 6, 'd:joint': 5, 'd:nail': 5, 'd:brush': 2 };
// What the rest of the block is doing, floor by floor: dB, pan. Silence is a choice too (13).
const BLOCK = {
  19: { road: [-31, .5], drain: [-31, -.5], drips: 1.3 }, 16: { tv: [-31, .6], road: [-35, .4], drips: 2.6 }, 13: { drips: 3.4 },
  10: { tv: [-28, -.6], drain: [-34, .5], drips: 2.2, gate: 1.5 }, 7: { road: [-27, .5], drain: [-33, -.5], drips: 1.6 }, 4: { road: [-25, .4], night: [-37, .6], drips: 1.1 }, 1: {},
};
const FLOORS = [19, 16, 13, 10, 7, 4], FRIGHT = -18;                     // FRIGHT: how loud the loud ones are, before the limiter

export function createAudio(assets, opt = {}) {
  let ctx = opt.ctx || null, bank = null, bus = null, loops = {}, muted = false, ducked = false, sleeping = 0;
  let soften = !!opt.soft; if (opt.soft === undefined && !opt.ctx) try { soften = !!loadSave().settings.soft; } catch { /* no drawer to look in */ }
  const live = !opt.ctx, now = () => (opt.clock ? opt.clock() : ctx.currentTime), up = () => bus && (!live || ctx.state === 'running');
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, last = {}, one = (set) => { const c = COUNT[set]; if (!c) return set; let i = Math.floor(rnd() * c); if (i === last[set]) i = (i + 1) % c; last[set] = i; return set + i; };

  // ---- loading: decode once at 44.1 kHz, cut into small buffers ------------------------------------------------------------
  const Off = globalThis.OfflineAudioContext;
  async function open(raw, table, kind, name, rate = 44100) {
    const whole = await (opt.ctx || new Off(1, 1, rate)).decodeAudioData(raw), sr = whole.sampleRate, head = whole.getChannelData(0).subarray(0, sr >> 1), out = {};
    let k = 0; for (let j = 0; j < head.length; j++) if (Math.abs(head[j]) > Math.abs(head[k])) k = j;
    const late = k / sr - 0.25;                                       // decoders disagree about mp3 padding: a click in the lead-in settles it
    for (const [id, [at, len]] of Object.entries(table)) {
      const a = Math.max(0, Math.round((at + late - (kind === 'loop' ? 0 : 0.0015)) * sr)), n = Math.round(len * sr), b = new AudioBuffer({ length: n, numberOfChannels: whole.numberOfChannels, sampleRate: sr });
      for (let c = 0; c < whole.numberOfChannels; c++) {
        const src = whole.getChannelData(c), dst = b.getChannelData(c); dst.set(src.subarray(a, Math.min(src.length, a + n)));
        if (kind === 'loop') for (let j = 0, f = sr >> 6; j < f; j++) dst[j] = dst[j] * (j / f) + src[a + n + j] * (1 - j / f);      // the last grain of codec noise at the seam
      }
      out[name + id] = b;
    }
    return out;
  }
  const load = async (table, packs) => { const [map, ...raw] = await Promise.all([table, ...packs.map((x) => x[0] + '.mp3')].map((f) => assets('audio/' + f))), out = {}; for (const [i, [id, kind, name]] of packs.entries()) Object.assign(out, await open(raw[i], map[id], kind, name, kind === 'talk' ? 24000 : 44100)); return out; };
  const ready = (async () => {
    if (opt.after) await opt.after;                              // the picture first: a phone on a slow line has one pipe
    const block = await load('map.json', [['one', 'one', ''], ['loop', 'loop', 'loop:'], ['ir', 'ir', 'ir:']]);
    const others = await load('dead.json', [['dead', 'one', 'd:'], ['face', 'one', 'f:'], ['low', 'loop', 'loop:']]).then(async (o) => ({ ...o, ...await load('maul.json', [['maul', 'one', 'm:']]) })).catch((e) => { console.warn('the dead are quiet: ' + e.message); return {}; });      // the lift works without them
    const foley = await load('foley.json', [['foleyloop', 'loop', 'loop:'], ['foley', 'one', 'o:']]).catch((e) => { console.warn('the old lift is running: ' + e.message); return {}; });      // heavier machinery, over the same names
    bank = { ...block, ...others, ...foley }; if (ctx) build();
    load('voice.json', [['voice', 'talk', 'v:']]).then((v) => Object.assign(bank, v)).catch((e) => console.warn('nobody is speaking: ' + e.message));      // last, and never waited for
  })().catch((e) => { console.warn('sound is off: ' + e.message); });

  // The neighbours' own voices, a pack each, and only for whoever is about tonight: the others are let go, a phone has little to spare.
  const heard = new Map();
  function cast(names) {
    for (const w of [...heard.keys()]) if (!names.includes(w)) heard.delete(w);
    return Promise.all(names.filter((w) => !heard.has(w)).map((w) => {
      const lines = {}; heard.set(w, lines);
      return ready.then(() => bank && load(w + '.json', [[w, 'talk', '']])).then((v) => Object.assign(lines, v)).catch((e) => { if (heard.get(w) === lines) heard.delete(w); console.warn(w + ' is not speaking: ' + e.message); });
    }));
  }

  // ---- the room -----------------------------------------------------------------------------------------------------------------
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const low = (f, to) => { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = 0.4; if (to) b.connect(to); return b; };
  const pan = (p, to) => { const s = ctx.createStereoPanner(); s.pan.value = clamp(p, -1, 1); s.connect(to); return s; };
  function space(name, to, g) {
    const src = bank['ir:' + name], c = ctx.createConvolver(); let b = src;
    if (src.sampleRate !== ctx.sampleRate) { const k = src.sampleRate / ctx.sampleRate, n = Math.floor(src.length / k) - 1; b = ctx.createBuffer(2, n, ctx.sampleRate); for (let ch = 0; ch < 2; ch++) { const x = src.getChannelData(ch), y = b.getChannelData(ch); for (let i = 0; i < n; i++) { const p = i * k, j = p | 0; y[i] = x[j] + (x[j + 1] - x[j]) * (p - j); } } }
    c.buffer = b; c.connect(gain(g, to)); return c;
  }
  // Whatever adds up, nothing leaves the phone above -1.3 dBFS: straight up to -4, then a bend. It works on half the signal, so that there is room above.
  function ceiling() { const w = ctx.createWaveShaper(), N = 4097, c = new Float32Array(N), K = 0.63, M = 0.86; for (let i = 0; i < N; i++) { const x = (i / (N - 1) * 2 - 1) * 2, a = Math.abs(x); c[i] = Math.sign(x) * (a < K ? a : K + (M - K) * Math.tanh((a - K) / (M - K))); } w.curve = c; w.oversample = '4x'; w.connect(ctx.destination); return w; }
  const glide = (param, v, tc = 0.05) => { if (Math.abs((param.last ?? 1e9) - v) <= Math.abs(v) * 0.02 + 1e-5) return; param.last = v; param.setTargetAtTime(v, now(), tc); };
  function build() {
    if (bus || !ctx || !bank) return;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 10; lim.attack.value = 0.002; lim.release.value = 0.14; lim.connect(gain(0.5, ceiling()));
    const master = gain(muted || ducked ? 0 : 1, lim), bed = gain(1, master), mix = gain(db(4), bed);      // bed: the building and the living. near, fright: whatever goes on when that stops
    const doorG = gain(0.2, mix), door = low(500, doorG);             // everything on the landing reaches us through the doorway
    bus = { master, bed, near: gain(db(3), master), fright: gain(db(FRIGHT), master), mix, car: gain(1, mix), door, doorG, below: low(850, gain(1, mix)) };
    bus.inCar = space('car', mix, 0.55); bus.inLanding = space('landing', door, 0.6); bus.inStair = space('stair', door, 0.8); bus.inDeck = space('deck', door, 0.5); bus.inShaft = space('stair', bus.below, 1.1); bus.nearCar = space('car', bus.near, 0.55);
    const L = (name, to, p = 0, f = 0) => { const s = ctx.createBufferSource(), g = gain(0, f ? low(f, pan(p, to)) : pan(p, to)); s.buffer = bank['loop:' + name]; s.loop = true; s.connect(g); s.start(now(), rnd() * s.buffer.duration); return { s, g: g.gain, rate: s.playbackRate, pan: null }; };
    loops = { motor: L('motor', bus.car, 0, 2600), fan: L('fan', bus.car, 0, 3000), door: L('door', bus.car), hum: L('hum', door, .1), tv: L('tv', door, .6), road: L('road', door, .5), drain: L('drain', door, -.5), night: L('night', door, .1), ...(bank['loop:low'] ? { low: L('low', bus.car, 0, 1400) } : {}) };
    for (const k of ['tv', 'drain']) { const w = gain(1, k === 'tv' ? bus.inStair : bus.inLanding); loops[k].s.connect(w); w.gain.value = 0; loops[k].wet = w.gain; }
    const source = (name, at, to, loop) => { const b = bank[name]; if (!b) return null; const s = ctx.createBufferSource(), g = gain(0, to); s.buffer = b; s.loop = !!loop; s.connect(g); s.start(now() + 0.004, at); return { s, g }; };
    dead = createDead({ db, clamp, ease: soft, glide, hit, car, out, unison, later, gain, low, source, rnd, live, bus, now, clock: () => clock, soft: () => soften, pan: (p) => { const s = ctx.createStereoPanner(); s.pan.value = clamp(p, -1, 1); return s; } });
  }
  const loudly = new Set(), hold = () => { for (const v of loudly) { v.gain.cancelScheduledValues(now()); v.gain.setTargetAtTime(0, now(), 0.03); } loudly.clear(); };      // a new ride cuts off the last one's scream
  // Play one sample. to = bus name or node, wet = reverb send { node, g }
  function hit(name, g, { at = 0, rate = 1, p = 0, to = bus && bus.car, wet = null, f = 0, wander = 0.05, from = 0, len = 0 } = {}) {
    const b = bank[one(name)]; if (!b || !to) return;
    const s = ctx.createBufferSource(), v = gain(db(g)), out = pan(p, to); s.buffer = b; s.playbackRate.value = rate * (1 + (rnd() - 0.5) * wander);
    s.connect(v); if (f) { const l = low(f, out); v.connect(l); } else v.connect(out);
    if (wet) for (const [node, w] of wet) v.connect(gain(w, node));
    const t = now() + 0.004 + at; if (from || len) { s.start(t, from); if (from) { v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(db(g), t + 0.012); } if (len) { v.gain.setTargetAtTime(0, t + len * 0.7, len * 0.1); s.stop(t + len); } } else s.start(t);
    if (to === bus.fright || to === bus.near) { loudly.add(v); s.addEventListener('ended', () => loudly.delete(v)); }
    if (live) s.onended = () => { v.disconnect(); out.disconnect(); };
  }
  const car = (name, g, o = {}) => hit(name, g, { wet: [[bus.inCar, 0.35]], ...o });
  const out = (name, g, o = {}) => hit(name, g, { to: bus.door, wet: [[bus.inLanding, 0.5], [bus.inStair, 0.25]], ...o });
  const under = (name, g, o = {}) => hit(name, g, { to: bus.below, wet: [[bus.inShaft, 1]], ...o });       // through the shaft: another floor

  // ---- a neighbour --------------------------------------------------------------------------------------------------------------------
  const folk = new Map();
  function meet(p) {
    const f = low(9000), g = gain(1), s = ctx.createStereoPanner(), toLand = gain(1, bus.door), toCar = gain(0, bus.car), wetL = gain(0.4, bus.inLanding), wetS = gain(0, bus.inStair), wetC = gain(0, bus.inCar), wetD = gain(0, bus.inDeck);
    f.connect(g); g.connect(s); s.connect(toLand); s.connect(toCar); for (const w of [wetL, wetS, wetC, wetD]) f.connect(w);
    const k = { who: p.who, d: p.d, tIn: p.tIn, pT: p.pT, phase: p.phase, run: 0, foot: 0.3, turn: 0.12, n: 0, sill: false, away: 0, f: f.frequency, g: g.gain, pan: s.pan, toLand: toLand.gain, toCar: toCar.gain, wetL: wetL.gain, wetS: wetS.gain, wetC: wetC.gain, wetD: wetD.gain, in: f, nodes: [f, g, s, toLand, toCar, wetL, wetS, wetC, wetD], loops: [], idle: 0, breathed: -9 };
    folk.set(p.id, k); return k;
  }
  // What they say comes from where they stand, through the doors and round the corner like their feet. A copy has the very same voice: it is no clue.
  let talking = null;
  const hushed = (to = 0, tc = 0.03) => { if (!talking) return; const { v } = talking; talking = null; v.gain.cancelScheduledValues(now()); v.gain.setTargetAtTime(to, now(), tc); };
  function speak(id, who, text, place) {
    if (!up() || hush) return 0;
    const b = heard.get(who)?.[text]; if (!b) return 0;
    const k = folk.get(id), out = place === 'out', both = talking && talking.out && out && talking.id !== id, s = ctx.createBufferSource(), v = gain(db(out ? 0 : -9)), me = { v, id, out };
    hushed(both ? 0.5 : 0, 0.05);      // one at a time, or nobody is understood. Two of them shouting on the landing may overlap
    s.buffer = b; s.connect(v);
    if (k) v.connect(k.in); else { v.connect(out ? bus.door : bus.car); v.connect(gain(0.3, out ? bus.inLanding : bus.inCar)); }
    s.start(now() + 0.004); talking = me; s.addEventListener('ended', () => { if (talking === me) talking = null; if (live) v.disconnect(); }); return b.duration;
  }
  function roll(k, on) {                                              // wheels only exist while they turn
    if (on && !k.roll && (k.who === 'goh' || k.who === 'sim')) {
      const make = (name) => { const src = ctx.createBufferSource(), v = gain(0, k.in); src.buffer = bank['loop:' + name]; src.loop = true; src.connect(v); src.start(now(), rnd()); k.loops.push(src); if (live) src.onended = () => v.disconnect(); return { g: v.gain, rate: src.playbackRate }; };
      k.roll = make('roll'); if (k.who === 'sim') k.squeak = make('squeak');
    } else if (!on && k.roll && k.idle > 4) { for (const x of k.loops) x.stop(now() + 0.1); k.loops = []; k.roll = k.squeak = null; }
  }
  const lose = (id, k) => { folk.delete(id); const t = now() + 0.6; for (const s of k.loops) s.stop(t); if (live) setTimeout(() => k.nodes.forEach((n) => n.disconnect()), 4000); };
  function person(p, dt, vm) {
    const k = folk.get(p.id) || meet(p), me = FEET[p.who], slot = SLOTS[p.who], inside = p.phase === 'crossing' || p.phase === 'aboard', still = vm.phase === 'loss';
    let step = 0, x = 0, z = 0, y = 0;
    if (p.phase === 'approach' || p.phase === 'wait' || p.phase === 'blocked') { step = Math.abs(p.d - k.d); ({ x, y, z } = pathAt(p.path, p.d)); }
    else if (p.phase === 'crossing') { const L = Math.hypot(slot.x, slot.z), a = soft((p.tIn - dt) / 1.9), b = soft(p.tIn / 1.9); step = L * Math.max(0, b - a); x = slot.x * b; z = slot.z * b; }
    else if (p.phase === 'leaving') { const go = p.pT - k.pT; if (go > 0 && go < 0.5 && p.gesture !== 'hold_door' && p.gesture !== 'look_back' && !k.stopped) step = p.v * go; else if (p.gesture) k.stopped = true; if (k.away > 8) step = 0; k.away += step; x = slot.x * clamp(1 - k.away); z = slot.z - k.away; }
    else { x = slot.x; z = slot.z; }
    if (still && p.phase !== 'approach') step = 0;
    if (dt <= 0 || step > 0.5 || (p.id === 'you' && bank['o:chase'])) step = 0;                     // the last one has a run of their own, and no bag
    k.d = p.d; k.pT = p.pT; k.phase = p.phase; const v = dt > 0 ? step / dt : 0, stairs = p.path === 'stairs' && !inside && p.phase !== 'leaving', treads = stairs && p.d > STAIR[0] && p.d < STAIR[1];
    const hidden = !inside && p.phase !== 'leaving' && (stairs ? p.d > 5.35 : p.d > 5.1), far = Math.hypot(x, z - 2.2, y), cabin = inside || (p.phase === 'leaving' && k.away < slot.z);
    // the way there: near is dry and bright, round the corner is only its echo
    glide(k.g, db(-17 * Math.log10(Math.max(1, far / 1.9)) - (hidden ? 7 : 0) - (k.away > 4 ? (k.away - 4) * 3 : 0))); glide(k.f, hidden ? 1500 : 14000 / (1 + (far / 7) ** 2)); glide(k.pan, clamp(x * 0.42 + (hidden ? Math.sign(x) * 0.15 : 0), -0.8, 0.8));
    const deck = vm.stop === 6; glide(k.toLand, cabin ? 0 : 1, 0.03); glide(k.toCar, cabin ? 1 : 0, 0.03); glide(k.wetC, cabin ? 0.3 : 0); glide(k.wetL, cabin || deck ? 0 : 0.20 + (hidden ? .16 : 0)); glide(k.wetS, cabin || deck ? 0 : stairs ? 0.26 : 0.06); glide(k.wetD, deck && !cabin ? 0.22 : 0);
    const say = (name, g, at = 0, rate = 1) => hit(name, g, { to: k.in, at, rate, wander: 0.04 });
    if (step > 0) {
      const back = (over) => (v > 0 ? -Math.min(dt, over / v) + dt : 0);                                  // place it between frames, one frame late but evenly
      k.run += step; k.foot += step; k.turn += step;
      const stride = treads ? TREAD : me.stride * (v < 0.5 ? 0.7 : 1);
      if (k.foot >= stride) { k.foot = Math.min(k.foot - stride, stride * 0.9); const g = me.g + (treads ? -1 : 0) + (k.n % 2 ? -1.5 : 0) + clamp((v - 1) * 2, -3, 2); say(me.set, g, back(k.foot)); if (cabin) hit('floor', g - 5, { to: k.in, at: back(k.foot) }); if (p.who === 'nurul') { if (k.n % 2) say('bag', -25); if (k.n % 3 === 1) say('ice', -27, 0.03); if (rnd() < 0.18) say('squeal', -34, 0.03); } k.n++; }
      const turn = treads ? TREAD * 2 : WHEEL;
      if (k.turn >= turn) { k.turn = Math.min(k.turn - turn, turn * 0.9); const g = [0, -2.5, -1, -3.5][k.n % 4]; if (p.who === 'goh') say(treads ? 'drop' : 'knock', (treads ? -7 : -6.5) + g + (cabin ? -5 : 0), back(k.turn)); else if (p.who === 'sim' && treads) say('pot', -9 + g, back(k.turn)); }
    }
    k.idle = v > 0 ? 0 : k.idle + dt; roll(k, v > 0);
    if (k.roll) { const on = clamp(v / 1.05) * (treads ? 0.15 : 1); glide(k.roll.g, on ? db(p.who === 'sim' ? -25 : -24) * on : 0, 0.04); if (on) glide(k.roll.rate, 0.75 + 0.3 * on); }
    if (k.squeak) { const on = clamp(v / 0.95) * (treads ? 0 : 1); glide(k.squeak.g, on > 0.05 ? db(-20) * on : 0, 0.05); if (on > 0.05) glide(k.squeak.rate, 0.55 + 0.45 * on); }
    if (p.phase === 'crossing' && !still) {
      const at = (s) => k.tIn < s && p.tIn >= s;
      if (at(0.40)) { if (p.who === 'goh') { say('sill', -9); say('knock', -4, 0.02); } if (p.who === 'sim') { say('sill', -10); say('pot', -12, 0.05); } if (p.who === 'rajan') say('scrape', -17); }
      if (at(1.95)) { if (p.who === 'rajan') { say('carton', -12); hit('floor', -16, { to: k.in }); } if (p.who === 'nurul') { say('bag', -24); say('ice', -23, 0.12); } if (p.who === 'sim') say('pot', -17); if (p.who === 'goh') say('knock', -20); }
    }
    if (p.puffed && !still && clock - k.breathed > 3.4 && ((p.phase === 'wait' && p.d < 5) || (inside && p.tIn > 0.8 && p.tIn < 7))) { k.breathed = clock; say(me.breath[0], -19 - (inside ? p.tIn : 0), 0, me.breath[1]); }
    k.tIn = p.tIn;
  }

  // ---- the ride ------------------------------------------------------------------------------------------------------------------------
  let seen = null, t0 = -1, clock = 0, lastOpen = 0, lastTravel = 0, lastStorey = 0, down = false, motor = false, hush = false, cues = [], next = {}, ride = 1, wasRefused = false, toned = false, lossT = -1, lossV = 0, away = false, dead = null;
  const later = (sec, fn) => cues.push({ at: clock + sec, fn });
  function reset(vm) { hushed(); seen = vm; t0 = -1; lastOpen = vm.door.open; lastTravel = vm.travel; lastStorey = vm.storey; down = false; motor = false; hush = vm.phase === 'loss'; cues = []; lossT = -1; lossV = 0; away = false; hold(); if (dead) dead.reset(); for (const [id, k] of folk) lose(id, k); }
  // Somebody was left on the landing. Whoever it was, they take the stairs, and you hear them start. It is the same sound either way.
  function stairs(who, level = -10, steps = 9, wait = 0.22) {
    const me = FEET[who]; for (let i = 0; i < steps; i++) { const g = level - i * 1.7 - (i % 2) * 1.5, at = wait + i * me.beat * (1 + (rnd() - 0.5) * 0.08); later(at, () => { if (hush) return; under(me.set, g - (who === 'goh' || who === 'sim' ? 6 : 0), { p: -0.3 }); if (who === 'goh') under('drop', g, { p: -0.3, at: 0.13 }); if (who === 'sim') under('pot', g - 2, { p: -0.3, at: 0.13 }); }); }
  }
  const below = (count = 3, level = -13, wait = 0) => { for (let i = 0; i < count; i++) later(wait + i * WHEEL / 1.05, () => !hush && under('knock', level - (i % 2) * 2.5, { p: 0.12 })); };

  function told(e, vm) {
    if (vm !== seen) reset(vm);
    if (e.type === 'ride_start' && ride === 1 && !e.stop && !e.retry) outside('goh', 0.75, 3);                          // the first thing you hear in this game
    const stop = vm.stop, aboard = (w) => vm.people.some((p) => p.id === w && p.phase === 'aboard');
    if (/^(loss|scare|you|hush|call)$/.test(e.type) && !(e.type === 'hush' && e.state === 'over')) hushed();      // whoever was talking stops
    switch (e.type) {
      case 'travel_start': motor = true; if (ride > 1 && stop === 3) for (let i = 0, at = 1; i < 8; i++, at += .46 * .72 ** i) hit('d:nail', -13 - i * 1.4, { to: bus.near, p: -.2 + i * .06, rate: 1.55, at });      // marbles, on the roof of the lift car('relay', -15, { p: .1 }); car('brake_off', -13, { at: 0.09 });
        if (aboard('goh') && ((ride === 1 && stop === 1) || (wasRefused && (ride + stop) % 2))) below(4, -11, 1.9);      // it is with you in the car, and it is also coming from down there
        break;
      case 'door_opening': if (e.again) { car('relay', -16); car('stopend', -15); } else car('unlatch', -10); if (!e.again && stop < 6) { const b = BLOCK[floor(vm)]; if (b.gate) later(b.gate, () => out('gate', -22, { p: .7, f: 2600 })); if (stop === 4) later(2.1, () => out('firedoor', -20, { p: -.5, f: 1100 })); }
        if (stop === 6) later(1.6, () => hit('shutter', -25, { to: bus.door, p: .55, f: 1100, wet: [[bus.inDeck, 1.1], [bus.inStair, .5]] })); break;
      case 'travel_stop': { const first = e.coming ? e.coming[0] : ride === 1 && stop === 2 && aboard('goh') ? { who: 'goh', path: 'corridor' } : null; if (first && first.path === 'corridor' && (first.who === 'goh' || first.who === 'sim')) outside(first.who, 0.06, 1); break; }
      case 'door_open': car('stopend', -11); break;
      case 'door_closing': car('relay', hush ? -26 : -17); if (!hush) car('unlatch', -20, { rate: 1.1 }); break;
      case 'door_shut': car('meet', hush ? -19 : -6); break;
      case 'hold': car('relay', -23, { rate: 1.12 }); break;
      case 'buzzer': car('buzzer', -8, { p: .15, wander: 0 }); break;
      case 'cross': if (!hush) car('sill', -19, { rate: 1.1 }); break;
      case 'refused': wasRefused = true; stairs(e.who); if (!toned) { toned = true; later(1.2, () => !hush && hit('shaft', -21, { to: bus.car, wander: 0 })); } break;
      case 'missed': stairs(e.who); break;
      case 'sound': later(0.7, () => out('firedoor', -13, { p: -.4, f: 1900 })); if (aboard('goh')) for (let i = 0; i < 3; i++) later(2.3 + i * .57, () => !hush && hit('drop', -17 - i, { to: bus.door, p: -.45, f: 1300, wet: [[bus.inStair, 1]] })); break;      // three steps, and then not a fourth
      case 'gesture': { const k = folk.get(e.id); if (!k) break; const o = { to: k.in }; if (e.gesture === 'grip') hit(e.who === 'nurul' ? 'bag' : e.who === 'rajan' ? 'scrape' : 'grip', e.who === 'goh' || e.who === 'sim' ? -14 : -29, o); if (e.gesture === 'make_room') hit(FEET[e.who].set, -23, o); if (e.gesture === 'hold_door') { hit('btn_down', -17, { to: bus.door, p: -.2, wet: [[bus.inDeck, .3]] }); hit('warm', -24, { to: bus.car, at: .5, wander: 0 }); } break; }
      case 'loss': hush = true; motor = false; cues = []; break;
      case 'ride_done': away = true; break;
      case 'call': {                                                    // a tired speaker behind a steel grille, up and to the right
        const line = (x) => hit('v:' + x, -5, { to: bus.near, p: .16, wander: 0, wet: [[bus.nearCar, .28]] });
        if (e.state === 'ring') { car('relay', -12, { p: .16 }); car('buzzer', -20, { p: .16, wander: 0, len: .22, at: .1 }); car('buzzer', -20, { p: .16, wander: 0, len: .22, at: .42 }); }
        if (e.state === 'ask') e.key === 'name' ? hit('v:' + askCopy(e).text, -2, { to: bus.near, p: -.8, wander: 0 }) : line(askCopy(e).text); if (e.state === 'more') { quieter(.05, 1.8); hit('v:' + moreCopy(e), -2, { to: bus.near, p: .8, wander: 0 }); } if (e.state === 'answer') { car('relay', -14, { p: .16 }); line(replyCopy(e)); if (!e.right) quieter(0.12, 1.6); } break;
      }
      case 'you': motor = false; quieter(.12, 12); hit('v:Oi! Wait leh!', -3, { to: bus.door, p: 0, wander: 0, wet: [[bus.inDeck, .3]] }); hit('o:chase', soften ? -13 : -8, { to: bus.door, at: .68, p: .12, wander: 0, rate: .92, len: 2.7, wet: [[bus.inDeck, .24]] }); break;      // feet, from the first step to the sill
      case 'button': hit('btn_down', -6, { to: bus.near, p: 0, wander: 0 }); break;
      case 'feed': car('relay', -25, { p: -.5 }); break;
      case 'trick': if (e.state === 'home') { car('stopend', -9); quieter(.15, 3.2); } if (e.state === 'still') car('relay', -10); break;
      case 'hush': {                                                    // everything stops. What is left is very close to your ear
        const mine = () => hit(FEET[e.who] ? FEET[e.who].set : 'shoe', -10, { to: bus.near, p: .1, rate: .8 });
        if (e.state === 'dark') { motor = false; glide(loops.motor.g, 0, 0.02); car('brake_on', -5); car('rope', -14, { at: .3 }); quieter(0.05, 60); }
        if (e.state === 'cue') for (const [at, g] of [[0, -9], [.62, -7], [1.24, -4]]) hit('meet', g, { to: bus.near, at, rate: .7, f: 700 });      // somebody knocks, on the outside
        if (e.state === 'call') hit('v:' + pleadCopy(e), -3, { to: bus.near, p: e.n % 2 ? .55 : -.55, wander: 0, wet: [[bus.nearCar, .18]] });
        if (e.state === 'step') { mine(); hit('d:near', -12 + 2 * e.n, { to: bus.near, p: 0, len: .7 }); }
        if (e.state === 'over') { quieter(1, 0); car('relay', -12); car('brake_off', -9, { at: .15 }); motor = true; } break;
      }
    }
  }
  const quieter = (to, sec) => { if (dead) dead.quieten(to, sec); };
  const tired = (vm) => 1 - 0.014 * Math.min(5, (vm.night || 1) - 1);
  // The motor has just cut out. For half a second there is nothing, and in it, on the other side of the doors, whoever is coming.
  function outside(who, from, count) { for (let i = 0; i < count; i++) later(from + i * WHEEL / 1.05, () => !hush && under(who === 'goh' ? 'knock' : 'pot', -7 - (i % 2) * 2.5, { p: 0.45 })); }
  const floor = (vm) => (ride === 1 ? FLOORS[vm.stop] || 1 : vm.stop > 5 ? 1 : FLOORS[(vm.stop * 5 + ride * 2) % 6]);

  // Two owners, one sound: both sources start on the same sample.
  function unison(who, side, more = 0, to = bus.car, at = 0) {
    const set = { goh: 'knock', sim: 'pot', rajan: 'carton', nurul: 'ice' }[who], b = bank[set + '1'], g = { goh: -5, sim: -4, rajan: -5, nurul: -6 }[who] + more, when = now() + 0.02 + at; if (!b) return;
    for (const p of [clamp(side * 0.8, -.7, .7), -0.08 * Math.sign(side) * 3]) { const s = ctx.createBufferSource(), v = gain(db(g), pan(p, to)); s.buffer = b; s.connect(v); v.connect(gain(0.45, to === bus.car ? bus.inCar : bus.nearCar)); s.start(when); }
  }

  function run(vm, dt) {
    if (vm !== seen) reset(vm);
    const going = vm.t > t0 && t0 >= 0, step = going ? vm.t - t0 : 0; t0 = vm.t; clock += dt;
    if (going) for (let i = cues.length - 1; i >= 0; i--) if (clock >= cues[i].at) cues.splice(i, 1)[0].fn();
    const d = vm.door, slide = step > 0 ? Math.abs(d.open - lastOpen) / step : 0; lastOpen = d.open;
    if (vm.button.down !== down) { down = vm.button.down; car(down ? 'btn_down' : 'btn_up', down ? -11 : -16, { p: 0 }); }

    // doors and what comes through them
    glide(loops.door.g, slide > 0.02 ? db((hush ? -30 : -9.5) + 6 * Math.log2(clamp(slide / 1.1, .3, 1.2))) : 0, 0.025); if (slide > 0.02) glide(loops.door.rate, 0.78 + 0.28 * slide);
    glide(bus.door.frequency, 380 * (17000 / 380) ** (d.open ** 0.55), 0.03); glide(bus.doorG.gain, 0.20 + 0.80 * d.open ** 0.6, 0.03);

    // the machine
    if (vm.phase === 'travel') {
      const v = step > 0 ? (Math.abs(vm.travel - lastTravel) / step) * 2.9 : 0; lastTravel = vm.travel;
      if (motor && vm.travel > 0.986) { motor = false; glide(loops.motor.g, 0, 0.018); car('brake_on', -8); car('relay', -18, { at: .012 }); car('rope', -30, { at: .34 }); }
      if (motor) { glide(loops.motor.g, db(-8) * clamp(0.18 + v * 0.85, 0, 1.05), 0.07); glide(loops.motor.rate, (0.46 + 0.54 * clamp(v, 0, 1.1)) * tired(vm), 0.08); }
      if (vm.storey !== lastStorey) car('tick', -17, { p: .2 });
    } else if (vm.phase === 'loss') {
      const t = vm.loss?.t || 0, copy = !vm.loss?.cause || vm.loss.cause === 'copy', at = (s) => lossT < s && t >= s; if (lossT < 0) lossT = t;
      if (at(copy ? 4.4 : 3.3)) { motor = true; lossV = 0; car('relay', -17); car('brake_off', -15, { at: .09 }); }                  // only when it is over does the lift go on up
      if (motor && going) { lossV = Math.min(1.12, lossV + dt * 0.55); glide(loops.motor.g, away ? 0 : db(-11) * clamp(lossV + .15), away ? 2.5 : 0.1); glide(loops.motor.rate, 0.46 + 0.56 * lossV, 0.1); }
      if (motor && !away && vm.storey !== lastStorey) car('tick', vm.storey > 19 ? -17 : -22, { p: .2 });
      if (motor && !going) glide(loops.motor.g, 0, 1.1);                                               // still climbing, further off
      lossT = t;
    } else { lastTravel = vm.travel; if (motor || loops.motor.g.last) { motor = false; glide(loops.motor.g, 0, 0.02); } }
    lastStorey = vm.storey;

    // the block
    const quiet = hush ? 0 : 1, deck = vm.stop === 6, B = deck ? {} : BLOCK[floor(vm)], tc = hush ? 0.03 : 0.5, frozen = !going;
    const lit = 1 - 0.92 * (vm.cabinDark || 0), nerve = (vm.night || 1) > 1 && !hush ? db(-41 + 2 * Math.min(5, vm.night - 1) + 9 * (vm.unease || 0)) : 0;      // each night the building runs a little slower, and there is more under it
    glide(loops.fan.rate, tired(vm) * (0.7 + 0.3 * lit) * (1 - 0.05 * (vm.omen || 0)), 0.25); glide(loops.hum.rate, tired(vm)); if (loops.low) glide(loops.low.g, deck ? nerve * 0.3 : nerve, hush ? 0.03 : 1.2);
    glide(loops.fan.g, quiet * lit * db(vm.phase === 'travel' && !motor && vm.travel > .9 ? -33 : deck ? -29 : -24), hush ? 0.03 : 0.18);
    glide(loops.hum.g, quiet && !vm.dark && vm.phase !== 'travel' ? db(deck ? -34 : -28) * (1 - (vm.dip || 0)) : 0, hush ? 0.03 : 0.05);
    for (const k of ['tv', 'road', 'drain', 'night']) { const s = deck ? { road: [-24], night: [-19] }[k] : B[k], g = s && quiet && !frozen ? db(s[0]) : (s && deck ? db(s[0] - 3) : 0); glide(loops[k].g, g, tc); if (loops[k].wet) glide(loops[k].wet, g * 0.8, tc); }
    if (going && !hush) {
      const due = (k, mean, fn) => { if (next[k] === undefined || next[k] < clock - 9) next[k] = clock + mean * (.4 + rnd()); if (clock >= next[k]) { next[k] = clock + mean * (.35 + 1.4 * rnd()); fn(); } };
      if (vm.phase === 'travel') due('roof', 2.4, () => under('drip', -23, { p: rnd() - .5, rate: .8 }));
      else if (d.open > 0.2) due('drip', deck ? 1.9 : B.drips || 2, () => out('drip', -25 - rnd() * 9, { p: rnd() * 1.4 - .7, wander: .3, ...(deck ? { wet: [[bus.inDeck, .5]] } : {}) }));
      if (vm.dark && d.open > 0.1) due('tink', 1.5, () => out('tink', -22, { p: .1 }));
    }
    for (const p of vm.people) if (p.phase !== 'gone') person(p, step, vm);
    for (const [id, k] of folk) if (!vm.people.some((p) => p.id === id && p.phase !== 'gone')) lose(id, k);
    if (dead) dead.frame(vm, step);
  }

  // ---- the phone ---------------------------------------------------------------------------------------------------------------------------
  function level() { if (bus) { const g = bus.master.gain, t = now(); g.cancelScheduledValues(t); g.setTargetAtTime(muted || ducked ? 0 : 1, t, ducked || muted ? 0.02 : 0.12); } }
  function wake() { if (ctx && live && !ducked && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {}); }
  function unlock() {
    if (ctx) return wake();
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older phones */ }
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch { return; }
    const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(0);      // Safari wants a sound inside the touch
    wake(); if (bank) build();
    for (const t of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(t, wake, { passive: true });      // a call, an alarm, Siri: the next touch brings it back
  }
  // The game never stops for a sound. Whatever goes wrong in here is said once and stays in here.
  let faults = 0; const oops = (e) => { if (!faults++) console.warn('a sound went wrong: ' + (e && e.message)); };
  function event(e, vm) { if (e.type === 'ride_start') { ride = e.ride || 1; wasRefused = false; toned = false; } if (!up() || !vm) return; try { told(e, vm); } catch (x) { oops(x); } try { if (dead) dead.event(e, vm); } catch (x) { oops(x); } }
  function frame(vm, dt) { if (!up() || !vm) return; try { run(vm, dt); } catch (x) { oops(x); } }
  return {
    unlock, event, frame, ready, cast, speak: (...a) => { try { return speak(...a); } catch (x) { oops(x); return 0; } },
    setSoft(b) { soften = !!b; },
    setMute(b) { muted = !!b; level(); },
    duck(b) { ducked = !!b; level(); clearTimeout(sleeping); if (!ctx || !live) return; if (b) sleeping = setTimeout(() => ctx.state === 'running' && ctx.suspend().catch(() => {}), 150); else wake(); },
    get state() { return { ctx: ctx && ctx.state, built: !!bus, folk: folk.size, bed: dead ? dead.bed : 1, faults, soft: soften }; }, _build: build,
  };
}
