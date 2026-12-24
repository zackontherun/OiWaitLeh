// Who comes to the lift, by which way, and why. Pure data and seeded choice: no timing loop, no drawing.
//
// The one law behind every stop: somebody who is already in the cabin cannot also be outside it.
// So the player can always decide from things in plain sight: who is aboard, who was left behind, who is coming,
// and, from the second night, what else is standing on the landing and what makes it move.
//
// A night is six "tokens", written for perfect play. `compose` turns each one into real people at the moment the lift
// arrives, from the truth of where everybody is, and bends the plan when a neighbour was left behind.
import { PLAN, RESIDENTS, SLOTS } from '../shared/plan.js';
import { castFor, rulesFor, guestFor } from './cast.js';

export const WHO = {
  //         walking m/s   stands to wave   seconds per storey on the stairs   already half running
  goh:   { speed: 1.05, pause: 0.9, pace: 24, hurry: 0 },
  rajan: { speed: 1.25, pause: 0.35, pace: 22, hurry: 0 },
  sim:   { speed: 0.95, pause: 0.7, pace: 24, hurry: 0 },
  nurul: { speed: 1.90, pause: 0, pace: 20, hurry: 0.6 },
};
// Who stands with their back to whom (SLOTS): the front pair cannot see the pair behind them. You can.
const IN_FRONT_OF = { sim: 'rajan', nurul: 'goh' };
const TROLLEYS = ['goh', 'sim'];
const onRight = (w) => SLOTS[w].x > 0;

/* What each kind of stop does for a player who reads it right: how many neighbours come aboard, and which question it asks.
   new     a neighbour you have not met              back   somebody you left, off the stairs
   copy    somebody already aboard, from the corridor stairs  the same, off the stairs, with a returnee's line
   tail    a real neighbour, then a copy             front  a copy first, a real neighbour behind: shut both out
   pair    two real neighbours                       twins  two copies
   echo    a neighbour gets in, and is still coming  empty  nobody
   balk    a real neighbour stops at the sill and stares at somebody inside. Then you see what they saw on the way
   pont    the Pontianak, alone                      race   a real neighbour, and her behind
   pcopy   a copy, and her behind                    slow   Uncle Sim, and her: he is not going to make it
   tall    a real neighbour under the tall one       tcopy  a copy under the tall one
   guest   somebody who is not on tonight's list      thirteen  anybody at all, at the 13th storey
   unit    a neighbour who knows your unit number
   suffix  ^ the button is red    * landing light out    % cabin light fails    ! somebody inside asks you to wait (rightly or wrongly) */
export const KINDS = {
  new: [1, 'who'], back: [1, 'who'], copy: [0, 'who'], stairs: [0, 'who'], empty: [0, null],
  tail: [1, 'other'], front: [0, 'other'], pair: [2, 'other'], twins: [0, 'other'], echo: [1, 'other'], balk: [1, 'other'],
  pont: [0, 'dare'], race: [1, 'dare'], pcopy: [0, 'dare'], slow: [0, 'dare'], tall: [1, 'dare'], tcopy: [0, 'dare'],
  guest: [0, 'rule'], thirteen: [0, 'rule'], unit: [0, 'rule'],
};
export const BOARDS = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v[0]]));
export const THREAT = new Set(['copy', 'stairs', 'tail', 'front', 'twins', 'echo', 'balk', 'pcopy', 'tcopy']);      // a copy is there
export const RULE = new Set(['guest', 'thirteen', 'unit']);                                                            // somebody the notice told you about
export const PALE = new Set(['pont', 'race', 'pcopy', 'slow']), TALL = new Set(['tall', 'tcopy']);
const refuses = (k) => THREAT.has(k) || PALE.has(k) || RULE.has(k);                                                                 // something will be shut out
export const questions = (x) => [KINDS[x.kind][1], x.signal && 'voice', x.cabin && 'memory', x.red && 'thumb'].filter(Boolean);

