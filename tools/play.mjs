// Plays the real build with a thumb policy and keeps pictures. node tools/play.mjs outDir policy(good|all|none|redwheel) seed ride [w h dpr] ; SHOTS=every seconds
import fs from 'node:fs'; import { phone } from './phone.mjs';
const [, , out, policy = 'good', seed = 1, ride = 1, w = 390, h = 844, dpr = 1] = process.argv; const every = +(process.env.SHOTS || 3), max = +(process.env.MAX || 150), from = +(process.env.FROM || 0);
fs.mkdirSync(out, { recursive: true });
const ph = await phone({ w: +w, h: +h, dpr: +dpr }); const p = await ph.open(`?test=1&seed=${seed}&ride=${ride}`); await p.waitForSelector('html[data-ready="1"]', { timeout: 120000 });
await p.evaluate((policy) => {
  window.BOT = { down: false, log: [] }; const G = window.G;
  window.think = () => { const vm = G.vm, B = window.BOT; if (vm.phase !== 'stop') { if (B.down) { G.H.onRelease(); B.down = false; } return; }
    const ab = new Set(vm.people.filter((q) => ['crossing', 'aboard'].includes(q.phase)).map((q) => q.who)), out = vm.people.filter((q) => ['approach', 'wait', 'blocked'].includes(q.phase)).sort((a, b) => a.d - b.d);
    let want = false; const nxt = out[0];
    if (policy === 'all') want = true; else if (policy === 'none') want = false; else if (policy === 'redwheel') want = vm.stop < 3 || !!(nxt && !ab.has(nxt.who)); else want = !!(nxt && !ab.has(nxt.who));
    if (want && !B.down && vm.door.state !== 'closed') { G.H.onPress(); B.down = true; } else if (!want && B.down) { G.H.onRelease(); B.down = false; } };
  (G.auto = 1, G.H.onStart());
}, policy);
let t = 0, n = 0, last = ''; const seen = [];
while (t < max) {
  const s = await p.evaluate((every, from, t) => { for (let i = 0; i < every * 30; i++) { window.think(); window.G.step(1 / 30, t >= from && i >= every * 30 - (+window.DRAW || 2)); } const vm = window.G.vm; return { shot: window.G.shot, stop: vm.stop, st: vm.storey, ph: vm.phase, end: vm.end && vm.end.saved, door: +vm.door.open.toFixed(2), ppl: vm.people.map((q) => q.id + ':' + q.phase + ':' + q.d.toFixed(1)).join(' ') }; }, every, from, t);
  t += every; if (t > from) { await p.screenshot({ path: `${out}/${String(n).padStart(3, '0')}.png` }); seen.push([n, t, JSON.stringify(s)].join(' ')); n++; }
  if (s.shot === 'epilogue' && ++last > '3') break; if (s.shot === 'loss' && s.ph === 'loss' && ++last > 4) break;
}
fs.writeFileSync(`${out}/log.txt`, seen.join('\n')); console.log(seen.join('\n')); console.log('errors', ph.errors.slice(0, 6)); await ph.close();
