// The same player as test/lib.mjs, for the browser (that file needs node).
import { WHO } from '../src/encounters.js';
// Only what is on the screen: no ids, no flags, no truth. A copy looks like its neighbour, so all you get is `who`.
export function see(vm) {
  const seen = vm.door.open > 0.3, corner = { corridor: 5.35, stairs: 5.6 }, g = vm.ghost;
  return {
    t: vm.t, night: vm.night, open: vm.door.open, closing: vm.door.state === 'closing', holding: vm.door.held, down: vm.button.down, lit: vm.button.lit,
    aboard: vm.people.filter((p) => p.phase === 'aboard' || p.phase === 'crossing').map((p) => p.who),
    coming: seen ? vm.people.filter((p) => ['approach', 'wait', 'blocked'].includes(p.phase) && p.d < corner[p.path]).map((p) => ({ who: p.who, d: p.d, path: p.path, stands: p.phase === 'wait' })) : [],
    dark: vm.dip > 0.5, ghost: seen && g && g.kind !== 'glimpse' ? { kind: g.kind, d: g.d, bend: g.bend } : null,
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
  const her = watchHer(v, m), soonest = (a) => Math.min(...a.map(eta), 99);
  const known = v.coming.filter((c) => v.aboard.includes(c.who)), good = v.coming.filter((c) => !v.aboard.includes(c.who)), first = soonest(good);
  if (!good.length || first >= soonest(known) || first + 1.5 > her) return false;
  if (v.ghost && v.ghost.kind === 'tall' && !v.holding && !v.down) return v.closing;
  return true;
}
