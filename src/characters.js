// The neighbours. createPeople({ THREE, assets, parent }) -> { update(vm, dt, ctx), headOf(id), itemOf(id), pose(who, opts), headFor(who), group, ready }
import { RESIDENTS } from '../shared/plan.js';
import { seatOf, faceOf } from './cast.js';
import { loadPerson, loadThings } from './characters/load.js';
import { makePerson } from './characters/person.js';
import { makeHead } from './characters/head.js';

export function createPeople({ THREE, assets, parent }) {
  const group = new THREE.Group(); group.name = 'people'; parent.add(group);
  const kits = {}, cast = new Map(), posed = new Map(); let things = null, lastVm = null, lastT = 0, seats = Object.fromEntries(RESIDENTS.map((w) => [w, w])), busy = 0, turn = 0, settled = null;
  const coming = {}, get = (w) => (w in kits ? null : (coming[w] ||= loadPerson(THREE, assets, w).then((k) => { kits[w] = k; }, (e) => { if (w !== 'her') throw e; }).finally(() => { delete coming[w]; }))), kitOf = (who, as) => kits[faceOf(seats, who, as)];
  function forget(o) { group.remove(o.group, o.thing.root); }
  // tonight's four: { seat: person }. The others are put out of memory, because a phone has little of it
  async function use(next, guest = null) {
    const mine = ++turn, all = [...Object.values(next), ...(guest ? [guest] : [])]; if (!all.every((w) => w in kits)) { busy++; try { await Promise.all(all.map(get)); } finally { busy--; } } settled = Promise.resolve(get('her')); if (mine !== turn) return;      // she is fetched last, and nobody waits for her
    for (const map of [cast, posed]) for (const [id, o] of map) if (o.kit !== kits[next[o.who] || o.who]) { forget(o); map.delete(id); }
    seats = { ...next }; const need = new Set([...all, 'her']);
    for (const w in kits) if (kits[w] && !need.has(w)) { const k = kits[w]; delete kits[w]; for (const [n, t] of Object.entries(k.tex)) if (n !== 'hair') t.dispose(); for (const g of [k.body, k.face, k.hair, k.bare]) if (g) g.dispose(); }
  }
  const ready = Promise.allSettled([loadThings(THREE, assets).then((t) => { things = t; })]).then(() => api);
  const make = (id, who, map = cast, as = null) => { let o = map.get(id); if (o && o.kit !== kitOf(who, as)) { forget(o); map.delete(id); o = null; } if (!o) { if (!things || !kitOf(who, as)) return null; o = makePerson(THREE, kitOf(who, as), things, seatOf(who), id); o.kit = kitOf(who, as); o.who = who; group.add(o.group, o.thing.root); map.set(id, o); } return o; };
  const show = (o, on) => { o.group.visible = o.thing.root.visible = on; };
  const headOf = (id) => { const o = cast.get(id) || posed.get(id); return o && o.group.visible ? o.head : null; };
  const api = {
    group, ready, headOf, use, get settled() { return settled; }, get busy() { return busy > 0; },
    // a head of your own for close-ups: { group, face, hair, geometry, materials, morphs, set({ blink, smile, brows, open, wrong }), look(yaw, pitch), turn(x, y, z), eyes }. See characters/head.js
    headFor: (who) => (kitOf(who) ? makeHead(THREE, kitOf(who)) : null),
    itemOf: (id) => { const o = cast.get(id) || posed.get(id); return o && o.thing.root.visible ? o.thing.center() : null; },
    update(vm, dt, ctx = {}) {
      if (!things) return;
      if (vm !== lastVm || vm.t < lastT - 0.5) for (const o of cast.values()) o.reset(); lastVm = vm; lastT = vm.t;                // another night, or the picture that gave it away
      const here = new Set(); dt = Math.min(dt, 0.1);
      for (const p of vm.people) { if (p.phase === 'gone' || p.id === 'you') continue; const o = make(p.id, p.who, cast, p.as); if (!o) continue; here.add(p.id); if (!o.group.visible && !(p.hidden && o.hid)) { o.reset(); show(o, true); } o.update(p, vm, dt, ctx, headOf); if ((o.hid = !!p.hidden)) o.group.visible = false; }      // hidden: their things are still in here, and they are not
      for (const [id, o] of cast) if (!here.has(id) && (o.group.visible || o.hid)) { show(o, false); o.reset(); o.hid = false; }
      if (ctx.still !== undefined) { if (ctx.still) api.pose(ctx.still.id || ctx.still.who, ctx.still); else for (const o of posed.values()) show(o, false); }
      for (const o of posed.values()) if (o.group.visible && o.opts && !o.opts.thingOnly && !o.opts.mine) o.update(o.p, o.vm, dt, ctx, headOf);
    },
    // stand somebody, or only their thing, anywhere: pose('goh', { x, z, face, thingOnly, yaw, lean, look, gesture }) ; pose('goh', null) puts them away
    pose(who, opts) {
      const o = make(who + ':still', who, posed, opts && opts.as); if (!o) return null; if (!opts) { show(o, false); return o; } o.opts = opts; show(o, true);
      if (opts.thingOnly) { o.group.visible = false; o.thing.still(opts.x || 0, opts.z || 0, opts.yaw ?? o.thing.yaw, opts.lean || 0); return o; }
      o.p = { id: who + ':still', who, phase: 'aboard', path: 'corridor', d: 0, v: 0, lane: 0, hurry: 0, puffed: false, tIn: 60, pT: 60, gesture: opts.gesture || null, gT: opts.gT || 0, look: opts.look || null, at: opts }; o.vm = { t: 0, people: [o.p], loss: null, end: null }; o.update(o.p, o.vm, 0, {}, headOf); return o;
    },
  };
  return api;
}
