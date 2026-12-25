// Everything flat that lies over the lift: the invisible button, subtitles, the title and the few words after a ride.
// The lift's own door button is the main action on every screen, so the thumb never has to look for anything.
import * as N from './narrative.js';
const words = { ...N };

import { NAMES as CALLED } from './dialogue.js'; import { castFor, person } from './cast.js';
const NAMES = new Proxy({}, { get: (_, seat) => CALLED[person(seat)] });                        // whoever has that place tonight
const ORDER = ['goh', 'rajan', 'sim', 'nurul'];
const NIGHTS = ['The Red Wheel', 'Frangipani', 'The Tall One', 'No Light', '12.43', 'Everybody'];
const SAY = {                                                  // used only where the narrative leaves a gap
  loading: 'The lift is coming.', slow: 'It is taking a while. It may be the connection.', broken: 'This phone cannot run the lift. Update your browser, or try another phone.', reload: 'Try again',
  tagline: ['If you leave someone behind, they can take the stairs.', 'If they are already inside, who is that outside?'],
  begin: 'Hold to begin', again: 'Keep holding', ready: 'Let go', phones: 'Headphones help. Some scares are sudden.',
  goal: 'Get your neighbours downstairs.', hold: 'Hold to keep the doors open. Let go to shut them.', rule: 'Nobody gets out before Level 1.',
  holding: 'Keep holding.', tapped: 'Don’t tap. Press and keep holding.', letgo: 'Now let go.', goon: 'Press to go on',
  retry: (n) => (n ? `Try storey ${n} again` : 'Try that again'), fresh: 'Start the night again', missed: 'What did I miss?', back: 'Back',
  loss: 'They were already inside.', evidence: 'Look again.',
  night: (n) => `Night ${n}`, nights: 'Nights', newest: 'Not yet.', next: (n) => `Night ${n.n}: ${n.name}`, fix: (who) => (who.length === 1 ? `Go back for ${NAMES[who[0]]}` : 'Go back for them'), same: 'Same night again', up: 'Go back up',
  share: 'Tell someone', copied: 'Copied', byHand: 'Copy this and send it.', home: 'Home tonight',
  settings: 'Settings', paused: 'Paused', lift: 'Lift your thumb first.', pause: 'Pause', done: 'Done', resume: 'Keep going', leave: 'Back to the title', sure: 'Leave this ride? Tap again', later: 'The doors wait longer, from your next ride.',
  upright: 'Turn your phone upright.', outside: 'Outside', on: 'On', off: 'Off',
};
const TOGGLES = [['mute', 'Sound', 'The voices are AI-generated.', true], ['captions', 'Captions', ''], ['soft', 'Softer scares', 'No sudden faces or loud sounds.'], ['relaxed', 'Relaxed timing', 'The doors wait longer.'], ['reduced', 'Reduced motion', '']];
const HOLD_TO_BEGIN = 0.8, TAP = 0.35, SHUT = 0.42, CARD = 2.1, HUSH = 0.9, STALLED = 12000;      // seconds; the last in ms

const el = (tag, cls, parent, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; if (parent) parent.append(n); return n; };
const phrases = (n, text) => { n.textContent = ''; for (const t of String(text).match(/[^.!?]+[.!?]+\S*\s*|[^.!?]+$/g) || []) { el('span', 'ph', n, t.trim()); n.append(' '); } return n; };   // lines break between sentences before they break inside one
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = (x) => x * x * (3 - 2 * x);
const str = (o, ...keys) => { if (typeof o === 'string') return o; for (const k of keys) { const v = o && o[k]; if (typeof v === 'string' && v) return v; if (Array.isArray(v) && v.length) return v.join(' '); } return ''; };
const copyOf = (k) => (words.uiCopy && words.uiCopy[k]) || (words.teachCopy && words.teachCopy[k]) || SAY[k];