export const NIGHTS = {
  2: ['new guest pont tail race new!', 'new pont tail guest race! new', 'new copy pont pair guest race', 'new pont new guest race tail', 'new pont new tail! guest race'],
  3: ['new tall thirteen new! tcopy tail', 'new new thirteen tall copy! tail', 'new tail thirteen tall stairs new!', 'new tall thirteen tail! tcopy race'],
  4: ['new new^ copy% tall tail* stairs^!', 'new copy^ new% race stairs*^ tail', 'new new* copy^ race! front% back', 'new tail* pont% new^ stairs^% tall'],
};
const HEADLINE = ['slow', 'balk', 'echo', 'twins', 'front'];                                                         // night 5, 6, 7 ... always bring one of these

// ---- seeded chance, kept as one integer inside the ride state so a checkpoint carries it ------------------------------
export function roll(s) { let t = (s.rng = (s.rng + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const pick = (s, a) => a[Math.floor(roll(s) * a.length)];
const shuffle = (s, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(roll(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const read = (token) => ({ kind: token.replace(/[*!%^]/g, ''), dark: token.includes('*'), cabin: token.includes('%'), signal: token.includes('!'), red: token.includes('^') });

// The first night, played again: the same few tricks in another order. In the last ones Mdm Goh is standing in the lift before you have pressed anything.
export const AGAIN = ['new new stairs new copy tail', 'new tail stairs new copy new', 'new copy new tail stairs new', 'new new copy tail stairs new'], WAITING = ['copy new new stairs new tail', 'copy new stairs new copy tail', 'stairs new new copy tail new'];
export function newState(ride, seed, lastNight = null, replay = false) {
  const s = {
    v: 2, ride, seed, rng: (Math.imul(seed | 0, 2654435761) ^ Math.imul(ride, 40503)) | 0, stop: 0, world: 0, aboard: [], truth: {}, order: RESIDENTS.slice(), tokens: [],
    last: '', copied: {}, said: {}, learned: false, omen: false, tries: 0, lost: '', lastNight: {},
    scare: { last: '', n: 0, quiet: 0, slams: 0, met: 0, big: false },      // n: chances so far. met: how many you have seen
  };
  for (const w of RESIDENTS) { s.truth[w] = { at: 'elsewhere', storey: null, since: 0, missed: 0 }; if (lastNight && lastNight[w] && castFor(ride)[w] === castFor(Math.max(1, ride - 1))[w]) s.lastNight[w] = lastNight[w]; }
  if (ride === 1 && replay) {
    s.replay = true; s.order = shuffle(s, RESIDENTS); const waiting = roll(s) < 0.5; s.tokens = pick(s, waiting ? WAITING : AGAIN).split(' ');
    if (waiting) { s.aboard.push('goh'); s.truth.goh.at = 'aboard'; }
  }
  if (ride > 1) {
    do s.order = shuffle(s, RESIDENTS); while (ride === 2 && s.order[0] === 'goh');      // the second night must not open like the first
    s.tokens = NIGHTS[ride] ? pick(s, NIGHTS[ride]).split(' ') : write(s);
  }
  return s;
}

// Does a plan keep the promises? All four home, the last of them never before the fifth stop, one slip always repairable,
// nobody owed at the end, three different questions, never a dull run. Returns the reason it fails, or ''.
export function flaw(tokens, ride = 99) {
  const kinds = tokens.map((t) => read(t).kind), n = {}; let home = 0, owed = 0, shut = 0;
  for (let i = 0; i < 6; i++) {
    const k = kinds[i]; n[k] = (n[k] || 0) + 1;
    if (THREAT.has(k) && k !== 'echo' && home < 1) return 'nobody to copy'; if (k === 'twins' && home < 2) return 'two to copy';
    if (k === 'front' || k === 'slow') { owed++; if (i === 5) return 'left for good'; if (home + owed > 4) return 'too many'; }
    if (k === 'back' && --owed < 0) return 'nobody is due';
    if (k === kinds[i - 1] && k !== 'new') return 'the same again'; if (k === 'new' && kinds[i - 1] === k && kinds[i - 2] === k) return 'three new';
    home += BOARDS[k]; shut = BOARDS[k] ? 0 : shut + 1; if (shut > 2) return 'shut, shut, shut';
    if (i === 3 && home > 3) return 'full too early';
  }
  if (home !== 4 || owed) return 'not all home';
  if (BOARDS[kinds[4]] + BOARDS[kinds[5]] > 2 || BOARDS[kinds[5]] > 1) return 'no second chance';
  if (kinds.some((k, i) => (k === 'thirteen') !== (i === 2 && ride > 1 && rulesFor(ride).includes('thirteen')))) return 'the thirteenth';
  if (ride > 5 && !kinds.some((k) => RULE.has(k)) && !tokens.some((t) => read(t).red)) return 'no rule to follow';
  const pale = kinds.filter((k) => PALE.has(k)).length, tall = kinds.filter((k) => TALL.has(k)).length;
  if (ride > 1 && new Set(tokens.flatMap((t) => questions(read(t)))).size < 3) return 'one question';
  if (ride > 4 && (pale + tall < 1 || pale > 2 || tall > 2 || !kinds.some((k) => THREAT.has(k)) || kinds.filter(refuses).length < 2)) return 'not everybody came';
  if (kinds.some((k, i) => i && ((PALE.has(k) && PALE.has(kinds[i - 1])) || (TALL.has(k) && TALL.has(kinds[i - 1]))))) return 'the same ghost twice running';
  return '';
}
// Nights 5 and up: write six tokens that keep them.
function write(s) {
  const rules = rulesFor(s.ride), own = rules.map((r) => ({ list: 'guest', unit: 'unit' }[r])).filter(Boolean), must = HEADLINE[(s.ride - 5) % HEADLINE.length], once = /empty|echo|pair|twins|slow|balk|pont|pcopy|tcopy|front|guest|unit/;
  const deck = ['new', 'new', 'copy', 'stairs', 'stairs', 'tail', 'tail', 'front', 'back', 'back', 'pair', 'twins', 'echo', 'empty', 'pont', 'race', 'race', 'pcopy', 'slow', 'tall', 'tall', 'tcopy', ...(s.ride > 5 ? ['balk'] : []), ...own, ...own];
  for (let tries = 0; tries < 20000; tries++) {
    const kinds = [pick(s, ['new', 'new', 'new', 'race', 'tall', 'pair'])]; for (let i = 1; i < 6; i++) kinds.push(i === 2 && rules.includes('thirteen') ? 'thirteen' : pick(s, deck));
    if ((tries < 6000 && !kinds.includes(must)) || own.some((k) => !kinds.includes(k)) || kinds.some((k, i) => (once.test(k) && kinds.indexOf(k) !== i) || (k === 'empty' && i > 3)) || (rules.includes('thirteen') ? 0 : flaw(kinds, 0))) continue;
    // One landing in the dark, one cabin in the dark, one voice inside, on stops where they mean something. More of each late on.
    const at = (re, from) => shuffle(s, kinds.map((k, i) => i).filter((i) => i >= from && re.test(kinds[i]))), some = (a, n) => a.slice(0, n), more = s.ride > 8 ? 1 : 0;
    const dark = some(at(/^(new|copy|stairs|back|tail|echo)$/, 1), 1 + more), cabin = some(at(/^(copy|stairs|tail|front|twins|race|back|pcopy|tall)$/, 2), 1 + more), sig = some(at(/^(new|copy|stairs|back|race|slow)$/, 1).filter((i) => !dark.includes(i)), 1 + more), red = rules.includes('red') ? some(at(/^(new|copy|stairs|back)$/, 1), 2) : [];
    if (rules.includes('red') && !red.length) continue;
    const tokens = kinds.map((k, i) => k + (dark.includes(i) ? '*' : '') + (cabin.includes(i) ? '%' : '') + (sig.includes(i) ? '!' : '') + (red.includes(i) ? '^' : ''));
    if (!flaw(tokens, s.ride)) return tokens;
  }
  return NIGHTS[4][3].split(' ');
}

// ---- people ----------------------------------------------------------------------------------------------------------
const away = (s) => RESIDENTS.filter((w) => !s.aboard.includes(w));
export const reachedBy = (s, w, storey) => s.truth[w].since + (s.truth[w].storey - storey) * WHO[w].pace;              // world seconds
const canReturn = (s, w) => s.truth[w].missed > 0 && !s.aboard.includes(w) && reachedBy(s, w, PLAN.storeys[s.stop]) <= s.world;

function real(s, who, o = {}) {
  const n = s.truth[who].missed;
  return { id: who, who, copy: false, path: n ? 'stairs' : 'corridor', key: n > 1 ? 'call.return2' : n ? 'call.return' : 'call.first', puffed: n > 0, gap: 0, near: false, lane: 0, ...o };
}
// A copy is built from the same parts as the person. Off the stairs it is out of breath and says what a returnee would say.
function copy(who, path = 'corridor', o = {}) { return { id: who + '~', who, copy: true, path, key: path === 'stairs' ? 'call.return' : 'call.copy', puffed: path === 'stairs', gap: 0, near: false, lane: 0, ...o }; }

const stranger = (who, rule, o = {}) => copy(who, 'corridor', { key: 'call.first', rule, ...o });

function voice(s, about, wrong) {
  const can = s.aboard.filter((w) => w !== about);
  if (!can.length) return null;
  return { by: can.includes(IN_FRONT_OF[about]) ? IN_FRONT_OF[about] : can.find((w) => w === 'goh' || w === 'rajan') || can[0], about, right: !wrong };
}
// Two on the landing by the same way: whoever is in front keeps to the middle of the doorway and the one behind to their own side,
// so that both are seen whole, and a copy is seen beside its original. (Rendered both ways round: the other way the first hides the second.)
function sides(a, b) { if (a.path === b.path) a.lane = a.path === 'corridor' ? -1 : 1; return [a, b]; }

// ---- the first night, written by hand -----------------------------------------------------------------------------------
function first(s, T) {
  const has = (w) => s.aboard.includes(w), left = away(s).filter((w) => s.truth[w].missed).sort((a, b) => s.truth[b].missed - s.truth[a].missed), again = s.tries;
  const seeAll = T.door.graceRead, spent = s.scare.slams > 0;                                  // the first refusal shows you one too many in the lift and does nothing. The last one begins the same way
  switch (s.stop) {
    case 0: return { kind: 'new', cast: [real(s, 'goh')], grace: T.door.graceFirst };
    case 1: return { kind: 'new', cast: [real(s, 'rajan')] };
    // The red wheel stop. The first retry is the same stop; after two losses she is standing there when the doors part, wheel beside wheel.
    case 2: return has('goh') ? { kind: 'copy', cast: [copy('goh', 'corridor', again > 1 ? { near: true } : {})], grace: seeAll, scare: s.scare.met ? null : 'extra' } : { kind: 'back', cast: [real(s, 'goh')] };
    case 3: { const w = again && left.length && again % 2 ? left[0] : 'sim'; return { kind: s.truth[w].missed ? 'back' : 'new', cast: [real(s, w)], ghost: { kind: 'glimpse' } }; }
    case 4: {
      const who = (again % 2 ? ['sim', 'rajan'] : ['rajan', 'sim']).find(has);                // never Mdm Goh: she stands where she would hide her own copy
      return who ? { kind: 'tail', cast: sides(real(s, 'nurul'), copy(who, again > 1 ? 'stairs' : 'corridor', { gap: T.gap.tail[0] })), scare: s.scare.met ? 'fingers' : 'extra' } : { kind: 'new', cast: [real(s, 'nurul')] };
    }
    default: {
      if (!left.length) { const w = ['sim', 'rajan', 'nurul'][again % 3]; return { kind: again % 2 ? 'stairs' : 'copy', cast: [copy(w, again % 2 ? 'stairs' : 'corridor')], signal: voice(s, w, true), grace: seeAll, scare: spent ? null : 'glass' }; }
      if (left.length === 1) return { kind: 'back', cast: [real(s, left[0])], signal: voice(s, left[0]) };
      return { kind: 'pair', cast: sides(real(s, left[0]), real(s, left[1], { gap: 1.8 })), signal: voice(s, left[0]) };
    }
  }
}

// ---- every night after it -----------------------------------------------------------------------------------------------
const INSTEAD = {
  new: ['copy'], back: ['copy'], copy: ['new'], stairs: ['new'], tail: ['new', 'copy'], front: ['tail', 'new', 'copy'], pair: ['new', 'copy'], twins: ['copy', 'new'], echo: ['copy', 'new'], balk: ['tail', 'new', 'copy'], empty: [],
  guest: ['copy', 'new'], thirteen: [], unit: ['copy', 'new'], pont: ['new', 'copy'], race: ['pont'], pcopy: ['pont'], slow: ['race', 'pont'], tall: ['tcopy', 'new'], tcopy: ['tall', 'new'],
};
function build(s, T, kind, { dark, cabin, signal, red }) {
  const later = s.tokens.slice(s.stop + 1).map((t) => read(t).kind), hold = (w) => w === 'sim' && kind !== 'slow' && later.includes('slow');                 // keep Uncle Sim for the stop that needs him
  const back = away(s).filter((w) => canReturn(s, w)).sort((a, b) => s.truth[a].since - s.truth[b].since || s.truth[b].missed - s.truth[a].missed);
  let fresh = s.order.filter((w) => !s.aboard.includes(w) && !s.truth[w].missed);
  if (dark) fresh = fresh.filter((w) => TROLLEYS.includes(w)).concat(fresh.filter((w) => !TROLLEYS.includes(w)));      // in the dark a trolley is a shape, and one wheel is red
  fresh = fresh.filter((w) => !hold(w)).concat(fresh.filter(hold));
  if (kind === 'balk') fresh = fresh.filter((w) => w !== 'sim').concat(fresh.filter((w) => w === 'sim'));
  const people = kind === 'back' ? back.concat(fresh) : fresh.concat(back);
  const hard = Math.min(1, (s.ride - 1) / 7), tail = T.gap.tail[0] + (T.gap.tail[1] - T.gap.tail[0]) * hard, between = ([a, b]) => a + (b - a) * roll(s);
  const newcomer = (w, o) => real(s, w, { ...(s.ride > 4 && !s.truth[w].missed && roll(s) < 0.25 ? { path: 'stairs' } : {}), ...o });
  const close = (o) => (s.ride > 2 && o.who !== 'nurul' && o.path === 'corridor' && roll(s) < 0.35 ? { ...o, near: true } : o);   // already standing there when the doors part
  // Whom to copy: the least used face, never the same one twice running, and one the voice inside cannot see.
  const faces = (not = []) => shuffle(s, s.aboard.filter((w) => !not.includes(w))).map((w) => [w, (s.copied[w] || 0) * 2 + (s.lastCopy === w ? 3 : 0) - (dark && TROLLEYS.includes(w) ? 4 : 0) - (signal && s.aboard.includes(IN_FRONT_OF[w]) ? 4 : 0)]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  // The neighbours on the left are copied from the corridor, where nobody inside is in the way; the ones on the right from either side.
  const route = (w, r) => (!onRight(w) ? 'corridor' : r.path === 'stairs' || roll(s) < 0.55 ? 'stairs' : 'corridor');
  const turn = s.tries % 2 && s.tries ? { path: 'stairs', lane: 0 } : {}, by = (w, o) => real(s, w, s.truth[w].missed ? { ...o, lane: 0 } : { ...o, ...turn });               // on a retry the same neighbour may come down the stairs instead
  const c0 = () => faces()[0], x = { kind, dark, cabin, red: !!red && /^(new|copy|stairs|back)$/.test(kind), cast: null, late: roll(s) * T.late };                          // late: an empty landing for a breath, then footsteps
  if (kind === 'empty') x.cast = [];
  else if (kind === 'new' || kind === 'back') x.cast = people.length ? [close(newcomer(people[0]))] : null;
  else if (kind === 'copy' || kind === 'stairs') x.cast = s.aboard.length ? [close(copy(c0(), kind === 'stairs' ? 'stairs' : 'corridor'))] : null;
  else if (kind === 'twins') { const f = faces(), a = f.find((w) => !onRight(w)), b = f.find(onRight); x.cast = a && b ? [copy(a, 'corridor'), copy(b, 'stairs', { gap: between(T.gap.pair) })] : null; }
  else if (kind === 'pair') x.cast = people.length > 1 ? sides(newcomer(people[0]), newcomer(people[1], { gap: between(T.gap.pair) })) : null;
  else if (kind === 'echo') x.cast = people.length ? [newcomer(people[0]), copy(people[0], 'corridor', { after: people[0] })] : null;
  // Somebody the notice is about. They look and behave like anybody else, and the real one, if there is one, comes later
  else if (kind === 'guest') { const g = guestFor(s.ride); x.cast = g ? [stranger(g.seat, 'list', { as: g.person })] : null; }
  else if (kind === 'thirteen' || kind === 'unit') { const f = shuffle(s, people.filter((w) => !hold(w))), w = f[0] || people[0]; x.cast = w ? [stranger(w, kind, kind === 'unit' ? { key: 'call.unit' } : { path: roll(s) < 0.4 ? 'stairs' : 'corridor' })] : null; }
  else if (kind === 'pont') x.cast = [];
  else if (kind === 'race') x.cast = people.length ? [by(people[0], { when: 'race', lane: -1 })] : null;
  else if (kind === 'slow') x.cast = s.aboard.includes('sim') || !people.includes('sim') || s.stop > 4 ? null : [by('sim', { when: 'slow', lane: -1 })];
  else if (kind === 'pcopy') x.cast = s.aboard.length ? [copy(c0(), turn.path || 'corridor', { when: 'race', lane: turn.path ? 0 : -1 })] : null;
  else if (kind === 'tall') x.cast = people.length ? [by(people[0], { when: 'tall', lane: 1 })] : null;
  else if (kind === 'tcopy') x.cast = s.aboard.length ? [copy(c0(), 'corridor', { lane: 1 })] : null;
  else if (kind === 'balk') { const w = faces(['nurul'])[0]; x.cast = w && people.length ? sides(real(s, people[0], { when: 'balk', balk: w }), copy(w, 'corridor', { gap: tail, sees: true })) : null; }
  else if (people.length && s.aboard.length && (kind === 'tail' || s.stop < 5)) {
    const r = newcomer(people[0]), w = c0(), c = copy(w, route(w, r));
    x.cast = kind === 'tail' ? sides(r, { ...c, gap: tail }) : sides(c, { ...r, gap: between(T.gap.front) });
  }
  if (!x.cast) return null;
  if (PALE.has(kind)) x.ghost = { kind: 'pontianak' }; else if (TALL.has(kind)) x.ghost = { kind: 'tall' };
  if (signal && x.cast.length && !/tail|front|echo|balk|tall|tcopy/.test(kind)) { x.signal = voice(s, x.cast[0].who, x.cast[0].copy || kind === 'slow'); if (x.signal && !x.ghost) x.grace = T.door.graceRead; }
  return x;
}
export const signature = (x) => x.kind + (x.red ? '^' : '') + (x.dark ? '*' : '') + (x.cabin ? '%' : '') + ':' + x.cast.map((c) => c.id + '/' + c.path + (c.near ? '.' : '')).join('+');

function plan(s, T) {
  let { kind, ...light } = read(s.tokens[s.stop]);
  const rest = s.tokens.slice(s.stop + 1).map((t) => read(t).kind), out = away(s).length, can = away(s).some((w) => !s.truth[w].missed || canReturn(s, w));
  const short = out - BOARDS[kind] - rest.reduce((n, k) => n + BOARDS[k], 0), spare = rest.filter((k) => !BOARDS[k]).length, opening = s.ride < 4 && !s.tokens.slice(0, s.stop).some((t) => read(t).kind === kind) && /pont|tall/.test(kind);
  if (kind === 'thirteen') { const t = build(s, T, kind, light); if (t) return t; }           // that storey is what it is, whoever was left behind
  if (!s.aboard.length && s.stop > 1 && !BOARDS[kind]) kind = 'back';                          // she comes for people who ride alone: there is always somebody to ask in
  // Somebody was left behind who the plan did not expect. Find them a stop: soon, or at the latest when it is now or never.
  else if (short > 0 && can && (short > spare || (!opening && roll(s) < 0.65))) {
    const want = BOARDS[kind] + Math.max(1, short - spare);
    kind = want > 1 && out > 1 ? 'pair' : pick(s, ['back', 'back', ...(s.aboard.length && s.ride > 2 ? ['tail'] : []), ...(opening ? [] : ['race']), ...(s.ride > 3 ? ['tall'] : [])]);
    light.signal = false;
  } else if (s.tries && s.aboard.length && s.lost.split(/[*%:^]/)[0] === kind) kind = { copy: 'stairs', stairs: 'copy', pont: 'pcopy' }[kind] || kind;      // the same storey, another way
  s.tokens[s.stop] = kind + (light.dark ? '*' : '') + (light.cabin ? '%' : '') + (light.signal ? '!' : '') + (light.red ? '^' : '');
  const need = BOARDS[kind] ? [[kind, { ...light, dark: !light.dark }], ['tail', light], ['race', light], ['pair', light], ['back', light]] : [];
  for (const [k, l] of [[kind, light], ...need, ...[...INSTEAD[kind], 'tail', 'stairs', 'copy', 'pair', 'back', 'pont'].map((k) => [k, light])]) {       // never the same situation twice running
    const x = build(s, T, k, l); if (x && signature(x) !== s.last) return x;
  }
  return { kind: 'empty', ...light, cast: [] };
}

// ---- what you see after you have said no ----------------------------------------------------------------------------------
// Most of the time, something quiet, or nothing. Every night has its own few, so that last night's trick is not tonight's. Only `glass` is loud, only some
// nights have it, and it stays outside: you were right to shut the door. What runs at you comes for a wrong answer, a very late thumb, or the end.
const SHOW = { 1: ['extra', 'fingers', 'glass'], 2: ['ajar', 'fingers', 'follow'], 3: ['roof', 'stare', 'glass'], 4: ['faces', 'ajar', 'stare'], 5: ['extra', 'roof', 'stare'] };
const LATER = [['faces', 'follow', 'fingers'], ['glass', 'roof', 'ajar'], ['extra', 'stare', 'faces'], ['glass', 'follow', 'roof']];
export const showFor = (ride) => SHOW[ride] || LATER[(ride - 6) % LATER.length];
const LOUD = { glass: 1 };
export function chooseScare(s, x) {
  const by = x.cast.some((c) => c.copy) ? 'copy' : x.ghost && x.ghost.kind !== 'glimpse' ? x.ghost.kind : null, m = s.scare;
  if (!by || (!s.aboard.length && s.stop > 1)) return null;
  const tonight = showFor(s.ride), pool = by === 'tall' ? { fingers: 1 } : Object.fromEntries(tonight.filter((k) => by === 'copy' || !/stare|fingers|follow|glass/.test(k)).map((k) => [k, 3])); if (by === 'pontianak' || x.kind === 'pcopy') pool.scratch = 3;
  const left = s.tokens.slice(s.stop + 1).filter((t) => refuses(read(t).kind)).length; m.n++;
  const never = !tonight.includes('glass'), must = !never && !m.slams && !left && by !== 'tall', r = roll(s), q = roll(s);
  if (!must && r < 0.46 && m.quiet < 2) { m.quiet++; return null; }
  for (const k in pool) if (k === m.last || (LOUD[k] && (never || m.slams || (m.n === 1 && left))) || (must && !LOUD[k])) delete pool[k];
  const sum = Object.values(pool).reduce((a, b) => a + b, 0); let at = q * sum;
  for (const k in pool) if ((at -= pool[k]) < 0) { m.quiet = 0; return k; }
  m.quiet++; return null;
}

// The only entry point the engine needs. Reads and advances the ride state.
export function compose(s, T) {
  let x = null;
  if (s.ride === 1 && !s.replay) x = first(s, T);
  else if (!s.tries) { x = plan(s, T); x.scare = chooseScare(s, x); }
  else for (let i = 0; i < 9; i++) {                                                          // back at the storey where it went wrong: the same people inside, somebody else outside
    const t = JSON.parse(JSON.stringify(s)); t.rng = (t.rng ^ Math.imul(s.tries * 16 + i + 1, 0x9E3779B1)) | 0; roll(t); t.order = shuffle(t, t.order);
    x = plan(t, T); if (signature(x) === s.lost && i < 8) continue;
    x.scare = chooseScare(t, x); Object.assign(s, t); break;
  }
  x = { dark: false, cabin: false, red: false, signal: null, ghost: null, scare: null, grace: T.door.grace, ...x };
  s.last = signature(x);
  for (const c of x.cast) {
    if (c.copy && !c.rule) { s.copied[c.who] = (s.copied[c.who] || 0) + 1; s.lastCopy = c.who; }
    c.wary = !c.rule && s.ride > 1 && s.lastNight[c.who] === 'left';                                     // you left them for good last night. Whoever is wearing the face remembers it
  }
  return x;
}
