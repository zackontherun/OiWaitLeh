// Fingers. One long finger, instanced, bent in the vertex shader at three joints: a hand is one draw call.
import * as THREE from 'three';
import { noise3, clamp, ramp, ease, lerp } from './kit.js';
const JOINT = [.13, .52, .78];                              // where it bends, as parts of its length. It hangs down -y and curls toward +z
export function makeFingers(count, { r = .0088 } = {}) {
  const N = 14, M = 44, p = [], c = [], ix = [], n3 = noise3(5), kn = (u, a, w) => Math.exp(-(((u - a) / w) ** 2));
  for (let i = 0; i <= M; i++) { const u = i / M; for (let j = 0; j <= N; j++) {
    const a = j / N * Math.PI * 2, front = Math.cos(a), nail = u > .90 ? (u - .90) / .10 : 0; let R = r * (1.14 - .44 * u + .24 * kn(u, JOINT[1], .045) + .20 * kn(u, JOINT[2], .035) + .16 * kn(u, .13, .05) + .10 * kn(u, .90, .04)); R *= 1 - .10 * kn(u, .33, .10) - .10 * kn(u, .65, .07);
    R += r * .10 * Math.max(0, front) * Math.cos(u * 3) * (1 - u); R *= u > .985 ? .12 : 1; const nx = nail ? 1 - .72 * nail ** 1.5 : 1, nz = nail ? .50 - .25 * nail : 1; const x = Math.sin(a) * R * nx, z = front * R * nz + (nail ? .003 * nail : 0);
    p.push(x, -u, z); const w = n3(Math.sin(a) * 3 + 7, u * 46, front * 3), crease = .55 * (kn(u, JOINT[1], .012) + kn(u, JOINT[2], .010) + kn(u, JOINT[1] + .03, .006)) * Math.max(0, front), t = (.86 + .16 * w) * (1 - crease) * (1 - .35 * (1 - front) * .5) * (1 - .45 * ramp(u, .72, .93)) * (nail ? .62 - .2 * nail : 1); c.push(t, t * lerp(.98, .90, ramp(u, .7, 1)), t * lerp(.93, .84, ramp(u, .7, 1))); } }
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j; ix.push(a, a + 1, a + N + 1, a + 1, a + N + 2, a + N + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
  const curl = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4); g.setAttribute('aCurl', curl); const side = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2); g.setAttribute('aSide', side);                                    // three angles, length in metres
  const mat = new THREE.MeshStandardMaterial({ color: 0x9a958a, vertexColors: true, roughness: .58 }); mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aCurl; attribute vec2 aSide; const vec3 JO = vec3(${JOINT.map((x) => x.toFixed(3)).join(', ')});
void lean(inout vec3 q, inout vec3 n, float s, float j, float ang, float w){ float a = ang * smoothstep(j - w, j + w, s), c = cos(a), k = sin(a); vec3 d = q - vec3(0., -j * aCurl.w, 0.); q = vec3(d.x * c - d.y * k, d.x * k + d.y * c, d.z) + vec3(0., -j * aCurl.w, 0.); n = vec3(n.x * c - n.y * k, n.x * k + n.y * c, n.z); }
void bend(inout vec3 q, inout vec3 n, float s, float j, float ang, float w){ float a = ang * smoothstep(j - w, j + w, s), c = cos(a), k = sin(a); vec3 d = q - vec3(0., -j * aCurl.w, 0.); q = vec3(d.x, d.y * c + d.z * k, -d.y * k + d.z * c) + vec3(0., -j * aCurl.w, 0.); n = vec3(n.x, n.y * c + n.z * k, -n.y * k + n.z * c); }`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(vec3(normal.x, normal.y / max(aCurl.w, .05), normal.z)); vec3 qF = vec3(position.x, position.y * aCurl.w, position.z); { float s = -position.y; bend(qF, objectNormal, s, JO.z, aCurl.z, .04); lean(qF, objectNormal, s, JO.z, aSide.y, .035); bend(qF, objectNormal, s, JO.y, aCurl.y, .05); lean(qF, objectNormal, s, JO.y, aSide.x, .04); bend(qF, objectNormal, s, JO.x, aCurl.x, .06); }')
      .replace('#include <begin_vertex>', 'vec3 transformed = qF;'); };
  const mesh = new THREE.InstancedMesh(g, mat, count); mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true; const M4 = new THREE.Matrix4();
  return { mesh, mat, set(i, m, a, b, c_, len, s1 = 0, s2 = 0) { side.setXY(i, s1, s2); mesh.setMatrixAt(i, m); curl.setXYZW(i, a, b, c_, len); }, done() { mesh.instanceMatrix.needsUpdate = true; curl.needsUpdate = side.needsUpdate = true; }, M4 };
}
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), B = new THREE.Matrix4();
export const basis = (x, y, z, at) => B.makeBasis(X.set(...x), Y.set(...y), Z.set(...z)).setPosition(...at);
// Round the edge of the closing leaf. They come out of the gap, one after another, lie down along the steel, and are pulled back as it shuts
export function makeGrip() {
  const F = makeFingers(5, { r: .0178 }), LEN = [.30, .40, .43, .39, .29], Yy = [.118, .058, 0, -.058, -.122], FAN = [.78, .52, .30, .08, -.34], ARCH = [[-.62, -.42], [-.66, -.40], [-.58, -.46], [-.50, -.38], [.30, .22]], state = { u: 0 }; F.mesh.name = 'grip'; const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uA: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'precision highp float; varying vec2 v; uniform float uA; void main(){ gl_FragColor = vec4(0., 0., 0., uA * smoothstep(1., .1, length(v))); }' })); shade.frustumCulled = false; shade.renderOrder = -1; F.mesh.add(shade);
  return { mesh: F.mesh, update(vm, t, soft) {
    const s = vm.scare && vm.scare.kind === 'fingers' ? vm.scare : null, open = vm.door.open; F.mesh.visible = !!s && open > .012; if (!F.mesh.visible) return; const side = s.side || 1, edge = side * open * .575, u = clamp((.35 - open) / .33); state.u = u; F.mat.color.setHex(s.who === 'tall' ? 0xe4e4d6 : 0xf4e9d8);
    const leave = ramp(u, .74, .99); for (let i = 0; i < 5; i++) { const k = [3, 1, 0, 2, 4][i] * .045, come = ramp(u, k, k + .26) * (1 - leave * (1 - .0 * i)), tap = Math.max(0, Math.sin(clamp((u - .46 - k * .6) / .10) * Math.PI)) * .16, press = ramp(u, .3, .55);
      // local -y leaves the landing toward us, then bends round the edge: local z = along the leaf
      const cf = Math.cos(FAN[i] * press), sf = Math.sin(FAN[i] * press), m = basis([-sf * side, cf * side, 0].map((q) => q * 1), [0, 0, -1], [side * cf, sf, 0], [edge - side * (.010 + .004 * (i % 2)), 1.27 + Yy[i] * (1 + .10 * press), lerp(-.32, -.012, come)]);
      F.set(i, m, lerp(.15, 1.50, ramp(u, k + .08, k + .34)) * (1 - .45 * leave), lerp(.55, .16, press) + tap * .8, lerp(.6, -.05, press) + .10 * Math.sin(i * 2.1) + tap, LEN[i], -side * ARCH[i][0] * press * -1, -side * ARCH[i][1] * press * -1); }
    const lie = ramp(u, .16, .4) * (1 - leave); shade.scale.set(.50, .44, 1); shade.position.set(edge + side * .17, 1.235, .0365); shade.material.uniforms.uA.value = .62 * lie; F.done(); } };
}
