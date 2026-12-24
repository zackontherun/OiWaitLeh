// node tools/shot.mjs out.png "?seed=1&test=1" [w h dpr] : loads, steps N seconds (T env), saves a picture.
import { phone } from './phone.mjs'; const [, , out, q = '?test=1', w = 390, h = 844, dpr = 1] = process.argv;
const ph = await phone({ w: +w, h: +h, dpr: +dpr }); const p = await ph.open(q); await p.waitForSelector('html[data-ready="1"]', { timeout: 120000 });
if (process.env.JS) await p.evaluate(process.env.JS); const T = +(process.env.T || 0); if (T) await p.evaluate((T) => { for (let i = 0; i < T * 30; i++) window.G.step(1 / 30); }, T);
await p.screenshot({ path: out }); if (ph.errors.length) console.log('ERRORS', ph.errors.slice(0, 5)); await ph.close(); console.log('saved', out);
