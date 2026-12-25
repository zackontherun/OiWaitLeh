// Integration (director). Owns the clock, input routing, assets and the glue between engine, scene, UI, words and sound.
import { createRide } from './engine.js';
import { loadSave, nextRide, nextNight, startNight, recordEnd, recordLoss, recordScare, saveSettings } from './progression.js';
import { createScene } from './scene.js';
import { createPeople } from './characters.js';
import { createGhosts } from './ghosts.js';
import { createUI } from './ui.js';
import * as N from './narrative.js';
import { setNight, guestFor, person } from './cast.js';
const casting = (n) => { const seats = setNight(n), guest = guestFor(n)?.person; audio.cast([...Object.values(seats), ...(guest ? [guest] : [])]); return scene.cast(seats, guest); };
import { createAudio } from './audio.js';

const q = new URLSearchParams(location.search), TEST = q.has('test');
const canvas = document.getElementById('view'), root = document.getElementById('ui');

// ---- assets -------------------------------------------------------------------------------------------------------
const mime = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg' };
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
// a phone in a lift loses its signal. Ask again a few times before giving up, and then say what it was
async function fetched(url) {
  for (let n = 0; ; n++) {
    try { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return await r.blob(); }
    catch (e) { if (n === 4) throw Object.assign(e, { line: true }); await new Promise((ok) => setTimeout(ok, 500 * 2 ** n)); }
  }
}
async function assets(name) {
  const ext = name.split('.').pop(), packed = window.__A && window.__A[name];
  let blob;
  if (packed) { blob = new Blob([b64(packed)], { type: mime[ext] || '' }); if (ext === 'bin') blob = await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob(); }
  else blob = await fetched('./assets/' + name);
  if (mime[ext]) { const im = new Image(); im.src = URL.createObjectURL(blob); await im.decode(); URL.revokeObjectURL(im.src); return im; }
  if (ext === 'json') return JSON.parse(await blob.text());
  return blob.arrayBuffer();
}

// ---- state --------------------------------------------------------------------------------------------------------
const save = loadSave(), set = save.settings;
let ride = null, plan = null, shot = 'title', shotT = 0, focus = null, stopCheckpoint = null, paused = false, last = 0, ended = false, result = null;
const LINK = self === top && /^https/.test(location.protocol) ? '\n' + location.origin + location.pathname : '';      // the game's own address, when it has one
const memory = { ride: 0, said: {} };
const idle = createRide({ ride: 1, seed: 1 }).vm;
let audio, scene, ui, undrawn = 0, tv = null;
const apart = () => import(new URL('./tv.js', import.meta.url).href);                                 // the TV half is fetched only when somebody wants it

function begin(opts, from = null) {
  casting(opts.ride).catch(failed); ride = createRide({ ...opts, relaxed: set.relaxed, from }); plan = opts; stopCheckpoint = from; ended = false; result = null;
  shot = 'ride'; shotT = 0; focus = null; memory.ride = opts.ride;
  ui.screen('ride', { ride: opts.ride, night: N.nightCopy?.(opts.ride), retry: !!from });
}
const forced = q.has('seed') ? { ride: +(q.get('ride') || 1), seed: +q.get('seed'), first: !q.has('again') } : null;
const H = {
  assets, onGesture: () => audio.unlock(), onPause: (p) => pause(p),
  onBack: () => { shot = 'loss'; shotT = 99; focus = null; },
  onPress: () => ride && ride.press(), onRelease: () => ride && ride.release(), onCancel: () => ride && ride.cancel(), onSkip: () => ride && ride.skip && ride.skip(),
  onStart: () => { audio.unlock(); begin(forced || nextRide()); },
  onRetryStop: () => { audio.unlock(); begin(plan, stopCheckpoint); },
  onNewRide: () => { audio.unlock(); begin(forced || startNight(plan ? plan.ride : 1)); },            // the same night again
  onNextNight: () => { audio.unlock(); begin(forced || nextNight(ride && ride.vm.end)); },                // the next one, if it is open
  onNight: (n) => { audio.unlock(); begin(startNight(n)); },
  onTitle: () => { audio.duck(false); ride = null; paused = false; stopCheckpoint = null; shot = 'title'; shotT = 0; focus = null; ui.screen('title', { copy: N.titleCopy, save }); },
  onEvidence: () => { if (!ride || !ride.evidence) return; shot = 'evidence'; shotT = 0; focus = ride.evidence.focus; ui.screen('evidence', { loss: ride.vm.loss, copy: N.lossCopy(ride.vm.loss), stop: ride.vm.stop, focus, called: N.nameOf(ride.vm.loss.as), at: (id) => scene.project(id) }); },
  onSettings: (patch) => { Object.assign(set, patch); saveSettings(set); audio.setMute(set.mute); scene.setReduced(!!set.reduced); scene.setSoft?.(!!set.soft); audio.setSoft?.(!!set.soft); },
  getSettings: () => ({ ...set }),
  canTV: !window.__A && self === top && typeof RTCPeerConnection === 'function',
  onTV: async () => {
    if (tv) { tv.stop(); return; }
    try { const m = await apart(); tv = m.host({ press: () => ui.thumb(true), release: () => ui.thumb(false), lost: () => ui.dropThumb(), joined: () => ui.pad(true), closed: () => { tv = null; ui.dropThumb(); ui.pad(false); }, state: () => { const b = (ride ? ride.vm : idle).button; return 's' + (b.lit ? 'l' : '') + (b.red ? 'r' : ''); } }); } catch { ui.pad(false); }
  },
};

