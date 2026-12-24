// node tools-audio/mix.mjs name '{"ride":1,"seed":1,"policy":"solve"}' ... -> /tmp/htl_mix_<name>.f32 + .json   (then meter.py)
import esbuild from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import { phone } from '../tools/phone.mjs';
const root = path.resolve(import.meta.dirname, '..'), dir = '/tmp/htl_snd'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir + '/assets', { recursive: true }); fs.cpSync(root + '/assets/audio', dir + '/assets/audio', { recursive: true });
await esbuild.build({ entryPoints: [root + '/tools-audio/page.entry.js'], bundle: true, format: 'iife', outfile: dir + '/p.js', logLevel: 'warning' }); fs.writeFileSync(dir + '/index.html', '<!doctype html><script src="p.js"></script>');
const ph = await phone({ dir }), p = await ph.open(''); const a = process.argv.slice(2);
for (let i = 0; i < a.length; i += 2) { const r = await p.evaluate((o) => window.mix(o), JSON.parse(a[i + 1])); fs.writeFileSync(`/tmp/htl_mix_${a[i]}.f32`, Buffer.from(r.pcm, 'base64')); fs.writeFileSync(`/tmp/htl_mix_${a[i]}.json`, JSON.stringify({ log: r.log, len: r.len, bed: r.bed })); console.log(a[i], r.len.toFixed(1) + ' s, rendered in', (r.took / 1000).toFixed(1) + ' s, faults ' + r.faults); }
if (ph.errors.length) console.log('ERRORS', ph.errors); await ph.close();
