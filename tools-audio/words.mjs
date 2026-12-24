// node tools-audio/words.mjs : prints every line of eight rides and checks the rules about words.
import * as N from '../src/narrative.js'; import * as D from '../src/dialogue.js'; import { play, solve } from '../test/lib.mjs'; import assert from 'node:assert/strict';
const memory = { ride: 1, said: {} }, small = []; let max = 0; const all = new Set();
for (const [ride, seed, pol] of [[1,1,solve],[2,5,solve],[3,8,(v,m,r)=>r.vm.stop!==0&&solve(v)],[4,3,solve],[5,2,solve],[6,2,solve],[7,2,(v,m,r)=>r.vm.stop!==1&&solve(v)],[8,9,solve]]) {
  memory.ride = ride; const p = play({ ride, seed }, pol); const calls = {}; console.log(`-- ride ${ride}`);
  for (const e of p.log.events) if (e.type === 'say') { const l = N.lineFor(e, memory); console.log(`  ${String(e.storey).padStart(2)} ${e.place.padEnd(3)} ${e.id.padEnd(7)} ${e.key.padEnd(14)} ${l ? l.text : '(nothing)'}`); if (!l) continue; assert.ok(!/[\u2014\u2013]/.test(l.text)); max = Math.max(max, l.text.split(' ').length); if (e.key.startsWith('inside.s') || e.key === 'inside.after') { if (e.key === 'inside.small') { assert.ok(!small.includes(l.text), 'twice ' + l.text); small.push(l.text); } } if (e.key === 'call.first') calls[e.who] = l.text; if (e.key === 'call.copy' && calls[e.who]) assert.equal(l.text, calls[e.who]); }
  const c = N.endingCopy(p.vm.end, memory); console.log('  END', c.title, '|', c.line, '|', c.next, '|', N.shareCopy(p.vm.end));
}
const W = Object.keys(D.NAMES); for (let m = 0; m < 16; m++) { const saved = W.filter((_, i) => m >> i & 1), c = N.endingCopy({ saved }, { ride: 1 }); assert.ok(c.title && c.line && c.next && W.every((w) => c.people[w].line), JSON.stringify(saved)); }
assert.ok(!/[\u2014\u2013]/.test(JSON.stringify([N.titleCopy, N.teachCopy, W.map((who) => N.lossCopy({ who })), D])));
for (const w of W) { const l = { who: w }; assert.equal(N.lossCopy(l).line, N.lossCopy(l).line); for (const s of W) for (const f of D.SIGNAL[s]) { const t = f(D.about(s, w)); max = Math.max(max, t.split(' ').length); } } console.log('longest line', max, 'words');
