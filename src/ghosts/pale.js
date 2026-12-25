// The woman in white on the landing, her flowers, her hair on the cabin light, her nails on the glass.
import * as THREE from 'three';
import { PATH_LEN, pathAt } from '../../shared/plan.js';
import { seatOf } from '../cast.js';
import { cardMaterial, plane, shine, fromOf, clamp, lerp, ease, ramp, damp } from './kit.js';
// name: [cell, where it was painted (x, z), k per channel] ; from blender/ghosts/pack_cards.py
const CARD = {
  back: [0, .55, -4.6, [.017552, .001339, .006865]], backturn: [1, .5, -4.2, [.022606, .001638, .008299]], side: [2, .6, -4.4, [.023703, .000485, .008326]], front: [3, .3, -1.9, [.095480, .000389, .025424]],
  one: [4, .2, -1.4, [.069504, .000265, .036885]], reach: [5, .12, -1.0, [.031681, .000464, .046129]], sill: [6, 0, -.4, [.008127, .000404, .071650]], glimpse: [7, .6, -5, [.017255, .000648, .006821]],
};
const FAR = ['back', 'side', 'back', 'backturn', 'back', 'side'], NEAR = ['front', 'reach', 'one'];
const cell = (i) => { const e = .0008, c = i % 4, r = i >> 2; return [c / 4 + e, 1 - (r + 1) / 2 + e, (c + 1) / 4 - e, 1 - r / 2 - e]; };
// metres to the sill -> floor. Beyond the corner the corridor goes on to a gate at about z = -8.6, so far away is drawn a little nearer than it says.
// `full`: somebody is standing front right with a box, and would hide her. She stands a little further in, against the pillar
export function standAt(d, full = false) { const p = stand(d); if (full) p.x -= .24 * ramp(-p.z, 1.6, 4.2); return p; }
function stand(d) { const L = PATH_LEN.corridor, bend = L - .95; if (d <= bend) { const p = pathAt('corridor', Math.max(.34, d)); return { x: p.x, z: p.z }; } return { x: lerp(.72, .56, clamp((d - bend) / 4)), z: -5.3 - Math.min(2.5, (d - bend) * .50) }; }

export function makePale(map, big) {
  const g = new THREE.Group(), geo = plane(1.10, 1.98), mats = {}, mesh = new THREE.Mesh(geo); g.name = 'pontianak';
  for (const n in CARD) { const [i, x, z, k] = CARD[n], m = cardMaterial(n === 'sill' ? big || map : map, n === 'sill' && big ? [0, 0, 1, 1] : cell(i), k, fromOf(x, 1.2, z, z > -4 ? -5.6 : -7)); m.uniforms.uBreath.value = .0035; mats[n] = m; }
  const under = new THREE.Mesh(new THREE.PlaneGeometry(.62, .42).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uA: { value: .5 } }, vertexShader: 'varying vec2 v; void main(){ v = uv - .5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'precision highp float; varying vec2 v; uniform float uA; void main(){ gl_FragColor = vec4(0., 0., 0., uA * exp(-dot(v, v) * 14.) * smoothstep(.5, .3, length(v))); }' }));
  under.renderOrder = 1; mesh.renderOrder = 4; mesh.frustumCulled = under.frustumCulled = false; g.add(under, mesh); let lamps = null, name = 'back', inside = 0;
  mesh.onBeforeRender = () => shine(mats[name], lamps(), mesh.position.x, 1.2, mesh.position.z, inside);
  return { group: g, bind(f) { lamps = f; },
    update(vm, t, soft) {
      const l = vm.phase === 'loss' && vm.loss, taken = l && (l.cause === 'pontianak' || l.cause === 'alone') && l.t > 2.2; inside = taken ? 1 : 0;
      if (taken) { name = 'sill'; const m = mats.sill, u = m.uniforms; m.depthWrite = true; g.visible = true; mesh.material = m; mesh.position.set(.01, .955, .62); under.position.set(.01, .004, .64); u.uTime.value = t; u.uA.value = 1; m.gain = .95; under.material.uniforms.uA.value = .7; return; }          // the light comes back, and she is standing in here with you
      const G = vm.ghost, on = !!G && (G.kind === 'pontianak' || (G.kind === 'glimpse' && G.state !== 'left')) && vm.phase !== 'loss' && vm.door.open > .01; g.visible = on; if (!on) return;
      const s = G.step | 0; name = G.kind === 'glimpse' ? 'glimpse' : G.state === 'sill' ? 'sill' : G.state === 'near' ? NEAR[s % 3] : G.state === 'left' ? name : FAR[s % 6];
      mats.sill.depthWrite = false; const p = standAt(G.d, vm.people.some((q) => q.phase === 'aboard' && !q.hidden && /^(rajan|sim)$/.test(seatOf(q.who)))), z = Math.min(-.30, p.z), m = mats[name], u = m.uniforms; mesh.material = m; mesh.position.set(p.x, .945 + (G.state === 'sill' ? 0 : .012 * Math.sin(t * .5)), z); under.position.set(p.x, .004, z + .02);
      u.uTime.value = t; u.uA.value = 1 - ramp(vm.dip || 0, .70, .96); m.gain = G.state === 'sill' ? 1.35 : z < -5.5 ? .85 : lerp(1.25, .95, ramp(-z, 2.5, 5)); under.material.uniforms.uA.value = .55 * u.uA.value;
    } };
}

