import test from 'node:test'; import assert from 'node:assert/strict';
import * as P from '../src/progression.js';
const box = (init = {}) => { const m = { ...init }; return { m, getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } }; };
const use = (ls) => { Object.defineProperty(globalThis, 'localStorage', { configurable: true, ...(typeof ls === 'function' ? { get: ls } : { value: ls }) }); P._reload(); };
const end = (...saved) => ({ saved, missed: [], perfect: saved.length === 4 });

test('settings and records survive a reload', () => {
  use(box()); assert.deepEqual(P.loadSave().settings, { mute: false, captions: true, reduced: false, relaxed: false, soft: false });
  P.saveSettings({ relaxed: true, soft: true, nonsense: 1 }); const a = P.nextRide(); assert.equal(a.ride, 1); assert.ok(Number.isInteger(a.seed)); assert.deepEqual(a.lastNight, {});
  P.recordScare({ kind: 'slam', who: 'goh' }); P.recordScare({ kind: 'slam' }); P.recordScare({ kind: 'nothing' }); P.recordLoss({ cause: 'copy' });
  assert.deepEqual(P.recordEnd(end('goh', 'rajan', 'sim')), { night: 1, better: true, opened: 2 });
  P._reload(); const t = P.loadSave(); assert.deepEqual([t.settings.relaxed, t.settings.soft, 'nonsense' in t.settings, t.rides, t.losses, t.total, t.best, t.unlocked, t.scaresMet], [true, true, false, 1, 1, 2, 3, 2, 1]);
  assert.deepEqual(t.endings, ['copy', 'some']); assert.deepEqual(t.nights[1].home, ['goh', 'rajan', 'sim']); assert.deepEqual(t.scares, { slam: 2 });
  const b = P.nextRide(); assert.equal(b.ride, 2); assert.deepEqual(b.lastNight, { goh: 'home', rajan: 'home', sim: 'home', nurul: 'left' }, 'who you left last night');
});
test('nights open one after another; any open night can be played again and keeps its best', () => {
  use(box()); P.nextRide(); assert.equal(P.recordEnd(end()).opened, null); assert.equal(P.nextNight(end()).ride, 1, 'nobody home: the same night');
  assert.equal(P.recordEnd(end('sim')).opened, null); assert.equal(P.nextNight(end('sim')).ride, 1, 'one home is not enough'); assert.equal(P.recordEnd(end('goh', 'sim')).opened, null, 'nor two'); P.startNight(1); assert.equal(P.recordEnd(end('goh', 'rajan', 'sim')).opened, 2); assert.equal(P.nextNight(end('goh', 'rajan', 'sim')).ride, 2); assert.equal(P.startNight(9).ride, 2, 'not open yet'); P.recordEnd(end('goh', 'sim', 'nurul'));
  assert.equal(P.loadSave().unlocked, 3); assert.equal(P.startNight(1).ride, 1); const r = P.recordEnd(end('goh', 'rajan', 'sim', 'nurul')); assert.deepEqual([r.better, r.opened], [true, null]); assert.equal(P.loadSave().unlocked, 3); assert.equal(P.nextNight(end('goh')).ride, 2);
  P.startNight(1); P.recordEnd(end('goh')); assert.equal(P.loadSave().nights[1].home.length, 4, 'the best run stays'); assert.equal(P.nextRide().ride, 3); assert.equal(P.startNight(NaN).ride, 1);
});
test('a save from the first version is carried over', () => {
  use(box({ 'htl.v1': JSON.stringify({ v: 1, settings: { mute: true, captions: false }, rides: 5, best: 4, endings: ['some', 'everyone'], home: ['goh'], level: 4, starts: 1, lastSeed: 12 }) }));
  const s = P.loadSave(); assert.deepEqual([s.v, s.unlocked, s.rides, s.total, s.best, s.settings.mute, s.settings.captions, s.settings.soft], [2, 4, 5, 5, 4, true, false, false]); assert.equal(P.nextRide().ride, 4); P._reload(); assert.equal(P.loadSave().unlocked, 4);
});
test('blocked, full or corrupted storage never stops the game', () => {
  for (const ls of [() => { throw new Error('blocked'); }, undefined, null, { getItem() { throw new Error('no'); }, setItem() { throw new Error('full'); } }, box({ 'htl.v1': '{oops' }), box({ 'htl.v1': '[1,2]' }),
    box({ 'htl.v1': '{"settings":7,"rides":"x","best":99,"endings":{"a":1},"home":["goh","ghost"],"level":-3}' }), box({ 'htl.v1': '{"v":2,"unlocked":"many","nights":{"1":5,"x":{},"77":{"home":["goh"]}},"lastNight":[1],"scares":"boo"}' })]) {
    use(ls); const s = P.loadSave(); assert.equal(s.settings.captions, true); assert.equal(s.rides, 0); assert.ok(s.best <= 4); assert.ok(!s.home.includes('ghost')); assert.equal(P.nextRide().ride, 1); P.saveSettings({ mute: true }); P.recordScare({ kind: 'stare' }); P.recordLoss({ cause: 'tall' }); P.recordEnd(end('goh', 'rajan', 'sim', 'nurul')); assert.equal(P.loadSave().best, 4); assert.equal(P.nextRide().ride, 2);
  }
});
