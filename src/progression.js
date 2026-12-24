// What the phone remembers between nights. Works the same, for one sitting, when storage is blocked.
import { RESIDENTS } from '../shared/plan.js';
const KEY = 'htl.v1';                                            // the same drawer as before: version 1 saves are read and carried over
const SETTINGS = { mute: false, captions: true, reduced: false, relaxed: false, soft: false };
const fresh = () => ({ v: 2, settings: { ...SETTINGS }, unlocked: 1, nights: {}, lastNight: {}, rides: 0, losses: 0, total: 0, best: 0, endings: [], home: [], scares: {}, scaresMet: 0, lastSeed: 0 });
let data = null, playing = 1, begun = false;

const store = () => { try { return globalThis.localStorage || null; } catch { return null; } };
const count = (x, max = 1e6) => (Number.isInteger(x) && x >= 0 ? Math.min(x, max) : 0);
const names = (x, ok) => (Array.isArray(x) ? [...new Set(x)].filter((n) => ok.includes(n)) : []);
const object = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
export const ENDINGS = ['nobody', 'some', 'everyone', 'copy', 'pontianak', 'tall', 'alone', 'between'];
export const SCARES = ['stare', 'fingers', 'scratch', 'follow', 'slam', 'extra', 'ajar', 'faces', 'roof', 'glass'];

// { settings, unlocked: highest night open, nights: { n: { home: who came home on its best run, plays } }, lastNight: { who: 'home' | 'left' } from the last finished night,
//   rides: nights finished, losses, total: endings reached of any kind, best: most neighbours home in one night, endings: kinds seen, home: residents who ever came home, scares: { kind: times }, scaresMet: kinds }
export function loadSave() {
  if (data) return data;
  data = fresh();
  try {
    const o = JSON.parse(store()?.getItem(KEY) || 'null');
    if (o && typeof o === 'object' && !Array.isArray(o)) {
      for (const k in SETTINGS) if (typeof o.settings?.[k] === 'boolean') data.settings[k] = o.settings[k];
      Object.assign(data, { rides: count(o.rides), losses: count(o.losses), best: count(o.best, 4), endings: names(o.endings, ENDINGS), home: names(o.home, RESIDENTS), lastSeed: count(o.lastSeed, 2 ** 31) });
      data.total = Math.max(count(o.total), data.rides + data.losses);
      data.unlocked = Math.max(1, count(o.v === 2 ? o.unlocked : o.level));                    // version 1 called it `level`
      for (const [n, x] of Object.entries(object(o.nights))) if (/^[1-9]\d{0,5}$/.test(n) && +n <= data.unlocked) data.nights[n] = { home: names(object(x).home, RESIDENTS), plays: count(object(x).plays) };
      for (const w of RESIDENTS) if (['home', 'left'].includes(object(o.lastNight)[w])) data.lastNight[w] = o.lastNight[w];
      for (const k of SCARES) if (count(object(o.scares)[k])) data.scares[k] = count(o.scares[k]);
      data.scaresMet = Object.keys(data.scares).length;
    }
  } catch { /* unreadable: start clean */ }
  return data;
}
function keep() { try { store()?.setItem(KEY, JSON.stringify(data)); } catch { /* private mode, full or blocked */ } }

export function saveSettings(patch) { loadSave(); for (const k in SETTINGS) if (typeof patch?.[k] === 'boolean') data.settings[k] = patch[k]; keep(); }

// Begin any night that is open. What comes back goes straight into createRide.
export function startNight(n) {
  loadSave(); playing = Math.min(Math.max(1, Math.floor(n) || 1), data.unlocked); begun = true;
  let seed = 1 + Math.floor(Math.random() * 2147483000); if (seed === data.lastSeed) seed++;
  data.lastSeed = seed; const x = (data.nights[playing] ||= { home: [], plays: 0 }), first = !x.plays; x.plays++; keep();
  return { ride: playing, seed, lastNight: { ...data.lastNight }, first };
}
export const nextRide = () => startNight(loadSave().unlocked);
// After a night: one further if that is open (startNight never goes past what is), the same one again if nobody came home.
export const nextNight = (result) => startNight(playing + (result && names(result.saved, RESIDENTS).length ? 1 : 0));

// Three home opens the next night: one is not enough to be let off.
export const ENOUGH = 3;
// Finishing a night with that many home opens the next one. Returns what changed, for the ending screen.
export function recordEnd(end) {
  if (!end) return null;
  loadSave();
  const saved = names(end.saved, RESIDENTS), kind = saved.length === RESIDENTS.length ? 'everyone' : saved.length ? 'some' : 'nobody', x = (data.nights[playing] ||= { home: [], plays: 1 });
  data.rides++; data.total++; data.best = Math.max(data.best, saved.length);
  const better = saved.length > x.home.length; if (better) x.home = saved;
  if (!data.endings.includes(kind)) data.endings.push(kind);
  data.home = names(data.home.concat(saved), RESIDENTS);
  for (const w of RESIDENTS) data.lastNight[w] = saved.includes(w) ? 'home' : 'left';
  const opened = begun && saved.length >= ENOUGH && playing === data.unlocked; if (opened) data.unlocked++;
  begun = false; keep();
  return { night: playing, better, opened: opened ? data.unlocked : null };
}
// A loss is an ending too: which of them got in.
export function recordLoss(loss) { if (!loss) return; loadSave(); data.losses++; data.total++; if (ENDINGS.includes(loss.cause) && !data.endings.includes(loss.cause)) data.endings.push(loss.cause); keep(); }
export function recordScare(e) { if (!e || !SCARES.includes(e.kind)) return; loadSave(); data.scares[e.kind] = (data.scares[e.kind] || 0) + 1; data.scaresMet = Object.keys(data.scares).length; keep(); }
export function forget() { data = fresh(); playing = 1; begun = false; try { store()?.removeItem(KEY); } catch { /* nothing to remove */ } }
export const _reload = () => { data = null; playing = 1; begun = false; };      // tests
