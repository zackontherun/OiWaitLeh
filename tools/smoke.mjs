// Whole nights through the real build with sound on, mostly undrawn. node tools/smoke.mjs "night:policy:seed[:soft]" ... ; policies: good, all, none
import { phone } from './phone.mjs';
const jobs = process.argv.slice(2).map((s) => s.split(':')); let bad = 0;
for (const [night, policy, seed = 1, soft] of jobs) {
  const ph = await phone({ w: 375, h: 667, dpr: 1 }), p = await ph.open(`?test=1&seed=${seed}&ride=${night}`); await p.waitForSelector('html[data-ready="1"]', { timeout: 120000 });
  const r = await p.evaluate(async (policy, soft) => {
    const G = window.G, warn = [], w0 = console.warn; console.warn = (...a) => { warn.push(a.join(' ')); w0(...a); }; if (soft) G.H.onSettings({ soft: true });
    (G.auto = 1, G.H.onStart()); await new Promise((r) => setTimeout(r, 1200)); let down = false, t = 0, scares = {}, ghosts = {}, caps = [], stops = [], last = '';
    const vmLoop = () => { const vm = G.vm; if (vm.scare) scares[vm.scare.kind] = 1; if (vm.ghost) ghosts[vm.ghost.kind] = Math.max(ghosts[vm.ghost.kind] || 0, vm.ghost.bend || vm.ghost.step || 0.01);
      const cap = [...document.querySelectorAll('.cap.on')].map((c) => c.textContent).join(' / '); if (cap && cap !== last) { caps.push(cap); } last = cap;
      if (vm.phase !== 'stop') { if (down) { G.H.onRelease(); down = false; } return; }
      const ab = new Set(vm.people.filter((q) => ['crossing', 'aboard'].includes(q.phase)).map((q) => q.who)), o = vm.people.filter((q) => ['approach', 'wait', 'blocked'].includes(q.phase)).sort((a, b) => a.d - b.d)[0];
      const want = policy === 'all' ? true : policy === 'none' ? false : !!((o || vm.button.red) && !(o && (ab.has(o.who) || o.rule))), empty = policy === 'good' && vm.button.red && !o && vm.people.some((q) => q.phase === 'crossing'), thumb = vm.button.red ? !want || empty : want; if (thumb && !down && vm.door.state !== 'closed') { G.H.onPress(); down = true; } else if (!thumb && down) { G.H.onRelease(); down = false; } };
    for (let i = 0; i < 30 * 170; i++) { vmLoop(); G.step(1 / 30, i % 60 === 0); t += 1 / 30; if (i % 200 === 0) await new Promise((r) => setTimeout(r)); const s = document.getElementById('ui').dataset.screen; if (s === 'loss' || s === 'ending') { for (let k = 0; k < 3; k++) G.step(1 / 30); break; } }
    const s = document.getElementById('ui'), vm = G.vm; return { t: Math.round(t), screen: s.dataset.screen, loss: vm.loss && vm.loss.cause + ' ' + vm.loss.who, saved: vm.end && vm.end.saved.length, scares: Object.keys(scares).join(','), ghosts, words: [...document.querySelectorAll('.page.on, .cue.on, .side:not([hidden])')].map((n) => n.innerText.replace(/\n+/g, ' | ')).join(' ## '), caps, warn, audio: G.audio && G.audio.state };
  }, policy, soft); const err = ph.errors.filter((e) => !/favicon/.test(e)); if (err.length || (r.audio && r.audio.faults) || !/loss|ending/.test(r.screen)) bad++;
  console.log(night, policy, seed, JSON.stringify(r), 'errors', JSON.stringify(err.slice(0, 4))); await ph.close();
}
process.exit(bad ? 1 : 0);
