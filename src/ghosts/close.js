// The close shots. Each is a small directed film: painted frames, hard cuts, one push of the lens, a shake that dies, a detail to stay on, black.
import * as THREE from 'three';
import { clamp, lerp, ease, ramp, picture } from './kit.js';
const VERT = 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const FRAG = /* glsl */`
precision highp float; varying vec2 v; uniform sampler2D map; uniform vec4 uGrid, uCam; uniform float uImg, uLum, uBlack, uBlur, uAsp, uEdge, uFlip; uniform vec2 uOff;
void main(){
  float c = cos(uCam.w), s = sin(uCam.w); vec2 p = v - uCam.xy; p = mat2(c, -s, s, c) * p / uCam.z; p += uOff; vec2 q = vec2(p.x / uAsp, p.y) + .5; if (uFlip > .5) q.x = 1. - q.x;
  vec3 col = vec3(0.); float m = 0.;
  if (uImg > .001 && q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { vec2 g = uGrid.xy, cell = uGrid.zw, px = vec2(1.5) / vec2(textureSize(map, 0)); vec2 u = (cell + clamp(q, px * g, 1. - px * g)) / g; col = textureLod(map, u, uBlur).rgb; if (uBlur > .5) { vec2 o = exp2(uBlur) * .6 / vec2(textureSize(map, 0)); col = (col * 2. + textureLod(map, u + vec2(o.x, 0.), uBlur).rgb + textureLod(map, u - vec2(o.x, 0.), uBlur).rgb + textureLod(map, u + vec2(0., o.y), uBlur).rgb + textureLod(map, u - vec2(0., o.y), uBlur).rgb) / 6.; }
    vec2 e = smoothstep(vec2(0.), vec2(uEdge, uEdge * .7), q) * smoothstep(vec2(1.), vec2(1. - uEdge, 1. - uEdge * .7), q); m = e.x * e.y; }
  float r = length(v * vec2(1.25, 1.)); m *= smoothstep(.78, .30, r); gl_FragColor = vec4(col * uLum * m * uImg, max(uBlack, uImg * m)); }`;
