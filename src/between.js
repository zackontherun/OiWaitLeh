// What happens between floors. Each thing has one plain rule for the thumb:
//   call   a yes or no question. Hold is yes, hands off is no. If the answer can be seen in the cabin, a lie is punished;
//          if it cannot (`truth: null`) it is the story, and the voice only listens. `name` is not the intercom: somebody behind you wants you to turn around. Don't
//   hush   the lift stops where there is no floor and the light fails. Keep the button lit until it moves. Something outside asks you to let go
//   under  the same dark, but there is already a finger on the button. Hands off until it moves. Something outside asks you to hold
//   false  the night says it is over. It is not. Nothing to do, nothing to lose
// Pure data and seeded choice, like encounters.js. The plan is a list, so a leg that is busy (a scare, an empty cabin) only pushes it later.
import { roll } from './encounters.js';
import { RESIDENTS } from '../shared/plan.js';

// [ not before this stop, what ]
const PLAN = {
  1: [[3, 'who'], [4, 'hush']],
  2: [[1, 'who'], [2, 'year'], [3, 'hush'], [4, 'false']],
  3: [[0, 'heard'], [2, 'hush'], [3, 'name'], [4, 'count']],
  4: [[1, 'who'], [2, 'under'], [4, 'where']],
  5: [[1, 'count'], [2, 'hush'], [3, 'name'], [5, 'confess']],
};
export const BETWEEN = {
  ring: 0.5, ask: 1.2, lift: 6, window: 4.2, firstCall: 1.45, yes: 0.85, reply: 2.5,                 // seconds from the lift moving; how long there is to answer; how long a yes is held
  more: 2.0,                                                                // somebody else has been counting too
  false: { at: 0.8, still: 4.0, stare: 4.7, done: 7.4 },
  hush: { at: 1.0, cue: 1.5, grace: 3.4, step: 0.75, steps: 4, held: 4.6, calls: [1.0, 2.6, 4.0], after: 1.1, cap: 0.5, first: 1.7 },      // held: seconds of light it takes. first: the first night gives you longer. step: how long it needs for each pace in the dark
};
const STORY = new Set(['year', 'heard', 'where', 'confess']);
const later = (s) => { const a = (x, y) => (roll(s) < 0.5 ? x : y); return [[1, a('who', 'count')], [2, a('hush', 'under')], [3, a('name', 'false')], [4, a('who', 'count')]]; };
export const planFor = (s) => (PLAN[s.ride] || later(s)).map((x) => x.slice());

// busy: this leg already has a scare in it, so wait for a quieter one, unless there are only as many floors left as things to say.
export function between(s, busy = false) {
  const todo = (s.between ||= planFor(s)), last = s.stop === 5; if (last) { const story = todo.filter((x) => STORY.has(x[1])).pop(); if (story) todo.splice(0, todo.length, story); }      // nothing may stand in the way of the story
  const x = todo[0]; if (!x || s.stop < x[0] || !s.aboard.length || (busy && todo.length < 6 - s.stop)) return null;
  todo.shift(); const key = x[1];
  if (key === 'false') return { kind: 'false' };
  if (key === 'hush' || key === 'under') { const w = RESIDENTS[Math.floor(roll(s) * 4)]; return { kind: 'hush', who: w, under: key === 'under' }; }
  if (key === 'name') return { kind: 'call', key, about: null, n: 0, truth: false };
  if (STORY.has(key)) return { kind: 'call', key, about: null, n: 0, truth: null };
  if (key === 'count') { const n = s.aboard.length, up = n < 4 ? 1 : -1, say = roll(s) < 0.5 ? n : n + (roll(s) < 0.5 || n === 1 ? up : -1); return { kind: 'call', key, about: null, n: say, truth: say === n }; }
  const out = RESIDENTS.filter((w) => !s.aboard.includes(w)), pool = out.length && roll(s) < 0.5 ? out : s.aboard, about = pool[Math.floor(roll(s) * pool.length)];
  return { kind: 'call', key, about, n: 0, truth: s.aboard.includes(about) };
}