const said = (e, l, place) => Math.max(l.dur, audio.speak(e.id, e.as || person(e.who), l.text, place) + 0.2);      // the words stay up for as long as the voice does
function handle(e) {
  audio.event(e, ride.vm);
  if (e.type === 'teach') ui.teach(e.key, N.teachCopy[e.key]);
  if (e.type === 'say') { const l = N.lineFor(e, memory); if (l && l.text) ui.caption({ id: e.id, name: l.name, text: l.text, place: e.key.startsWith('l1') ? 'in' : e.place, dur: said(e, l, e.place), must: e.key === 'call.unit', at: () => scene.project(e.id) }); }
  if (e.type === 'red' && plan.ride === 4 && !memory.red) { memory.red = 1; ui.teach('red', N.teachCopy.red); }
  if (e.type === 'ghost' && N.teachCopy[e.kind] && e.state !== 'left' && plan.ride < 6 && memory[e.kind] !== plan.ride) { memory[e.kind] = plan.ride; ui.teach(e.kind, N.teachCopy[e.kind]); }      // what makes it move, said while it can still save you
  if (e.type === 'call') {                                         // the intercom: a question for the thumb, then whatever it thinks of the answer
    if (e.state === 'ask') { const a = N.askCopy(e); ui.ask(a.text, a.how); }
    if (e.state === 'answer') { ui.ask(null); if (e.key !== 'name' || e.right) ui.caption({ id: 'intercom', name: N.VOICE, text: N.replyCopy(e), place: 'in', dur: 2.4 }); else ui.caption({ id: 'hush', text: N.replyCopy(e), place: 'out', dur: 1.6 }); }
    if (e.state === 'answer' && !e.right) ui.caption({ id: 'worn', name: ' ', text: N.wornCopy(e), place: 'in', dur: 3 });
    if (e.state === 'more') ui.caption({ id: 'hush', text: N.moreCopy(e), place: 'out', dur: 1.8 });
  }
  if (e.type === 'trick') ui.trick(e.state === 'over' ? null : N.trickCopy[e.state](e), plan.ride);
  if (e.type === 'hush') {
    if (e.state === 'cue') ui.ask((e.under ? N.underCopy : N.hushCopy).cue, '', true);
    if (e.state === 'call') { ui.ask(null); ui.caption({ id: 'hush', text: N.pleadCopy(e), place: 'out', dur: 1.9 }); }
    if (e.state === 'step') ui.ask((e.under ? N.underCopy : N.hushCopy).dark, '', true);
    if (e.state === 'over') ui.ask(null);
  }
  if (e.type === 'loss') { ui.ask(null); ui.trick(null); ui.silence(); }
  if (e.type === 'balk') { const l = N.lineFor({ ...e, key: 'balk', place: 'out', ride: plan.ride }, memory); if (l) ui.caption({ id: e.id, name: l.name, text: l.text, place: 'out', dur: said(e, l, 'out'), at: () => scene.project(e.id) }); }
  if (tv && ((e.type === 'scare' && /slam|glass/.test(e.kind)) || e.type === 'loss')) setTimeout(() => tv && tv.buzz(400), e.type === 'loss' ? 1500 : (ride.vm.scare?.at || 0) * 1000);
  if (e.type === 'scare') { recordScare(e); if (/slam|extra|ajar|faces|roof|glass/.test(e.kind)) ui.silence(); }
  if (e.type === 'you') ui.caption({ id: 'you', name: N.youCopy.name, text: N.youCopy.text, place: 'out', dur: 2.4, must: true, at: () => scene.project('you') });
  if (e.type === 'loss') { shot = 'loss'; shotT = 0; stopCheckpoint = ride.checkpoint(); recordLoss(ride.vm.loss); }
  if (e.type === 'level1') { shot = 'level1'; shotT = 0; result = recordEnd(ride.vm.end); }      // they are down: that counts, even if you put the phone away now
  if (e.type === 'ride_done' && !ended) {
    ended = true;
    if (ride.vm.loss) ui.screen('loss', { loss: ride.vm.loss, copy: N.lossCopy(ride.vm.loss), stop: ride.vm.stop, storey: ride.vm.storey, night: plan.ride, evidence: !!ride.evidence });
    else { const r = result; shot = 'epilogue'; shotT = 0; ui.screen('ending', { end: ride.vm.end, copy: N.endingCopy(ride.vm.end, { ...memory, plays: save.nights[plan.ride]?.plays, stuck: !(r && r.opened) && save.unlocked <= plan.ride }), share: N.shareCopy(ride.vm.end, plan.ride) + LINK, night: plan.ride, result: r, nextNight: r && r.opened ? N.nightCopy?.(r.opened) : save.unlocked > plan.ride ? N.nightCopy?.(plan.ride + 1) : null }); }
  }
}