// key: [seconds, frame, zoom, x, y, turn, light, blur] ; the lens moves between keys, the frame cuts
const SHOT = {
  pontianak: { sheet: 'pontianak', at: .15, end: 1.36, shake: 1, keys: [[0, 1, 1.02, 0, 0, 0, .8, 1.6], [.10, 2, 1.0, 0, 0, .02, 1, 1], [.19, 3, 1.0, 0, 0, -.01, 1, .6], [.27, 4, .94, 0, 0, .015, 1.1, .2], [.35, 5, .92, 0, 0, 0, 1.15, 0], [.44, 5, 1.0, 0, .01, -.02, 1.15, 0], [.80, 5, 1.05, 0, .015, -.03, 1.1, 0], [.801, 6, 1.0, 0, 0, 0, 1.1, 0], [1.12, 6, 1.05, 0, 0, 0, 1.1, 0], [1.121, 7, 1.05, 0, 0, 0, 1.1, 0], [1.36, 7, 1.08, 0, 0, 0, 1, 0]] },
  tall: { sheet: 'tall', at: .15, end: 1.42, shake: .5, keys: [[0, 0, 1, 0, .10, 0, .9, 1.6], [.08, 1, 1, 0, .05, 0, 1, 1.2], [.15, 2, 1, 0, .03, .01, 1, .8], [.21, 3, 1, 0, .02, -.01, 1, .4], [.27, 4, 1.0, 0, 0, 0, 1.1, 0], [.72, 4, 1.06, 0, 0, 0, 1.1, 0], [.721, 5, 1.0, 0, 0, 0, 1.1, 0], [.95, 5, 1.05, 0, 0, 0, 1.1, 0], [.951, 6, 1, 0, 0, 0, 1.15, 0], [1.2, 6, 1.04, 0, 0, 0, 1.15, 0], [1.201, 7, 1.0, 0, 0, 0, 1.15, 0], [1.42, 7, 1.02, 0, 0, 0, 1, 0]] },
  alone: { sheet: 'above', at: .15, end: 1.40, shake: .9, keys: [[0, 0, 1, 0, .16, .03, .7, 1.8], [.16, 0, 1.03, 0, .02, 0, .9, .8], [.34, 1, 1.0, 0, 0, 0, 1, .3], [.52, 1, 1.05, 0, 0, .01, 1, 0], [.60, 2, .94, 0, 0, -.01, 1.1, 0], [.68, 3, .88, 0, 0, .01, 1.12, 0], [.76, 3, .96, 0, 0, -.015, 1.12, 0], [1.40, 3, 1.03, 0, 0, -.03, 1.05, 0]] },
  copy: { sheet: 'who', at: 3.2, end: 1.10, shake: 1, keys: [[0, 0, 1.0, 0, 0, 0, .9, .8], [.13, 0, 1.12, 0, 0, .01, 1, .3], [.14, 1, 1.0, 0, 0, -.02, 1.05, .2], [.22, 1, 1.16, 0, 0, 0, 1.1, 0], [.23, 2, .84, 0, 0, .02, 1.1, 0], [.32, 2, .93, 0, 0, 0, 1.1, 0], [1.10, 2, 1.01, 0, .01, -.03, 1.05, 0]] },
  between: { sheet: 'who', at: .15, end: 1.35, shake: 1, keys: [[0, 0, .7, 0, 0, 0, .5, 1.6], [.10, 0, .9, 0, 0, .01, .9, .6], [.101, 1, .95, 0, 0, -.02, 1.05, .2], [.22, 1, 1.12, 0, 0, 0, 1.1, 0], [.23, 2, .84, 0, 0, .02, 1.1, 0], [.36, 2, .93, 0, 0, 0, 1.1, 0], [1.35, 2, 1.06, 0, .01, -.03, 1.0, 0]] },
  slam: { sheet: 'who', at: 0, end: 1.0, shake: 1.3, keys: [[0, 1, .78, 0, 0, 0, .55, 1.6], [.06, 1, .98, 0, 0, 0, .9, .6], [.061, 3, 1.14, 0, .02, .012, 1.4, 0], [.50, 3, 1.09, 0, .02, 0, 1.3, 0], [.501, 4, 1.06, 0, .02, 0, 1.35, 0], [1.0, 4, 1.10, 0, .02, 0, 1.2, 0]] },
};
const SHEET = { pontianak: ['ghosts_pontianak.webp', 4, 2], tall: ['ghosts_tall.webp', 4, 2], above: ['ghosts_above.webp', 2, 2], goh: ['ghosts_goh.webp', 3, 2], rajan: ['ghosts_rajan.webp', 3, 2], sim: ['ghosts_sim.webp', 3, 2], nurul: ['ghosts_nurul.webp', 3, 2] };
const PEAK = { pontianak: 4, tall: 4, alone: 2, copy: 0, between: 0, slam: 3 };       // the one picture the softer setting shows, slowly