// ---- frangipani: five fat petals, a yellow heart. Whole ones and loose ones, and one that is still coming down
export function makePetals() {
  const p = [], c = [], n = 6, m = 5, ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = i / n, v = j / m * 2 - 1, w = .017 * Math.pow(Math.sin(Math.PI * Math.min(1, u * .93 + .05)), .72) * (1 + .15 * v * u); p.push(v * w + .004 * u * u, .0025 + .011 * u * u + .007 * v * v * (1 - u * .3) + .003 * u * Math.sin(v * 3), .050 * u); const y = ease((.62 - u) / .40); c.push(1, lerp(.97, .56, y), lerp(.92, .02, y)); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j; ix.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); geo.setIndex(ix); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: THREE.DoubleSide, emissive: 0xfff2d8, emissiveIntensity: .010 }), whole = [[-.27, -.20, .3], [.33, -.34, 1.4], [.08, -.92, 2.2], [-.42, -1.05, .9], [.52, -1.75, 2.9]], loose = [[-.06, -.24, .4], [.20, -.62, 2.0], [-.18, -.60, 4.1], [.44, -1.10, 5.2], [-.33, -1.6, 1.1], [.05, -1.5, 3.3], [.30, -2.4, .2]];
  const mesh = new THREE.InstancedMesh(geo, mat, whole.length * 5 + loose.length + 1), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1.5, 1.5, 1.5), P = new THREE.Vector3(); let k = 0; mesh.name = 'petals'; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true;
  const lean = new THREE.Quaternion(), ax = new THREE.Vector3(); for (const [x, z, a] of whole) { lean.setFromAxisAngle(ax.set(1, 0, .35 * Math.sin(a * 5)).normalize(), .62 + .16 * Math.sin(a * 3)); for (let i = 0; i < 5; i++) { e.set(-.13, a + i * 1.2566, .20, 'YXZ'); mesh.setMatrixAt(k++, M.compose(P.set(x, .036, z), q.setFromEuler(e).premultiply(lean), s)); } }          // tipped over, heart toward the lift
  for (const [x, z, a] of loose) { e.set(Math.sin(a * 3) * .08, a, Math.cos(a * 5) * .16, 'YXZ'); mesh.setMatrixAt(k++, M.compose(P.set(x, .004, z), q.setFromEuler(e), s)); }
  const last = k; let t0 = -1; const spots = new Float32Array((whole.length + loose.length) * 12), si = []; [...whole, ...loose].forEach(([x, z], i) => { const w = i < whole.length ? .105 : .055, h = w * .8, o = i * 12; spots.set([x - w, .003, z + h, x + w, .003, z + h, x + w, .003, z - h, x - w, .003, z - h], o); const a = i * 4; si.push(a, a + 1, a + 2, a, a + 2, a + 3); });
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(spots, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute([...whole, ...loose].flatMap(() => [-1, 1, 1, 1, 1, -1, -1, -1]), 2)); sg.setIndex(si);
  const shade = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'precision highp float; varying vec2 v; void main(){ gl_FragColor = vec4(0., 0., 0., .62 * smoothstep(1., .25, length(v))); }' })); shade.frustumCulled = false; shade.renderOrder = -1; mesh.add(shade);
  return { mesh, update(vm, t, still) {
    const on = !!vm.petals && vm.phase !== 'loss' && vm.door.open > .01; if (!on) { mesh.visible = false; t0 = -1; return; } mesh.visible = true; if (t0 < 0) t0 = t; const T = 5.2, u = still ? 1 : clamp(((t - t0 + 2.2) % 9) / T), a = (1 - u) * 5; e.set(.5 * Math.sin(a * 1.9) * (u < 1 ? 1 : 0), 1 + a * 1.3, .7 * Math.sin(a * 2.3 + 1) * (u < 1 ? 1 : .3), 'YXZ'); mesh.setMatrixAt(last, M.compose(P.set(-.12 + .10 * Math.sin(a * 1.6), .006 + 2.15 * (1 - u), -.42 + .05 * Math.cos(a * 1.3)), q.setFromEuler(e), s)); mesh.instanceMatrix.needsUpdate = true; } };
}