// ---- the name of the game, cut as a paint stencil whose centre line is the gap between two lift doors ------------------------
const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;
function leaf(x, w, c, s, r, right) {                           // half of a round letter: one door leaf
  const ri = Math.max(2, r - s), X = (u) => (right ? x + w - u : x + u), a = right ? 0 : 1;
  return `M${X(w)} 0H${X(r)}A${r} ${r} 0 0 ${1 - a} ${X(0)} ${r}V${c - r}A${r} ${r} 0 0 ${1 - a} ${X(r)} ${c}H${X(w)}V${c - s}H${X(s + ri)}A${ri} ${ri} 0 0 ${a} ${X(s)} ${c - s - ri}V${s + ri}A${ri} ${ri} 0 0 ${a} ${X(s + ri)} ${s}H${X(w)}z`;
}
const CUT = { cap: 100, s: 16.5, col: 113, seam: 9, g: 12, br: 4.5, the: 34, ts: 7.5, gap: 19 };
function lettering() {
  const { cap: c, s, col, seam, g, br, the: t, ts, gap } = CUT, hw = (col - g) / 2, l = -seam / 2 - col, r = seam / 2, m = (c - s) / 2;
  const H = (x, w) => box(x, 0, s, c) + box(x + w - s, 0, s, c) + box(x + s, m, (w - 2 * s - br) / 2, s) + box(x + (w + br) / 2, m, (w - 2 * s - br) / 2, s);
  const O = (x, w) => leaf(x, (w - br) / 2, c, s, 19, false) + leaf(x + (w + br) / 2, (w - br) / 2, c, s, 19, true);
  const L = (x, w) => box(x, 0, s, c) + box(x + s, c - s, w - s, s), I = (x) => box(x, 0, s, c);
  const D = (x, w) => box(x, 0, s, c) + leaf(x + s + br, w - s - br, c, s, 19, true);
  const F = (x, w) => box(x, 0, s, c) + box(x + s, 0, w - s, s) + box(x + s + br, m + 2, (w - s - br) * 0.84, s);
  const T = (x, w) => box(x, 0, w, s) + box(x + (w - s) / 2, s + br, s, c - s - br);
  const tw = t * 0.62, ty = c + gap, tg = 21, q = (t - ts) / 2 + ty, hx = l + col, tx = hx - tw - tg - tw, my = q, rule = (x, w) => box(x, my + ts / 4, w, ts / 2);      // T and H on one leaf, E on the other: the doorway is the space between two letters
  const small = [box(tx, ty, tw, ts) + box(tx + (tw - ts) / 2, ty + ts, ts, t - ts) + box(hx - tw, ty, ts, t) + box(hx - ts, ty, ts, t) + box(hx - tw + ts, q, tw - 2 * ts, ts) + rule(l, tx - 12 - l),
    box(r, ty, ts, t) + box(r + ts, ty, tw - ts - 1, ts) + box(r + ts, q, tw - ts - 3, ts) + box(r + ts, ty + t - ts, tw - ts - 1, ts) + rule(r + tw + 11, col - tw - 11)];
  return { w: 2 * col + seam, h: 2 * c + 2 * gap + t, low: ty + t + gap, halves: [
    { top: H(l, hw) + O(l + hw + g, hw), mid: small[0], bot: L(l, col - s - 13) + I(l + col - s) },
    { top: L(r, hw - 4) + D(r + hw - 4 + g, hw + 4), mid: small[1], bot: F(r, hw - 2) + T(r + col - hw - 1, hw + 1) }] };
}
function rand(seed) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function paint(canvas, half, art, k, side) {                     // roller paint through a cut sheet, forty years ago
  const w = canvas.width = Math.ceil((art.w / 2) * k), h = canvas.height = Math.ceil(art.h * k), x = canvas.getContext('2d', { willReadFrequently: true });
  x.setTransform(k, 0, 0, k, side ? 0 : w, 0); x.fillStyle = '#ece7d8';
  x.fill(new Path2D(half.top)); x.fill(new Path2D(half.mid)); x.translate(0, art.low); x.fill(new Path2D(half.bot));
  const im = x.getImageData(0, 0, w, h), d = im.data, R = rand(44 + side), N = 64, g = new Float32Array(N * N).map(() => R());
  const n = (u, v) => { const i = Math.floor(u), j = Math.floor(v), a = ease(u - i), b = ease(v - j), at = (p, q) => g[((q % N + N) % N) * N + ((p % N + N) % N)]; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; };
  for (let j = 0, i = 3; j < h; j++) for (let p = 0; p < w; p++, i += 4) {
    if (!d[i]) continue;
    const u = p / k, v = j / k, near = side ? u : art.w / 2 - u, f = n(u * 0.05, v * 0.028) * 0.55 + n(u * 0.21 + 9, v * 0.13) * 0.3 + n(u * 0.9, v * 0.8 + 5) * 0.15;
    let a = 0.86 + 0.14 * clamp((f - 0.2) * 4, 0, 1);             // thin where the roller ran dry
    const chip = n(u * 0.16 + 31, v * 0.12 + 3) * 0.5 + n(u * 0.75, v * 0.6) * 0.32 + n(u * 2.2 + 7, v * 2) * 0.18 + (near < 8 ? (8 - near) * 0.012 : 0);
    if (chip > 0.735) a *= clamp(1 - (chip - 0.735) * 22, 0.1, 1);    // flaked in a few places, more so where the doors meet
    d[i] *= a;
  }
  x.putImageData(im, 0, 0);
}