// The test robots only know about doors. With G.auto set, somebody sensible answers the intercom and keeps the light on for them.
let robot = false;
function thumbBetween() {
  const vm = ride && ride.vm; if (!vm) return; const c = vm.call, ab = vm.people.filter((p) => p.phase === 'aboard').map((p) => p.who), want = !!(vm.hush && !vm.hush.under) || !!(c && c.state === 'ask' && (c.key === 'who' ? ab.includes(c.about) : c.key === 'count' ? ab.length === c.n : c.key !== 'name'));
  if (want && !robot) { robot = true; ride.press(); } else if (!want && robot) { robot = false; ride.release(); }
}
function step(dt, draw = true) {
  shotT += dt; if (TEST && window.G && window.G.auto) thumbBetween();
  if (ride && !paused && !scene.lost && !scene.casting && shot !== 'evidence') { ride.tick(dt); for (const e of ride.drain()) handle(e); }
  const vm = shot === 'evidence' ? ride.evidence.vm : ride ? ride.vm : idle;
  const b = ui.button && ui.button(); if (b) Object.assign(vm.button, b);
  audio.frame(vm, dt); const wait = !!(ride && scene.casting); root.classList.toggle('coming', wait); ui.tick(wait ? 0 : dt, vm); undrawn += dt; if (draw) { scene.render(vm, undrawn, { shot, shotT, focus }); undrawn = 0; root.classList.toggle('hurt', scene.hurt); } else scene.debug.people.update(vm, dt, { shot, shotT, focus });
}
function frame(now) { const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; step(dt); requestAnimationFrame(frame); }

function resize() {
  const vv = window.visualViewport, w = innerWidth, h = Math.round(vv ? Math.max(vv.height, innerHeight) : innerHeight);
  const cs = getComputedStyle(document.documentElement), px = (n) => parseFloat(cs.getPropertyValue(n)) || 0;
  scene.resize(w, h, Math.min(window.devicePixelRatio || 1, 3), { top: px('--sat'), right: px('--sar'), bottom: px('--sab'), left: px('--sal') });
  ui.layout(scene.layout());
}
const pause = (p) => { if (p && ride) ride.cancel(); paused = p; audio.duck(p); last = performance.now(); };

function failed(e) { console.error(e); if (ui) ui.fatal(e && e.line ? N.LOST_LINE : undefined); else root.textContent = 'This phone cannot run the lift. Update your browser, or try another phone.'; }

(async () => {
  if (q.has('pad')) return (await apart()).pad(q.get('pad'));               // this phone is only the button
  let pictured; audio = createAudio(assets, { soft: !!set.soft, after: new Promise((ok) => { pictured = ok; }) }); audio.setMute(set.mute);
  ui = createUI(root, H); ui.screen('loading', {});
  scene = await createScene({ canvas, assets, createPeople, createGhosts, reduced: !!set.reduced, soft: !!set.soft });
  addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 120)); resize();
  const called = document.title; document.addEventListener('visibilitychange', () => { if (document.hidden) { ui.rest(); pause(true); } else pause(ui.resting()); document.title = document.hidden && ride && !ride.vm.end ? 'Wait ah.' : called; });      // you put the phone down. They have noticed
  addEventListener('blur', () => ride && ride.cancel()); addEventListener('pagehide', () => pause(true));
  for (const t of ['contextmenu', 'selectstart', 'gesturestart', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  // the title does not wait for people nobody can see yet. The ride does: it stands still until its four are here
  pictured(); const first = casting(forced ? forced.ride : save.unlocked); if (TEST) { await first; await scene.settled; } else first.catch(failed);
  ui.screen('title', { copy: N.titleCopy, save });
  // Tests drive the clock by hand: ?test=1 exposes window.G and does not start requestAnimationFrame.
  if (TEST) window.G = { step, auto: 0, get ride() { return ride; }, get vm() { return ride ? ride.vm : idle; }, scene, ui, audio, H, begin, set, get shot() { return shot; } };
  if (TEST) { step(0); document.documentElement.dataset.ready = '1'; } else { last = performance.now(); requestAnimationFrame(frame); document.documentElement.dataset.ready = '1'; }
})().catch(failed);