// ---- riding alone: her hair comes down out of the ceiling light
export function makeOmen(map) {
  const seeds = [.13, .47, .71, .29, .88, .55, .36, .64, .05], X = [-.33, -.21, -.10, .035, .13, .29, -.27, .21, -.02], Z = [2.06, 2.20, 2.02, 2.12, 2.30, 2.08, 2.34, 2.02, 2.40], W = [.050, .034, .058, .040, .030, .054, .026, .030, .022], U = [.02, .22, .40, .30, .60, .72, .84, .50, .12];
  const geo = plane(1, 1, 18, seeds, (j) => ({ x: X[j], y: 2.31, z: Z[j], w: W[j] * 1.5, h: 1.02 + .16 * Math.sin(j * 2.4), u0: U[j], u1: Math.min(.99, U[j] + .15) }));
  const m = cardMaterial(map, [0, 0, .4, 1], [.013615, .002896, .009247], { T: 2.2, R: 16, C: 2.1 }), mesh = new THREE.Mesh(geo, m); mesh.name = 'omen'; m.depthWrite = true; mesh.renderOrder = 6; mesh.frustumCulled = false; m.uniforms.uSoft.value = .16; m.uniforms.uTop.value = 1; let lamps = null, grow = 0; mesh.onBeforeRender = () => { shine(m, lamps(), 0, 1.75, 1.9, 1); m.uniforms.uAmb.value.multiplyScalar(.1); m.uniforms.uT.value.multiplyScalar(.28); m.uniforms.uC.value.multiplyScalar(.5); };
  return { mesh, bind(f) { lamps = f; }, update(vm, t, dt, still) { const o = vm.phase === 'loss' && vm.loss && vm.loss.cause !== 'alone' ? 0 : clamp(vm.omen || 0); grow = o ? damp(grow, .30 + 1.15 * o, 2.2, dt) : damp(grow, 0, 5, dt); mesh.visible = o > .01 || grow > .06; if (!mesh.visible) return; const u = m.uniforms; u.uGrow.value = grow; u.uTime.value = t * (1 + o * .5); u.uSway.value = still ? .004 : .016 + .055 * o * o; u.uA.value = ramp(grow, .02, .3); } };
}

// ---- five slow lines on the inside of the glass
export function makeScratch() {
  const p = [], uv = [], ix = [], seg = 26; for (let k = 0; k < 5; k++) for (let i = 0; i <= seg; i++) { const u = i / seg, L = [.36, .43, .46, .40, .28][k], x = (k - 2) * .024 + .010 * u * (k - 2) * .5 + .006 * Math.sin(u * 2.2 + k * .4), y = [.05, .015, 0, .02, .07][k] * -1 - L * u, w = .0028 + .0026 * Math.sin(Math.PI * Math.min(1, u * 1.1)); for (const e of [-1, 1]) { p.push(x + e * w + .0004 * Math.sin(u * 60 + k), y, 0); uv.push(e, u, k); } }
  for (let k = 0; k < 5; k++) for (let i = 0; i < seg; i++) { const a = (k * (seg + 1) + i) * 2; ix.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(uv, 3)); g.setIndex(ix);
  const u = { uT: { value: 0 }, uA: { value: 1 }, uL: { value: new THREE.Color(.8, .95, 1) } }, m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: true, side: THREE.DoubleSide, vertexShader: 'attribute vec3 aU; varying vec3 v; void main(){ v = aU; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'precision highp float; varying vec3 v; uniform float uT, uA; uniform vec3 uL; float h(float x){ return fract(sin(x * 91.7) * 4375.5); } void main(){ float t = uT * 1.18 - v.z * .035 - .015 * h(v.z + 2.), r = 1. - pow(1. - clamp(t, 0., 1.), 1.5); if (v.y > r) discard; float tip = exp(-(r - v.y) * 26.) * step(uT, .96), e = smoothstep(1., .35, abs(v.x)); float g = .55 + .45 * h(floor(v.y * 140.) + v.z * 7.); gl_FragColor = vec4(uL * (.62 * g + 1.5 * tip), e * uA * (.80 * g + tip)); }' });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'scratch'; mesh.renderOrder = 8; mesh.frustumCulled = false; let hold = 0;
  return { mesh, update(vm, dt) { const s = vm.scare && vm.scare.kind === 'scratch' ? vm.scare : null; if (s) { hold = 1; u.uT.value = s.t / (s.dur || 2.2); mesh.position.set((s.side || 1) * .265, 1.70, .0405); } else hold = vm.phase === 'travel' ? damp(hold, 0, .5, dt) : 0; mesh.visible = hold > .02; u.uA.value = hold; } };
}
