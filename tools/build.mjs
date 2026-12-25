// npm run build -> dist/ (static, relative URLs). `--single` also writes dist/single.html with everything inside.
import esbuild from 'esbuild'; import zlib from 'node:zlib'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), dist = path.join(root, process.env.DIST || 'dist');
fs.rmSync(dist, { recursive: true, force: true }); fs.mkdirSync(dist, { recursive: true });
const dev = process.argv.includes('--dev');
await esbuild.build({ entryPoints: [path.join(root, 'src/main.js')], bundle: true, minify: !dev, format: 'esm', target: ['safari16', 'chrome100'], outfile: path.join(dist, 'game.js'), legalComments: 'none', loader: { '.glsl': 'text' }, logLevel: 'warning' });
await esbuild.build({ entryPoints: [path.join(root, 'src/tv.js')], bundle: true, minify: !dev, format: 'esm', target: ['safari16', 'chrome100'], outfile: path.join(dist, 'tv.js'), legalComments: 'none', logLevel: 'warning' });
const css = await esbuild.transform(fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8'), { loader: 'css', minify: !dev, target: 'safari16' });
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const walk = (d) => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [];
const ship = walk(path.join(root, 'assets')).filter((f) => /\.(glb|bin|webp|png|jpg|m4a|mp3|json|woff2)$/.test(f) && !/\/(src|raw|preview)\//.test(f));
const A = {}; let total = 0;
for (const f of ship) { const rel = path.relative(path.join(root, 'assets'), f); fs.mkdirSync(path.dirname(path.join(dist, 'assets', rel)), { recursive: true }); fs.copyFileSync(f, path.join(dist, 'assets', rel)); total += fs.statSync(f).size; A[rel] = f; }
const SITE = process.env.SITE || 'https://zackontherun.github.io/OiWaitLeh/', head = `<link rel="apple-touch-icon" href="./icon.png"><link rel="icon" href="./icon.png"><meta property="og:type" content="website"><meta property="og:title" content="Hold the Lift"><meta property="og:description" content="If you leave someone behind, they can take the stairs. If they are already inside, who is that outside?"><meta property="og:url" content="${SITE}"><meta property="og:image" content="${SITE}share.jpg"><meta name="twitter:card" content="summary_large_image">`;
for (const f of ['static/icon.png', 'static/share.jpg', 'static/LICENSE-three.txt', 'CREDITS.md', 'assets/fonts/OFL-Overpass.txt']) fs.copyFileSync(path.join(root, f), path.join(dist, path.basename(f)));
fs.writeFileSync(path.join(dist, 'index.html'), html.replace('<!--SITE-->', head).replace('/*CSS*/', () => css.code).replace('<!--JS-->', '<script type="module" src="./game.js"></script>'));
if (process.argv.includes('--single')) {
  const BESIDE = /^audio\/(goh|rajan|sim|nurul|devi|jun|tan|yati)\./;      // the neighbours' voices do not fit in one file: put assets/audio/ next to it, or they are captions only
  const js = fs.readFileSync(path.join(dist, 'game.js'), 'utf8').replace(/<\/script/g, '<\\/script');
  const pack = '<script>window.__A=' + JSON.stringify(Object.fromEntries(Object.entries(A).filter(([k]) => !BESIDE.test(k)).map(([k, f]) => [k, (/\.bin$/.test(k) ? zlib.gzipSync(fs.readFileSync(f), { level: 9 }) : fs.readFileSync(f)).toString('base64')]))) + '</script>';
  fs.writeFileSync(path.join(dist, 'single.html'), html.replace('<!--SITE-->\n', '').replace('/*CSS*/', () => css.code).replace('<!--JS-->', () => pack + '<script type="module">' + js + '</script>'));
}
console.log('built', path.relative(root, dist), 'game.js', (fs.statSync(path.join(dist, 'game.js')).size / 1024 | 0) + 'K', 'assets', (total / 1024 | 0) + 'K', ship.length + ' files');
