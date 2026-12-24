// Path traced cards that still answer to the lamps: red = landing tube, green = light from behind, blue = the cabin; alpha is real hair.
import * as THREE from 'three';
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t, ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); }, ramp = (x, a, b) => ease((x - a) / (b - a)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const picture = async (assets, name, o = {}) => { const t = new THREE.Texture(await assets(name)); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; Object.assign(t, o); t.needsUpdate = true; return t; };
const VERT = /* glsl */`
attribute float aSeed; uniform float uTime, uSway; uniform vec4 uCell; varying vec2 vUv; varying vec2 vQ; varying float vSeed;
void main(){ vQ = uv; vSeed = aSeed; vUv = mix(uCell.xy, uCell.zw, uv); vec3 p = position; float h = 1. - uv.y; p.x += uSway * h * h * (sin(uTime * .83 + aSeed * 9. + h * 2.6) + .5 * sin(uTime * 1.9 + aSeed * 23. + h * 5.)); p.z += uSway * .5 * h * h * sin(uTime * .61 + aSeed * 17.);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`;
const FRAG = /* glsl */`
precision highp float; varying vec2 vUv, vQ; varying float vSeed; uniform sampler2D map; uniform vec3 uT, uR, uC, uAmb, uTint; uniform float uA, uTime, uBreath, uGrow, uSoft, uRag, uTop;
void main(){ vec2 u = vUv; u.x += uBreath * (1. - vQ.y) * sin(uTime * .9 + vQ.y * 5.); vec4 t = texture2D(map, u); vec3 k = t.rgb;
  float a = smoothstep(.02, .95, t.a) * uA, end = uGrow * (.72 + .28 * fract(vSeed * 7.31)) - uRag * (.5 + .25 * sin(vQ.x * 71.) + .25 * sin(vQ.x * 163. + 1.)); a *= smoothstep(end, end - uSoft, 1. - vQ.y); a *= mix(1., smoothstep(1.0, .955, vQ.y), uTop); if (a < .004) discard;
  gl_FragColor = vec4((k.r * uT + k.g * uR + k.b * uC + dot(k, vec3(.35, .15, .5)) * uAmb) * uTint * a, a); }`;
const T0 = [.1, 2.52, -1.35], C0 = [0, 2.0, 1.2], d2 = (a, x, y, z) => Math.max(.25, (a[0] - x) ** 2 + (a[1] - y) ** 2 + (a[2] - z) ** 2);
// k: what full white meant in each channel, per candela, with the lamps at `from` = { T, R, C } metres squared away
export function cardMaterial(map, cell, k, from, o = {}) {
  const val = (value) => ({ value }), u = { map: val(map), uCell: val(new THREE.Vector4(...cell)), uT: val(new THREE.Color(0, 0, 0)), uR: val(new THREE.Color(0, 0, 0)), uC: val(new THREE.Color(0, 0, 0)), uAmb: val(new THREE.Color(0, 0, 0)), uTint: val(new THREE.Color(1, 1, 1)), uA: val(1), uTime: val(0), uSway: val(0), uBreath: val(0), uGrow: val(2), uSoft: val(.02), uRag: val(0), uTop: val(0) };
  const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, ...o }); m.k = k; m.from = from; m.gain = 1; return m;
}
export function plane(w, h, seg = 1, seeds = [0], place = null) {
  const p = [], uv = [], s = [], ix = []; seeds.forEach((seed, j) => { const q = place ? place(j) : { x: 0, y: 0, z: 0, w, h, u0: 0, u1: 1 }; for (let i = 0; i <= seg; i++) for (const e of [0, 1]) { p.push(q.x + (e - .5) * q.w, q.y + q.h * (i / seg - (place ? 1 : .5)), q.z); uv.push(lerp(q.u0, q.u1, e), i / seg); s.push(seed); } const o = j * (seg + 1) * 2; for (let i = 0; i < seg; i++) { const a = o + i * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aSeed', new THREE.Float32BufferAttribute(s, 1)); g.setIndex(ix); return g;
}
// The lamps are the set artist's (src/scene/lights.js): spots T, K, out, rim and points S, R, W, glow, in that order, and two sky lights, inside and outside.
export function lampsOf(group) {
  const root = group.parent; if (!root) return null; if (group.userData.lamps && group.userData.lamps.root === root) return group.userData.lamps;
  const sp = root.children.filter((o) => o.isSpotLight), pt = root.children.filter((o) => o.isPointLight), up = root.parent || root, sky = up.children.filter((o) => o.isHemisphereLight); if (sp.length < 3) return null;
  return (group.userData.lamps = { root, T: sp[0], K: sp[1], out: sp[2], rim: sp[3], S: pt[0], R: pt[1], W: pt[2], outside: sky[1] || sky[0], inside: sky[0] });
}
const c1 = new THREE.Color(), pos = (l) => [l.position.x, l.position.y, l.position.z];
export function shine(m, L, x, y, z, inside = 0) {         // the card's three channels, for lamps as they are this frame
  const u = m.uniforms, put = (o, l, w) => l && o.add(c1.copy(l.color).multiplyScalar(l.intensity * w)), g = m.gain; for (const n of ['uT', 'uR', 'uC', 'uAmb']) u[n].value.setRGB(0, 0, 0);
  if (!L) { u.uT.value.setRGB(.8, 1, .88).multiplyScalar(6 * m.k[0] * g); u.uC.value.setRGB(1, .93, .72).multiplyScalar(2 * m.k[2] * g); return; }
  const out = 1 - inside; put(u.uT.value, L.T, .85 * m.from.T / d2(pos(L.T), x, y, z) * out); if (L.R && L.R.position.z > z + .2) put(u.uT.value, L.R, m.from.T / d2(pos(L.R), x, y, z)); else put(u.uR.value, L.R, m.from.R / d2(pos(L.R), x, y, z)); put(u.uR.value, L.W, m.from.R / d2(pos(L.W), x, y, z)); put(u.uR.value, L.S, .6 * m.from.R / d2(pos(L.S), x, y, z)); put(u.uR.value, L.rim, m.from.R * .8); put(u.uC.value, L.out, .9 * m.from.C / d2(pos(L.out), x, y, z) * out);
  if (inside) { put(u.uC.value, L.K, .5 * m.from.C / d2(pos(L.K), x, y, z) * inside); put(u.uT.value, L.K, .5 * m.from.T / d2(pos(L.K), x, y, z) * inside); }
  u.uT.value.multiplyScalar(m.k[0] * g); u.uR.value.multiplyScalar(m.k[1] * g); u.uC.value.multiplyScalar(m.k[2] * g); const s = inside ? L.inside : L.outside; if (s) u.uAmb.value.copy(s.color).lerp(s.groundColor, .3).multiplyScalar(.24 * g * s.intensity);
}
export const fromOf = (x, y, z, rz) => ({ T: d2(T0, x, y, z), R: d2([.5, 2.45, rz], x, y, z), C: d2(C0, x, y, z) });
export function noise3(seed = 1) { const p = new Float32Array(4096); let s = seed * 9301 + 49297; for (let i = 0; i < 4096; i++) { s = (s * 16807) % 2147483647; p[i] = s / 2147483647; } const at = (x, y, z) => p[((x & 15) + (y & 15) * 16 + (z & 15) * 256)]; return (x, y, z) => { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z); let u = x - a, v = y - b, w = z - c; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w); let o = 0; for (let i = 0; i < 8; i++) o += at(a + (i & 1), b + (i >> 1 & 1), c + (i >> 2)) * (i & 1 ? u : 1 - u) * (i >> 1 & 1 ? v : 1 - v) * (i >> 2 ? w : 1 - w); return o * 2 - 1; }; }
