// Runs whole rides against the real engine and the real mixer, into an OfflineAudioContext.
import { createRide } from '../src/engine.js'; import { createAudio } from '../src/audio.js'; import * as N from '../src/narrative.js'; import { setNight, person } from '../src/cast.js'; import { see, solve } from '../tools-audio/bot.js';
const inside = (vm) => vm.people.filter((p) => ['aboard', 'crossing'].includes(p.phase)).length, sees = (vm, k) => vm.ghost && vm.ghost.kind === k;
const POLICY = { solve, hold: () => true, nothing: () => false, trust4: (v, m, vm) => vm.stop === 4 || solve(v, m), copy: (v, m, vm) => solve(v, m) || (inside(vm) > 0 && v.coming.length > 0),
  pontianak: (v, m, vm) => sees(vm, 'pontianak') || solve(v, m), tall: (v, m, vm) => sees(vm, 'tall') || solve(v, m) };
window.mix = async ({ ride, seed, policy, soft = false, max = 220, fps = 60 }) => {
  const plan = () => createRide({ ride, seed }), want = POLICY[policy];
  const drive = (r, each) => { let done = 0, i = 0; const m = {}; for (; i < max * fps && (!done || i - done < 2 * fps); i++) { const w = want(see(r.vm), m, r.vm); if (w && !r.vm.button.down && r.vm.button.lit) r.press(); else if (!w && r.vm.button.down) r.release(); r.tick(1 / fps); const ev = r.drain(); each(i / fps, ev, r.vm); if (ev.some((e) => e.type === 'ride_done')) done = i; } return i / fps; };
  const len = drive(plan(), () => {}), ctx = new OfflineAudioContext(2, Math.ceil((len + 1) * 44100), 44100); let T = 0;
  const audio = createAudio(async (n) => { const q = await fetch('./assets/' + n); return n.endsWith('json') ? q.json() : q.arrayBuffer(); }, { ctx, clock: () => T, soft });
  await audio.ready; const cast = setNight(ride), memory = { ride, said: {} }; await audio.cast(Object.values(cast)); await new Promise((ok) => setTimeout(ok, 1500)); const log = [], bed = [];
  drive(plan(), (t, ev, vm) => { T = t; for (const e of ev) { log.push([+t.toFixed(3), e.type, e.id || e.who || e.by || e.cause || '', e.key || e.gesture || e.kind || e.cause || '', vm.storey, vm.phaseT, e.n ?? e.state ?? '']); audio.event(e, vm); if (e.type === 'say') { const l = N.lineFor(e, memory); if (l) log.push([+t.toFixed(3), 'spoke', e.id, e.key, l.text, audio.speak(e.id, e.as || person(e.who), l.text, e.place), e.place]); } } audio.frame(vm, 1 / fps); bed.push(audio.state.bed); });
  const t0 = performance.now(), b = await ctx.startRendering(), L = b.getChannelData(0), R = b.getChannelData(1), pcm = new Float32Array(L.length * 2); for (let i = 0; i < L.length; i++) { pcm[2 * i] = L[i]; pcm[2 * i + 1] = R[i]; }
  let s = ''; const u8 = new Uint8Array(pcm.buffer); for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return { log, bed, len, faults: audio.state.faults, took: performance.now() - t0, pcm: btoa(s) };
};
window.isReady = true;
