// A phone you can hold from the command line. One phone per NAME (so several people can play at once).
//   NAME=ann node tools/pad.mjs open [w h] [query]     start (leave it running in the background: add & or run_in_background)
//   NAME=ann node tools/pad.mjs down 1.5               press the thumb on the main round button and keep it there while 1.5 s pass
//   NAME=ann node tools/pad.mjs up 2                   lift the thumb, let 2 s pass
//   NAME=ann node tools/pad.mjs wait 3                 let time pass, thumb stays as it is
//   NAME=ann node tools/pad.mjs tap 320 26             touch a point on the glass briefly (menus)
//   NAME=ann node tools/pad.mjs close
// Every command prints the path of a film strip (a frame about every half second, left to right) and any page error.
import http from 'node:http'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { phone, sleep } from './phone.mjs';
const name = process.env.NAME || 'pad', port = 20000 + [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9000, 7), dir = process.env.OUT || `/tmp/play-${name}`, [, , cmd, ...a] = process.argv;
if (cmd === 'open') {
  fs.mkdirSync(dir, { recursive: true }); const w = +(a[0] || 390), h = +(a[1] || 844), q = a[2] || '', ph = await phone({ w, h, dpr: w > 700 ? 1 : +(process.env.DPR || 1), mobile: w < 700 }), p = await ph.open('?test=1' + (q ? '&' + q : '')); await p.waitForSelector('html[data-ready="1"]', { timeout: 120000 });
  const c = await p.createCDPSession(); let n = 0, held = false, clock = 0; const touch = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const pass = async (sec) => { const shots = []; let left = sec, k = 0; const every = Math.max(0.5, sec / 8); while (left > 1e-6) { const d = Math.min(every, left); left -= d; await p.evaluate((d) => { const m = Math.max(1, Math.round(d * 20)); for (let i = 0; i < m; i++) window.G.step(d / m, i >= m - 2); }, d); clock += d; await sleep(60); const f = `${dir}/f${String(n).padStart(3, '0')}-${k++}.png`; await p.screenshot({ path: f }); shots.push(f); } return shots; };
  http.createServer(async (rq, rs) => { try { const [op, ...v] = JSON.parse(decodeURIComponent(rq.url.slice(1))); let s = [];
      if (op === 'close') { rs.end('closed'); await ph.close(); process.exit(0); }
      if (op === 'down' || op === 'up') { const b = await p.evaluate(() => window.G.scene.layout().button); if (op === 'down' && !held) { await touch('touchStart', b.x, b.y); held = true; } if (op === 'up' && held) { await touch('touchEnd'); held = false; } s = await pass(+v[0] || 0.5); }
      if (op === 'wait') s = await pass(+v[0] || 1);
      if (op === 'tap') { await touch('touchStart', +v[0], +v[1]); await sleep(60); await touch('touchEnd'); s = await pass(+v[2] || 1); }
      if (op === 'key') { await p.keyboard[v[0] === 'down' ? 'down' : 'up'](v[1] || 'Space'); s = await pass(+v[2] || 1); }
      if (op === 'size') { await p.setViewport({ width: +v[0], height: +v[1], deviceScaleFactor: 1, isMobile: +v[0] < 1000, hasTouch: true }); s = await pass(0.5); }
      const out = `${dir}/strip-${String(n++).padStart(3, '0')}.png`; execFileSync('montage', [...s, '-tile', `${s.length}x1`, '-geometry', '+3+0', '-background', '#888', out]); s.forEach((f, i) => { if (i < s.length - 1) fs.unlinkSync(f); });
      rs.end(`${out}  (${s.length} frames, clock ${clock.toFixed(1)} s)${ph.errors.length ? '  PAGE ERRORS: ' + ph.errors.join(' | ') : ''}`); } catch (e) { rs.end('failed: ' + e.message); } }).listen(port, '127.0.0.1');
  console.log('ready', name, `${w}x${h}`, 'port', port);
} else http.get({ host: '127.0.0.1', port, path: '/' + encodeURIComponent(JSON.stringify([cmd, ...a])) }, (r) => r.on('data', (d) => process.stdout.write(d)).on('end', () => console.log())).on('error', (e) => { console.log('no phone called', name, 'is open:', e.message); process.exit(1); });
