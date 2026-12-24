// Headless Chromium phone with software WebGL.
// import { phone, sleep } from './phone.mjs'; const ph = await phone({w,h,dpr}); const p = await ph.open('?seed=1&test=1'); await p.screenshot({path}); await ph.close();
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import chromium from '@sparticuz/chromium'; import puppeteer from 'puppeteer-core';
const root = path.resolve(import.meta.dirname, '..');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', json: 'application/json', m4a: 'audio/mp4', mp3: 'audio/mpeg' };
export async function serve(dir) { const s = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); }); await new Promise((ok) => s.listen(0, ok)); return s; }
export async function phone({ w = 390, h = 844, dpr = 1, dir = path.join(root, process.env.DIST || 'dist'), mobile = true } = {}) {
  const s = await serve(dir), url = 'http://127.0.0.1:' + s.address().port + '/';
  const args = chromium.args.filter((a) => !/use-gl|angle|disable-gpu|single-process|zygote/.test(a)).concat(['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--proxy-server=direct://', '--autoplay-policy=no-user-gesture-required']);
  const own = process.env.CHROME_BIN;      // a browser already on this machine is often much faster
  const b = await puppeteer.launch({ args: own ? ['--no-sandbox', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--proxy-server=direct://', '--autoplay-policy=no-user-gesture-required'] : args, executablePath: own || await chromium.executablePath(), headless: true, protocolTimeout: 240000 });
  const errors = [];
  const open = async (query = '', vp = {}) => { const p = await b.newPage(); await p.setViewport({ width: vp.w || w, height: vp.h || h, deviceScaleFactor: vp.dpr || dpr, isMobile: vp.mobile ?? mobile, hasTouch: vp.mobile ?? mobile }); p.on('pageerror', (e) => errors.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' || process.env.LOG) (m.type() === 'error' ? errors : { push: console.log }).push('console: ' + m.text()); }); await p.goto(url + query, { waitUntil: 'load' }); return p; };
  return { b, open, errors, url, close: async () => { await b.close(); s.close(); } };
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