export function makeClose(assets) {
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-.25, .25, .5, -.5, -10, 10), val = (value) => ({ value }), blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  const u = { map: val(blank), uGrid: val(new THREE.Vector4(1, 1, 0, 0)), uCam: val(new THREE.Vector4(0, 0, 1, 0)), uImg: val(0), uLum: val(1), uBlack: val(0), uBlur: val(0), uAsp: val(.5625), uEdge: val(.10), uFlip: val(0), uOff: val(new THREE.Vector2()) };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.02), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false })); mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  const tex = {}, recent = [], warmed = new Set(); let queue = Promise.resolve(), want = null;
  const get = (k) => { if (!SHEET[k]) return null; if (!tex[k]) { tex[k] = { t: null }; queue = queue.then(() => picture(assets, SHEET[k][0]).then((t) => { t.anisotropy = 1; tex[k].t = t; })).catch(() => {}); } return tex[k].t; };
  const keep = (k) => { const i = recent.indexOf(k); if (i >= 0) recent.splice(i, 1); recent.push(k); while (recent.length > 3) { const o = recent.shift(); warmed.delete(o); if (tex[o] && tex[o].t) tex[o].t.dispose(); } };
  const cell = (k, f) => { const [, c, r] = SHEET[k]; u.uGrid.value.set(c, r, f % c, r - 1 - Math.floor(f / c)); };
  const warm = (k) => { if (SHEET[k] && !warmed.has(k)) { const t = get(k); if (t) { want = k; } } };
  // a picture is handed to the card from inside the people pass, on one empty triangle, so nothing on screen gives away that a face is on its way
  const warmer = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); warmer.name = 'warmer'; warmer.frustumCulled = false; warmer.visible = false;
  warmer.onBeforeRender = (R) => { if (want && tex[want] && tex[want].t) { R.initTexture(tex[want].t); warmed.add(want); keep(want); } want = null; };
  function which(vm) {                                       // -> { shot, sheet, t, side }
    if (vm.phase === 'loss' && vm.loss) { const c = vm.loss.cause || 'copy', S = SHOT[c]; if (!S) return null; return { S, name: c, k: S.sheet === 'who' ? vm.loss.who : S.sheet, t: vm.loss.t - S.at, flip: 0 }; }
    const s = vm.scare; if (s && s.kind === 'slam') { const n = SHEET[s.who] ? s.who : 'pontianak', S = n === 'pontianak' ? SHOT.pontianak : n === 'tall' ? SHOT.tall : SHOT.slam; return { S, name: n === 'pontianak' || n === 'tall' ? n : 'slam', k: n, t: s.t, flip: s.side < 0 ? 1 : 0 }; }
    return null;
  }
  return { scene, camera: cam, warmer, get, load() { for (const k of ['pontianak', 'tall', 'goh', 'nurul', 'sim', 'rajan', 'above']) get(k); },
    update(vm, dt, { soft, reduced }) {
      // whoever may need a face soon has it on the card already
      if (vm.ghost && vm.ghost.kind === 'pontianak') warm('pontianak'); if (vm.ghost && vm.ghost.kind === 'tall') warm('tall'); if (vm.omen > 0) warm('above'); if (vm.hush) warm(vm.hush.who); if (vm.call && vm.call.about) warm(vm.call.about); for (const p of vm.people) if (p.id !== p.who) warm(p.who); if (vm.scare) warm(vm.scare.who);
      const w = which(vm); mesh.visible = false; warmer.visible = !!want; if (!w) return;
      const { S, name, k, t } = w, map = get(k), end = S.end, gentle = soft || reduced; if (t < 0) { warm(k); warmer.visible = !!want; return; }
      const loss = vm.phase === 'loss', long = loss ? Math.min(2.15, end + .9) : end + .10; if (t > long || (!map && !loss)) return; mesh.visible = true; if (map) { u.map.value = map; if (!warmed.has(k)) { warmed.add(k); keep(k); } } u.uFlip.value = w.flip;
      if (gentle) { const T = loss ? 2.1 : end + .1, a = ramp(t, 0, T * .35) * (1 - ramp(t, T * .6, T)), f = PEAK[name]; cell(k, f); u.uCam.value.set(0, 0, 1.0 + (reduced ? 0 : .03 * t / T), 0); u.uOff.value.set(0, 0); u.uImg.value = map ? a : 0; u.uLum.value = .72; u.uBlur.value = .4 * (1 - a); u.uBlack.value = loss ? 1 - ramp(t, T * .85, T) : a * .92; return; }
      const K = S.keys; let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++; const a = K[i], b = K[i + 1], q = clamp((t - a[0]) / (b[0] - a[0] || 1)), e = q * (2 - q), jolt = S.shake * (.012 * Math.exp(-Math.max(0, t - .30) * 5) + .0022) * (t < end ? 1 : 0);
      cell(k, a[1]); const z = lerp(a[2], b[2], e); u.uCam.value.set(lerp(a[3], b[3], e) + jolt * Math.sin(t * 83), lerp(a[4], b[4], e) + jolt * Math.sin(t * 97 + 1), z, lerp(a[5], b[5], e) + jolt * .8 * Math.sin(t * 61)); u.uOff.value.set(0, 0);
      const out = 1 - ramp(t, end - .02, end + .05); u.uImg.value = map ? out : 0; u.uLum.value = lerp(a[6], b[6], q); u.uBlur.value = lerp(a[7], b[7], e); u.uBlack.value = loss ? 1 - ramp(t, long - .35, long) : 1 - ramp(t, end - .02, long);
    } };
}