// ---------------------------------------------------------------------------------------------------------------------------------
export function createUI(root, H) {
  root.textContent = '';
  const doc = document.documentElement, touchy = matchMedia('(pointer: coarse)').matches, art = lettering(), byHand = /[?&]test\b/.test(location.search);
  let L = { button: { x: innerWidth / 2, y: innerHeight - 110, r: 56 }, panelTop: innerHeight - 220, headTop: 60 }, S = { y: innerHeight - 260, h: 40 }, W = innerWidth, VH = innerHeight;
  let name = '', data = {}, shownAt = 0, vmNow = null, sheet = null, tilted = false, slim = false, beside = false;

  // ---- fonts: ours if they arrive, the phone's own until then ----
  const face = (file, style) => Promise.resolve().then(() => H.assets('fonts/' + file)).then((b) => new FontFace('Overpass', b, { weight: '500', style }).load()).then((f) => { document.fonts.add(f); place(); }).catch(() => {});
  if (H.assets) { face('overpass-500.woff2', 'normal'); face('overpass-500-italic.woff2', 'italic'); }

  // ---- structure ----
  const veil = el('div', 'veil', root);
  el('div', 'shade', root); el('div', 'dim', root);   // after a ride the panel loses its light, all but the one button
  const capBox = el('div', 'caps', root); capBox.setAttribute('aria-hidden', 'true');
  const page = {}; const sec = (k, label) => { const s = page[k] = el('section', 'page ' + k, root); if (label) s.setAttribute('aria-label', label); s.inert = true; return s; };
  const press = (cls, parent, text) => { const b = el('button', cls, parent, text); b.type = 'button'; return b; };
  const reload = (parent) => press('again', parent, SAY.reload).addEventListener('click', () => location.reload());
  const load = sec('loading'), loadBox = el('div', 'middle', load), loadLine = el('p', '', loadBox, SAY.loading); reload(loadBox);
  const fa = sec('fatal'), faBox = el('div', 'middle', fa), faLine = el('p', '', faBox); reload(faBox);

  const ti = sec('title', 'Hold the Lift');
  const sign = el('h1', 'sign', ti); sign.setAttribute('aria-label', 'Hold the Lift');
  const doors = [0, 1].map((i) => { const c = el('canvas', i ? 'r' : 'l', sign); c.setAttribute('aria-hidden', 'true'); return c; });
  const tag = el('p', 'tag', ti), phones = el('p', 'corner left', ti), nightsBtn = press('corner left', ti, SAY.nights);

  const card = el('div', 'card', root); card.setAttribute('aria-hidden', 'true');
  const lo = sec('loss'); const loLine = el('p', 'line', lo);
  const ev = sec('evidence'); const evLine = el('p', 'line', ev), evNames = el('div', 'who', ev);
  const en = sec('ending'); const enIn = el('div', 'notice', en);

  // the lift's own button, under every screen, with words above it and at its sides
  const ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); ring.setAttribute('class', 'ring'); ring.setAttribute('aria-hidden', 'true'); ring.setAttribute('viewBox', '-100 -100 200 200');
  ring.innerHTML = '<circle class="u" r="98.5"/><circle class="a" r="98.5"/><circle class="b" r="98.5" pathLength="1"/><g class="g"><path class="u" d="M-8 -26V26M8 -26V26M-20 -20L-42 0L-20 20zM20 -20L42 0L20 20z"/><path d="M-8 -26V26M8 -26V26M-20 -20L-42 0L-20 20zM20 -20L42 0L20 20z"/></g>'; root.append(ring);
  const cue = el('p', 'cue', root); cue.setAttribute('aria-hidden', 'true');
  const hold = press('hold', root), left = press('side left', root), right = press('side right', root), gear = press('corner right', root, SAY.settings), rest = press('rest', root);
  rest.setAttribute('aria-label', SAY.pause); rest.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path class="u" d="M6.5 3.5v13M13.5 3.5v13"/><path d="M6.5 3.5v13M13.5 3.5v13"/></svg>';

  const se = sec('settings', SAY.settings), seHead = el('p', 'head', se, SAY.paused), list = el('ul', 'rows', se);
  const ruleLi = el('li', 'posted', list);                         // the notice, for anybody who has forgotten it
  const rows = TOGGLES.map(([key, label, hint, flip]) => {
    const b = press('', el('li', '', list)); b.setAttribute('role', 'switch');
    const t = el('span', '', b, label), sm = hint ? el('small', '', t, hint) : null; const v = el('span', 'v', b); v.setAttribute('aria-hidden', 'true');
    const show = () => { const on = !!H.getSettings()[key] !== !!flip; b.setAttribute('aria-checked', on); v.textContent = on ? SAY.on : SAY.off; if (key === 'relaxed') sm.textContent = name === 'title' ? hint : SAY.later; };
    b.addEventListener('click', () => { H.onSettings({ [key]: !H.getSettings()[key] }); if (key === 'reduced') remember(); motion(); show(); if (key === 'captions' && !H.getSettings().captions) wipeCaptions(); });
    return { show };
  });
  const tvLi = el('li', '', list), tvBtn = press('', tvLi), tvText = el('span', '', tvBtn, 'Play on a TV'); el('small', '', tvText, 'Open this page on a TV or laptop. Your phone is the button.'); const tvV = el('span', 'v', tvBtn, ''); tvBtn.addEventListener('click', () => { close(); H.onTV(); });
  const leaveLi = el('li', '', list), leave = press('', leaveLi, SAY.leave), seDone = press('side mid', se, SAY.done);
  const ni = sec('nights', SAY.nights), niList = el('ul', 'rows', ni), niNote = el('p', 'note', ni), niDone = press('side mid', ni, SAY.back);
  const sh = sec('share', SAY.share), shLine = el('p', 'head', sh), field = el('textarea', '', sh), shDone = press('side mid', sh, SAY.done);
  field.readOnly = true; field.rows = 4; field.setAttribute('aria-label', SAY.byHand);
  for (const n of [field, niList]) for (const t of ['contextmenu', 'selectstart', 'touchmove', 'dblclick']) n.addEventListener(t, (e) => e.stopPropagation(), { passive: true });      // the page refuses these; here a finger may scroll, or select and copy
  const turn = el('p', 'turn', root, SAY.upright);
  const live = el('p', 'sr', root); live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');

  // ---- motion preference: the phone's, until the player says otherwise ----
  const remember = () => { try { localStorage.setItem('htl.motion', '1'); } catch { /* storage blocked */ } };
  const chosen = () => { try { return !!localStorage.getItem('htl.motion'); } catch { return false; } };
  const still = () => !!H.getSettings().reduced;
  function motion() { root.classList.toggle('still', still()); }
  function followPhone() { if (!chosen() && matchMedia('(prefers-reduced-motion: reduce)').matches && !still()) H.onSettings({ reduced: true }); motion(); }

  // ---- layout ----
  function place() {
    W = innerWidth; VH = innerHeight;
    const b = L.button, set = (k, v) => root.style.setProperty(k, Math.round(v) + 'px');
    beside = W > VH && VH < 520; const big = W >= 900 && VH >= 700, sat = parseFloat(getComputedStyle(doc).getPropertyValue('--sat')) || 0, top = sat + 56;
    S = L.strip && L.strip.h ? L.strip : { y: L.panelTop - 40, h: 40 }; slim = beside || S.h < 58;           // slim: one line of words fits between the wheels and the panel, never two
    set('--w', W); set('--h', VH); set('--bx', b.x); set('--by', b.y); set('--br', b.r); set('--pt', L.panelTop); set('--sh2', S.h); set('--ht', Math.max(0, L.headTop || 0)); set('--col', W / 2 - b.r * 4.17 - 34);
    // The name is painted across the two door leaves, half on either side of the light, and the tagline under it, one sentence to a leaf.
    // f is the title shot's pixels per unit tangent, eye its horizon, gap the lit doorway (scene/layout.js). Without them: a plain centred stack.
    const tr = L.title, f = tr ? tr.f || (VH - tr.y - tr.h) / 0.61 : 0, eye = tr ? tr.eye || tr.y + tr.h + f * 0.18 : 0, ty = eye + f * 0.15, y0 = tr ? eye - f * 0.13 + 4 : top;
    const taglineH = tr ? 0 : big ? 146 : VH <= 600 ? 112 : 124, room = (tr ? ty - 12 : Math.min(L.panelTop - 12, b.y - b.r - 17) - 38) - y0;
    const sw = Math.round(clamp(Math.min(W * 0.66, (room - taglineH) * (tr ? 1 : 0.9) * (art.w / art.h)), 110, 420)), sh = sw * art.h / art.w, lit = tr ? (tr.gap ? (tr.gap.x1 - tr.gap.x0) / 2 : f * 0.0133) + 1 : 0;
    set('--sw', sw); set('--sh', sh); set('--sy', y0 + Math.max(0, (room - sh - taglineH) * (tr ? 0.6 : 0.42))); set('--ty', ty); set('--tw', Math.min(W / 2 - 34, 150 * (big ? 1.4 : 1))); set('--rest', Math.max(0, lit - sw * CUT.seam / art.w / 2));
    const k = (sw / art.w) * Math.min(3, devicePixelRatio || 1);
    if (Math.abs(k - (place.k || 0)) > 0.01) { place.k = k; doors.forEach((c, i) => paint(c, art.halves[i], art, k, i)); }
    const was = tilted; tilted = touchy && W > VH && (L.panelTop < 150 || VH < 300);
    root.classList.toggle('tilted', tilted); turn.setAttribute('role', tilted ? 'alert' : 'none');
    root.classList.toggle('leaves', !!tr && !beside); root.classList.toggle('tight', !!tr && W < 700 && eye - f * 0.18 < sat + 44);
    root.classList.toggle('beside', beside); root.classList.toggle('big', big); root.classList.toggle('slim', slim);
    if (tilted !== was) { if (tilted) drop(); sync(); }
    caps.forEach(measure); under(); if (name === 'ending') dark();
  }

  // ---- the thumb: the hold lasts until the last finger is off the glass ----
  const fingers = new Set();
  let owner = null, downAt = 0, downOn = '', heldFor = 0, lastInput = -1e9, tries = 0, latched = false, ready = false, leaving = 0, next = null;
  const now = () => performance.now(), buzz = (n) => { try { if (navigator.vibrate) navigator.vibrate(n); } catch { /* not here */ } }, held = () => (byHand ? heldFor : (now() - downAt) / 1000);
  function down(id) {
    lastInput = now(); if (tilted || sheet || leaving) return false;
    fingers.add(id); if (owner !== null) return true;             // a second thumb: the first one's hold goes on
    owner = id; downAt = now(); downOn = name; heldFor = 0; ready = false; hold.classList.add('down');
    if (name === 'ride') { if (vmNow && vmNow.canSkip && H.onSkip) return H.onSkip(), true; H.onPress(); lesson.down = true; lesson.t = 0; if (vmNow && vmNow.button.lit) buzz(8); }
    return true;
  }
  function up(id, inside = true) {
    lastInput = now(); if (!fingers.delete(id) || owner === null) return;
    if (fingers.size) { owner = fingers.values().next().value; return; }
    const from = downOn, long = held(), was = ready; owner = null; heldFor = 0; ready = false; hold.classList.remove('down'); ring.style.setProperty('--p', 0);
    if (H.onGesture) H.onGesture();                              // a phone allows sound when a finger lifts, not when it lands
    if (name === 'ride') { H.onRelease(); lesson.up(long < TAP && from === 'ride'); return; }
    if (from !== name || !inside || (downAt - shownAt < 180 && long < 0.3)) return mainCue();
    if (name === 'title' && !was && ++tries < 2) { part(0, true); return setCue(...around(SAY.again)); }      // once: hold, then let go. Somebody who taps twice has said what they want
    primary();
  }
  function drop() { fingers.clear(); if (owner === null) return; owner = null; heldFor = 0; latched = ready = false; hold.classList.remove('down'); ring.style.setProperty('--p', 0); lesson.down = false; if (name === 'ride') H.onCancel(); else { if (name === 'title') part(0, true); mainCue(); } }
  function lost(id) { if (!fingers.has(id)) return; if (fingers.size === 1) return drop(); fingers.delete(id); owner = fingers.values().next().value; }
  hold.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button !== 0) return; e.preventDefault(); if (down(e.pointerId)) try { hold.setPointerCapture(e.pointerId); } catch { /* older engines */ } });
  hold.addEventListener('pointerup', (e) => { const r = hold.getBoundingClientRect(), m = 24; up(e.pointerId, e.clientX > r.left - m && e.clientX < r.right + m && e.clientY > r.top - m); });
  for (const t of ['pointercancel', 'lostpointercapture']) hold.addEventListener(t, (e) => lost(e.pointerId));
  hold.addEventListener('dragstart', (e) => e.preventDefault());
  root.addEventListener('click', () => { if (H.onGesture) H.onGesture(); });
  hold.addEventListener('click', (e) => {                        // assistive tech sends a click and nothing else: first one holds, the next lets go
    e.preventDefault(); if (now() - lastInput < 500 || leaving) return;
    if (name !== 'ride') return primary();
    if (latched) { latched = false; up('at'); } else if (down('at')) latched = true; lastInput = -1e9;
  });
  const key = (e) => e.code === 'Space' || e.code === 'Enter' || e.key === ' ' || e.key === 'Enter', mine = (e) => key(e) && (!e.target.closest || !e.target.closest('button, textarea') || e.target === hold);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (sheet) return close(); if (name === 'ride' && !rest.hidden) return open('settings'); } if (!mine(e) || sheet) return; e.preventDefault(); if (!e.repeat) down('key'); });
  addEventListener('keyup', (e) => { if (fingers.has('key') && key(e)) { e.preventDefault(); up('key'); } });
  addEventListener('blur', drop); document.addEventListener('visibilitychange', () => { if (document.hidden) { drop(); if (name === 'ride' && !sheet && vmNow && !vmNow.loss && !vmNow.end) open('settings', false); } else setTimeout(() => { stopped = false; sync(); }, 0); });       // come back to a lift that waited

  // ---- what each button does on each screen ----
  function go(fn, quick) {                                       // the doors shut on the title, and the night begins behind them
    if (leaving) return; next = fn; tries = 0; if (quick || name !== 'title') { cut(700); return fn(); }
    leaving = SHUT; root.classList.add('leaving'); part(0, false); setCue(''); veil.style.transition = `opacity ${SHUT * 1000 - 60}ms ease-in`; veil.style.opacity = 1;
  }
  function primary() {
    if (name === 'title') go(() => H.onStart());
    else if (name === 'loss' || name === 'evidence') { cut(320); H.onRetryStop(); }
    else if (name === 'ending') { cut(900); home().length && H.onNextNight ? H.onNextNight() : H.onNewRide(); }
  }
  left.addEventListener('click', () => { if (name === 'loss' || name === 'ending') { cut(700); H.onNewRide(); } else if (name === 'evidence') { const back = lastLoss; if (H.onBack) H.onBack(); if (name === 'evidence') screen('loss', back); } });
  right.addEventListener('click', () => { if (name === 'loss') { cut(260); H.onEvidence(); } else if (name === 'evidence') primary(); else if (name === 'ending') share(); });
  let sharing = false;
  async function share() {                                       // a page inside another page may be refused both ways, so nothing is claimed before it has happened
    const text = (typeof data.share === 'string' ? data.share : str(data.share, 'text')) || 'HOLD THE LIFT\n' + SAY.tagline.join('\n'); if (sharing) return; sharing = true;
    try {
      if (navigator.share) try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
      try { await Promise.race([navigator.clipboard.writeText(text), new Promise((_, no) => setTimeout(no, 1500))]); if (name !== 'ending') return; right.textContent = live.textContent = SAY.copied; setTimeout(() => { if (name === 'ending') right.textContent = SAY.share; }, 1800); return; } catch { /* by hand, then */ }
      if (name !== 'ending') return;
      field.value = text; shLine.textContent = SAY.byHand; open('share'); field.focus({ preventScroll: true }); field.setSelectionRange(0, text.length);
      let did = false; try { did = document.execCommand('copy'); } catch { /* no */ } if (did) shLine.textContent = SAY.copied + '.'; live.textContent = shLine.textContent;
    } finally { sharing = false; }
  }
  gear.addEventListener('click', () => open('settings')); rest.addEventListener('click', () => open('settings')); nightsBtn.addEventListener('click', () => open('nights'));
  for (const b of [seDone, niDone, shDone]) b.addEventListener('click', () => close());
  leave.addEventListener('click', () => { if (name === 'ride' && leave.textContent !== SAY.sure) { leave.textContent = live.textContent = SAY.sure; return; } sheet = null; cut(900); if (H.onTitle) { H.onTitle(); sync(); } else location.reload(); });
  function open(s, focus = true) {
    sheet = s; drop(); if (s === 'settings') { rows.forEach((r) => r.show()); leave.textContent = SAY.leave; leaveLi.hidden = name === 'title'; tvLi.hidden = !H.canTV || name !== 'title'; ruleLi.textContent = ''; const posted = (name === 'ride' && ((data.night || {}).rules || night(data.ride || 1).rules)) || []; ruleLi.hidden = !posted.length; if (posted.length) faces(ruleLi, (data.night || {}).faces || night(data.ride || 1).faces); for (const r of posted) el('p', '', ruleLi, r); seHead.hidden = name !== 'ride'; seDone.textContent = name === 'ride' ? SAY.resume : SAY.done; } if (s === 'nights') nights();
    show(); sync(); if (focus && s !== 'share') page[s].querySelector('button').focus({ preventScroll: true });
  }
  function close() { sheet = null; shownAt = now(); show(); sync(); hold.focus({ preventScroll: true }); }       // so that Space is the lift's button again, and not this one
  let stopped = false, hush = 0;                                  // the lift waits while a menu is up, the phone lies on its side, or the night is being named
  function sync() { const want = tilted || (name === 'ride' && (!!sheet || hush > 0)); if (want === stopped) return; stopped = want; if (H.onPause) H.onPause(want); }

  // ---- screens ----
  function cut(ms) { veil.style.transition = 'none'; veil.style.opacity = 1; void veil.offsetWidth; veil.style.transition = `opacity ${ms}ms cubic-bezier(.3,0,.5,1)`; veil.style.opacity = 0; }
  function part(p, back) { sign.style.setProperty('--part', p); sign.classList.toggle('back', !!back); }
  function setCue(text, second, cls) { const k = (text || '') + '|' + (second || ''); if (cue.dataset.k === k) return; cue.dataset.k = k; cue.classList.toggle('faint', cls === 'faint'); if (!text) { cue.classList.remove('on'); return; } cue.textContent = ''; el('span', '', cue, text); if (second) el('span', 'two', cue, second); cue.classList.remove('on'); void cue.offsetWidth; cue.classList.add('on'); }
  const around = (t) => { const i = t.indexOf(' '); return i < 0 ? [t] : [t.slice(0, i), t.slice(i + 1)]; };        // on the title the button sits inside the sentence: Hold ( ) to begin
  let mainWords = '';
  function mainCue() { if (name === 'title') setCue(...around(mainWords)); else if (name === 'loss' || name === 'ending') setCue(mainWords); }
  function setMain(words) { mainWords = words; hold.setAttribute('aria-label', words); mainCue(); }
  function show() {
    const s = sheet || name; root.dataset.screen = s;
    for (const k in page) { const on = k === s; page[k].classList.toggle('on', on); page[k].inert = !on; }
    const sides = (!sheet && { loss: [SAY.fresh, data.evidence ? SAY.missed : ''], evidence: [SAY.back, mainWords], ending: [backWords, SAY.share] }[name]) || ['', ''];
    [left, right].forEach((b, i) => { if (sides[i]) b.textContent = sides[i]; b.hidden = !sides[i]; });
    gear.hidden = !!sheet || !/title|loss|ending/.test(name); hold.hidden = !!sheet || /loading|fatal/.test(name); rest.hidden = !!sheet || name !== 'ride' || !!(vmNow && vmNow.loss);
    cue.hidden = capBox.hidden = !!sheet;
  }
  let lastLoss = {}, backWords = '', slow = 0;
  const night = (n) => { const c = words.nightCopy && words.nightCopy(n); return { n, faces: c && c.faces, name: str(c, 'name') || NIGHTS[Math.min(n, NIGHTS.length) - 1], line: str(c, 'line') }; };
  const home = () => (data.end && data.end.saved) || [], gone = () => ORDER.filter((w) => !home().includes(w));
  function screen(n, d = {}) {
    const prev = name; name = n; data = d || {}; shownAt = now(); sheet = null; leaving = 0; hush = 0; lesson.stop(); asking = false; root.classList.remove('asking'); ring.classList.remove('answer'); wipeCaptions(); clearTimeout(slow); root.classList.remove('leaving'); unname();
    if (n !== 'ride') { owner = null; fingers.clear(); ready = false; hold.classList.remove('down'); }       // whoever is still holding on is not answering this screen
    if (n === 'loading') { veil.style.opacity = 1; slow = setTimeout(() => { loadLine.textContent = live.textContent = SAY.slow; load.classList.add('slow'); }, STALLED); }
    if (n === 'title') {
      followPhone(); tries = 0; part(0, false); ring.style.setProperty('--p', 0);
      const c = data.copy || {}, newest = (data.save && data.save.unlocked) || 1, lines = Array.isArray(c.tagline) ? c.tagline : []; tag.textContent = ''; tag.classList.toggle('later', newest > 1);
      if (newest > 1) { const x = night(newest), a = el('span', '', tag, SAY.night(newest)); el('b', '', a, x.name); el('span', '', tag, x.line || SAY.tagline[0]); } else for (const t of lines.length === 2 ? lines : SAY.tagline) el('span', '', tag, t);
      phones.textContent = niNote.textContent = str(c, 'hint', 'headphones') || SAY.phones; phones.hidden = newest > 1; nightsBtn.hidden = newest < 2; cut(1400);
      setMain(str(c, 'start', 'begin') || SAY.begin); hold.setAttribute('aria-label', `${mainWords}, then let go`);
    }
    if (n === 'ride') { setCue(''); hold.setAttribute('aria-label', 'Hold to keep the lift doors open, release to shut them'); live.textContent = ''; veil.style.transition = 'opacity .8s ease'; veil.style.opacity = 0; if (!data.retry) call(); }
    if (n === 'loss' || n === 'evidence') {
      const c = data.copy || {}; if (n === 'loss') lastLoss = data;
      setCue(''); setMain(str(c, 'retry') || SAY.retry(STOREYS[data.stop ?? lastLoss.stop]));
      if (n === 'loss') { phrases(loLine, str(c, 'line', 'text', 'title', 'body') || SAY.loss); live.textContent = loLine.textContent; }
      else { phrases(evLine, str(c, 'evidence', 'missed', 'replay') || SAY.evidence); live.textContent = evLine.textContent; names(); }
    }
    if (n === 'ending') ending();
    if (n === 'fatal') { veil.style.transition = 'none'; veil.style.opacity = 1; faLine.textContent = live.textContent = data.message || SAY.broken; setCue(''); }
    show(); sync();
    if (prev !== n && document.activeElement && document.activeElement !== document.body && document.activeElement.offsetParent === null) document.activeElement.blur();
  }
  const STOREYS = [19, 16, 13, 10, 7, 4, 1];

  // ---- the night, named over the shut doors ----
  function faces(to, list) { if (!list) return; const row = el('ul', 'faces', to); for (const f of list) { const li = el('li', '', row); el('span', '', li, f.name); if (H.assets) Promise.resolve(H.assets('faces/' + f.who + '.webp')).then((im) => { im.alt = ''; li.prepend(im); }).catch(() => {}); } }
  let cardT = -1, cardFor = 0;
  function call() {
    const n = data.ride || 1, x = { ...night(n), ...(data.night || {}) }; card.textContent = ''; el('small', '', card, SAY.night(n)); el('b', '', card, x.name); if (x.faces) faces(card, x.faces);
    if (x.rules && x.rules.length) for (const r of x.rules) phrases(el('p', 'rule', card), r); else if (x.line) phrases(el('p', '', card), x.line); cardFor = x.rules && x.rules.length ? 5.5 : CARD;
    cardT = 0; hush = HUSH; root.dataset.card = ''; void card.offsetWidth; card.classList.add('on'); live.textContent = `${SAY.night(n)}. ${x.name}. ${(x.rules && x.rules.length ? x.rules.join(' ') : x.line) || ''}`;
  }
  function unname() { cardT = -1; card.classList.remove('on'); delete root.dataset.card; }

  // ---- who came home, night by night ----
  function nights() {
    niList.textContent = ''; const save = data.save || {}, all = save.nights || {}, top = save.unlocked || 1;
    for (let n = top; n > Math.max(0, top - 60); n--) {
      const x = night(n), best = all[n], came = (best && best.home) || [], b = press('', el('li', '', niList)), t = el('span', '', b); el('em', '', t, String(n)); t.append(x.name);
      const p = el('small', '', b); if (!best || !best.plays) p.textContent = x.line || SAY.newest; else for (const w of ORDER) el('i', came.includes(w) ? '' : 'gap', p, CALLED[castFor(n)[w]]);
      b.setAttribute('aria-label', `${SAY.night(n)}, ${x.name}. ` + (best && best.plays ? (came.length ? `Home: ${came.map((w) => CALLED[castFor(n)[w]]).join(', ')}.` : 'Nobody home yet.') : ''));
      b.addEventListener('click', () => { sheet = null; if (H.onNight) go(() => H.onNight(n), true); });
    }
    niList.scrollTop = 0;
  }

  function names() {                                             // the same name twice is all that needs saying
    evNames.textContent = ''; evNames._ = null; const at = data.at, ids = (data.focus || []).filter((id) => id && NAMES[String(id).replace('~', '')]); if (!at) return;
    evNames._ = ids.map((id) => { const n = el('span', '', evNames); el('u', '', n, (id === ids[0] && data.called) || NAMES[String(id).replace('~', '')]); return { id, n }; });
  }
  function ending() {
    const c = data.copy || {}, saved = home(), left = gone();
    enIn.textContent = ''; el('h2', '', enIn, str(c, 'title', 'heading') || SAY.home);
    const ul = el('ul', 'board', enIn);                           // names by the letterboxes. An empty space is an empty space.
    ORDER.forEach((id, i) => {
      const in_ = saved.includes(id), who = (c.people && c.people[id]) || {}, li = el('li', in_ ? '' : 'gap', ul); li.style.setProperty('--i', i);
      const b = el('b', '', li, in_ ? who.name || NAMES[id] : ''); if (!in_) { b.setAttribute('role', 'img'); b.setAttribute('aria-label', (who.name || NAMES[id]) + ' did not come home.'); }
      if (who.line) phrases(el('small', '', li), who.line);
    });
    ul.classList.toggle('told', !!c.people);
    const p = el('p', 'line', enIn); enIn.insertBefore(p, ul);                    // the news first, by itself. Then the names
    phrases(el('span', '', p), str(c, 'line', 'closing', 'text') || (left.length ? 'Someone is still upstairs.' : 'Everybody is home.')); if (str(c, 'next')) phrases(el('span', 'then', p), str(c, 'next'));
    if (str(c, 'odd')) phrases(el('span', 'odd', p), str(c, 'odd'));
    setCue(''); const on = saved.length > 0 && !!data.nextNight, n = data.nextNight && data.nextNight.name ? { n: (data.night || 1) + 1, ...data.nextNight } : night((data.night || 1) + 1);
    setMain(on ? SAY.next(n) : str(c, 'again') || SAY.up); backWords = !on ? '' : left.length ? SAY.fix(left) : SAY.same;
    dark();
    live.textContent = (saved.length ? saved.map((id) => NAMES[id]).join(', ') + ' home. ' : '') + [...p.children].map((x) => x.textContent).join(' ');
  }

  const dark = () => { const last = enIn.lastElementChild; if (last) root.style.setProperty('--tb', Math.round(last.offsetTop + last.offsetHeight + enIn.offsetTop) + 'px'); };      // how far down the ending's words reach

  // ---- teaching: one line, about what the thumb is doing now ----
  const PRESSING = /^(red|tall|pontianak)$/;                      // these are about the thing in front of you: they show at once, and go when it goes
  const lesson = {
    key: null, text: '', down: false, t: 0, warn: false, let: false, age: 0,
    stop() { this.key = null; this.warn = this.let = this.down = false; ring.classList.remove('teach'); },
    set(key, text) {
      if (key === null) { if (this.key === 'hold' && vmNow && vmNow.door.held) { this.key = null; this.let = true; this.age = 0; ring.classList.remove('teach'); return setCue(copyOf('letgo')); } if (!this.let) { this.stop(); setCue(''); } return; }
      this.key = key; this.text = (typeof text === 'string' && text) || SAY[key] || ''; this.warn = this.let = false; this.age = 0; this.draw();
    },
    draw() {
      ring.classList.toggle('teach', this.key === 'hold' && !this.down);
      if (this.key !== 'hold') return setCue(...split(this.text));
      if (this.down && this.t > 0.15) return setCue(copyOf('holding'));
      if (this.warn && !this.down) return setCue(copyOf('tapped'));
      if (!this.down) setCue(...split(this.text));
    },
    up(short) { this.down = false; if (this.let) { this.let = false; this.stop(); return setCue(''); } if (this.key === 'hold') { this.warn = short; this.draw(); } },
    tick(dt) { this.age += dt; if (this.key === 'hold' && vmNow && vmNow.phase === 'travel') { this.stop(); setCue(''); } if (this.down) { this.t += dt; if (this.key === 'hold') this.draw(); } if (PRESSING.test(this.key) && (this.age > (this.key === 'red' ? 20 : 6.5) || (vmNow && (vmNow.phase !== 'stop' || (this.key === 'red' && !vmNow.button.red))))) { this.stop(); setCue(''); } if (this.key === 'goal' && this.age > 5) { this.stop(); setCue(''); } if (this.let && vmNow && !vmNow.door.held) { this.stop(); setCue(''); } },
  };
  const split = (t) => { const m = /^(.+?[.!?])\s+(.+)$/.exec(t); return m ? (slim ? [m[1]] : [m[1], m[2]]) : [t]; };       // where one line fits, the second half is taught when it is needed

  // ---- subtitles. They live in the strip of floor between the wheels and the panel. Where that holds one line, one line is all there ever is ----
  let caps = [], queue = [];
  function wipeCaptions() { for (const c of caps) c.n.remove(); caps = []; queue = []; under(); }
  function caption(c) {
    if (!c || !c.text || (!H.getSettings().captions && !c.must)) return;
    const out = c.place === 'out', who = out ? SAY.outside : c.name || NAMES[String(c.id || '').replace('~', '')] || '';       // nobody can tell you who is out there
    queue.push({ id: c.id, who, text: c.text, out, at: typeof c.at === 'function' ? c.at : () => c.at, left: Math.max(1.2, c.dur || 1.2 + c.text.length * 0.055), age: 0, wait: 0 });
    live.textContent = `${who}: ${c.text}`; captions(0);
  }
  function under() { cue.classList.toggle('under', name === 'ride' && (cardT >= 0 || (slim && !beside && caps.length > 0 && !PRESSING.test(lesson.key)))); }
  const span = () => (beside ? { x0: W / 2 + L.button.r * 4.17 + 16, x1: W - 16 } : { x0: Math.max(14, W / 2 - 330), x1: Math.min(W - 14, W / 2 + 330) });
  function measure(c) {
    const { x0, x1 } = span(), s = c.n.style, one = slim && !beside; s.fontSize = ''; s.whiteSpace = one ? 'nowrap' : ''; s.maxWidth = one ? 'none' : Math.min(x1 - x0, 460) + 'px';
    if (one) for (let f = parseFloat(getComputedStyle(c.n).fontSize); c.n.offsetWidth > x1 - x0 && f > 14.5; ) s.fontSize = (f -= 0.5) + 'px';
    if (one && c.n.offsetWidth > x1 - x0) { s.whiteSpace = ''; s.maxWidth = x1 - x0 + 'px'; }                      // a long line takes two rather than run off the glass
    c.w = c.n.offsetWidth; c.h = c.n.offsetHeight;
  }
  const taught = () => (cue.classList.contains('on') && !cue.classList.contains('under') && !beside ? cue.offsetHeight + 2 : 0);
  function captions(dt) {
    let changed = false;
    for (const c of caps.slice()) { c.age += dt; if ((c.left -= dt) <= 0) { caps.splice(caps.indexOf(c), 1); c.n.classList.remove('on'); setTimeout(() => c.n.remove(), 160); c.off = true; changed = true; } }
    for (const c of queue) c.wait += dt; queue = queue.filter((c) => c.wait < 2.6);
    while (queue.length && cardT < 0) {
      const c = queue[0], same = caps.find((o) => o.id === c.id), last = caps[caps.length - 1];
      if (slim && !beside && (asking || PRESSING.test(lesson.key))) break;                                   // one line fits, and this one can save you
      if (slim && ((lesson.let && c.wait < 1.6) || (last && last.age < 1.1 && !same))) break;                // what the thumb must do now comes first; and whoever is speaking gets a second to be read
      queue.shift(); const n = c.n = el('div', 'cap ' + (c.out ? 'out' : 'in'), capBox); if (c.who) el('b', '', n, c.who); el('span', '', n, c.text); measure(c);
      const drop1 = (o) => { o.n.remove(); caps.splice(caps.indexOf(o), 1); }; if (same) drop1(same);
      let room = slim && !beside ? c.h : S.h + (beside ? 60 : 6) - taught(); while (caps.length && (caps.length > 1 || caps.reduce((a, o) => a + o.h + 2, c.h) > room)) drop1(caps[0]);      // the old line goes at once: two never fade through each other
      for (const o of capBox.querySelectorAll('.cap:not(.on)')) if (o !== n) o.remove();
      caps.push(c); changed = true; void n.offsetWidth; n.classList.add('on');
    }
    if (changed) under(); if (!caps.length) return;
    const { x0, x1 } = span(); let y = beside ? VH - 26 : slim ? S.y + (S.h + caps[0].h) / 2 : S.y + S.h - 8 - taught();
    for (const c of caps.slice().reverse()) {
      if (c.x === undefined || changed) { let h = null; try { h = c.at(); } catch { /* not in the scene yet */ } const px = h && Number.isFinite(h.x) && h.visible !== false ? h.x : W / 2, side = beside ? -1 : c.out ? 0 : px < W / 2 - 12 ? -1 : px > W / 2 + 12 ? 1 : 0;
        c.n.classList.toggle('r', side > 0); c.n.classList.toggle('l', side < 0); if (c.x === undefined || beside) c.x = side < 0 ? x0 : side > 0 ? x1 - c.w : px - c.w / 2; c.x = clamp(c.x, x0, Math.max(x0, x1 - c.w)); }
      y -= c.h; if (c.y !== y || changed) { c.y = y; c.n.style.transform = `translate(${Math.round(c.x)}px,${Math.round(y)}px)`; } y -= 2;
    }
  }

  // ---- every frame ----
  let wait = 0, asking = false, askText = '', askHow = '', askStale = false;
  function tick(dt, vm) {
    vmNow = vm || vmNow;
    if (leaving && (leaving -= dt) <= 0) { leaving = 0; const f = next; next = null; f(); }
    if (hush > 0 && !sheet && !tilted && (hush -= dt) <= 0) { hush = 0; sync(); }
    if (owner !== null) heldFor += dt;
    if (cardT >= 0 && !sheet && (cardT += dt) > cardFor) { unname(); under(); }
    if (owner !== null && /title|loss|ending/.test(name)) {        // the same thing here as in the lift: hold, and it is letting go that shuts the doors
      const p = clamp(held() / HOLD_TO_BEGIN, 0, 1), t = name === 'title'; ring.style.setProperty('--p', p); if (t) part(ease(p) * 0.16, false);
      if (p >= 1 && !ready) { ready = true; buzz(10); t ? setCue(...around(SAY.ready)) : setCue(SAY.ready); } else if (t && !ready && held() > 0.12) setCue(...around(SAY.again));
    } else if (name === 'ride') {
      if (asking && vmNow && vmNow.call) { ring.style.setProperty('--p', vmNow.call.k || 0); if (askHow && !!vmNow.call.stale !== askStale) { askStale = !askStale; setCue(askText, askStale ? SAY.lift : askHow); } } lesson.tick(dt); if (!rest.hidden && vmNow && vmNow.loss) rest.hidden = true;
      wait = vmNow && vmNow.end && vmNow.canSkip ? wait + dt : 0; if (wait > 1.2) setCue(SAY.goon, '', 'faint');
    }
    captions(dt);
    if (name === 'evidence' && evNames._) {
      let last = null; const m = 8;
      for (const o of evNames._) { const h = data.at(o.id), on = !!h && h.visible !== false; o.n.classList.toggle('on', on); if (!on) continue; o.w ||= o.n.offsetWidth; o.h ||= o.n.offsetHeight;
        const x = clamp(h.x - o.w / 2, m, W - m - o.w); let y = Math.max(m, h.y - (L.world ? Math.min(W, VH * 0.6) * 0.055 : 20) - o.h); if (last && Math.abs(last.x - x) < (last.w + o.w) / 2 + 6 && Math.abs(last.y - y) < o.h + 4) y = last.y - o.h - 4 > m ? last.y - o.h - 4 : last.y + o.h + 4;
        o.n.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; last = { x, y, w: o.w }; }
    }
  }
  motion(); place();
  return {
    layout(l) { if (l) L = l; place(); }, screen, tick, caption,
    // a question from the intercom, or an order in the dark. keep: no yes to fill the ring with
    trick(x, n) { if (name !== 'ride' || !x) { if (!x && card.classList.contains('on')) unname(); return; } cardT = -1; card.textContent = ''; el('small', '', card, SAY.night(n)); el('b', '', card, x.title); if (x.line) phrases(el('p', '', card), x.line); root.dataset.card = ''; card.classList.add('on'); live.textContent = `${x.title} ${x.line}`; },
    silence: () => wipeCaptions(),
    ask(text, how, keep) { if (name !== 'ride') return; asking = !!text; askText = text || ''; askHow = keep ? '' : how || ''; askStale = false; root.classList.toggle('asking', asking); ring.classList.toggle('answer', asking && !keep); ring.style.setProperty('--p', 0); if (text) { if (slim && !beside) wipeCaptions(); lesson.stop(); live.textContent = `${text} ${how || ''}`; } setCue(text || '', how || ''); },
    thumb(on) { if (on) { if (sheet) return; down('pad'); } else up('pad'); }, dropThumb: () => { if (fingers.has('pad')) lost('pad'); }, pad(on) { tvV.textContent = on ? SAY.on : ''; mainCue(); },
    teach(key, text) { if (name !== 'ride') return; if (slim && !beside && PRESSING.test(key)) wipeCaptions(); lesson.set(key ?? null, text); },
    rest() { if (name === 'ride' && !rest.hidden && !sheet) open('settings', false); }, resting: () => stopped,      // a call came in: the lift waits until you say so
    fatal(message) { screen('fatal', { message }); },
    button: () => (/title|loss|evidence|ending/.test(name) ? { lit: !sheet, down: owner !== null } : null),   // the lift's own button is live on these screens too
  };
}
