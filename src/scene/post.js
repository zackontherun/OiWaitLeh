// Final image: soft halation round lamps, a small brush, film curve, grain, edges falling away. Three small passes after the picture.
// The canvas keeps its size for good; only the picture behind it may shrink, so a change of quality never shows an empty frame.
import * as THREE from 'three';
import { FULL, BRIGHT, BLUR, GRADE } from './shaders.js';
function bristles() {                                     // one tile of brush marks, laid every way but mostly upright, edges wrapping round
  const n = 256, a = new Float32Array(n * n); let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 3400; k++) { let x = r() * n, y = r() * n; const t = (r() - .5) * 1.9 + Math.PI / 2, dx = Math.cos(t), dy = Math.sin(t), L = 8 + r() * 22, v = (r() - .5) * (r() < .2 ? 2 : 1), w = r() < .4 ? 2 : 1; for (let i = 0; i < L; i++) { const f = Math.sin(Math.PI * (i + .5) / L); for (let j = 0; j < w; j++) a[((y + j * dx) & 255) * n + ((x - j * dy) & 255)] += v * f; x = (x + dx + n) % n; y = (y + dy + n) % n; } }
  const d = new Uint8Array(n * n); let m = 0; for (const v of a) m += v * v; m = Math.sqrt(m / a.length); for (let i = 0; i < d.length; i++) d[i] = Math.max(0, Math.min(255, 128 + a[i] / m * 42));
  const t = new THREE.DataTexture(d, n, n, THREE.RedFormat); t.unpackAlignment = 1; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export function createPost(renderer) {
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const cam = new THREE.Camera(), scene = new THREE.Scene(), quad = new THREE.Mesh(tri); quad.frustumCulled = false; scene.add(quad);
  const M = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
  const half = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, depthBuffer: false, ...o });
  const main = half(8, 8, { depthBuffer: true, samples: 4 }), a = half(4, 4), b = half(4, 4), c = half(4, 4), d = half(4, 4);
  const bright = M(BRIGHT, { t: { value: null }, px: { value: new THREE.Vector2() } }), blur = M(BLUR, { t: { value: null }, d: { value: new THREE.Vector2() } });
  const V = () => new THREE.Vector2(), u = { t: { value: main.texture }, tG: { value: a.texture }, tG2: { value: c.texture }, tBrush: { value: bristles() }, px: { value: V() }, uRes: { value: V() }, uBrush: { value: V() }, uTime: { value: 0 }, uExp: { value: 1.25 }, uVig: { value: .5 }, uFade: { value: 1 }, uGrain: { value: .030 }, uPaint: { value: 1 }, uCold: { value: 0 }, uSick: { value: 0 } };
  const grade = M(GRADE, u); let W = 8, H = 8;
  const pass = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(scene, cam); };
  const smear = (src, tmp, dst, w, h, k) => { blur.uniforms.t.value = src.texture; blur.uniforms.d.value.set(k / w, 0); pass(blur, tmp); blur.uniforms.t.value = tmp.texture; blur.uniforms.d.value.set(0, k / h); pass(blur, dst); };
  return { main, u,
    // w h: the picture; dots: canvas dots per CSS pixel
    size(w, h, dots) { W = w; H = h; main.setSize(w, h); for (const [t, n] of [[a, 4], [b, 4], [c, 12], [d, 12]]) t.setSize(Math.max(2, w / n | 0), Math.max(2, h / n | 0)); u.px.value.set(1 / w, 1 / h); u.uRes.value.set(w, h); u.uBrush.value.setScalar(1 / (dots * 210)); },
    render() { bright.uniforms.t.value = main.texture; bright.uniforms.px.value.set(1 / W, 1 / H); pass(bright, a); smear(a, b, a, a.width, a.height, 1); smear(a, d, c, c.width, c.height, 1.6); pass(grade, null); } };
}
