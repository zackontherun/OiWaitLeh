// Soft contact shadows under shoes and wheels. One instanced quad, multiplied on to the picture; feet are read from the bones, so a lifted foot lets go of its shadow.
import * as THREE from 'three';
import { PLAN } from '../../shared/plan.js';
const N = 26, st = PLAN.stairs, TREAD = (st.zFoot - st.zTop) / st.steps, RISE = st.rise / st.steps;
export function createBlobs() {
  const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'attribute float aK; varying vec2 vQ; varying float vK; void main(){ vQ = position.xz; vK = aK; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: 'precision highp float; varying vec2 vQ; varying float vK; void main(){ float d = dot(vQ, vQ); float a = (.80 * exp(-d * 9.) + .34 * exp(-d * 3.2)) * smoothstep(1., .55, d); gl_FragColor = vec4(vec3(1. - min(.94, a * vK)), 1.); }' });
  const k = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); k.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aK', k);
  const mesh = new THREE.InstancedMesh(g, m, N); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), H = new THREE.Vector3(), known = new WeakMap(); let n = 0;
  const put = (x, y, z, yaw, along, across, w) => { if (n >= N || w < .02) return; M.compose(P.set(x, y + .006, z), Q.setFromAxisAngle(Y, yaw), S.set(across, 1, along)); mesh.setMatrixAt(n, M); k.array[n] = Math.min(1.1, w); n++; };
  const ground = (stairs, z) => stairs && z < st.zFoot ? Math.min(st.steps, Math.floor((st.zFoot - z) / TREAD) + 1) * RISE : 0;
  function bones(people, id) { const o = people.group.children.find((c) => c.name === id); if (!o) return null; let b = known.get(o); if (!b) { b = {}; o.traverse((c) => { if (c.isBone && /^(foot|toe)[LR]$/.test(c.name)) b[c.name] = c; }); known.set(o, b); } return o.visible && b.footL && b.footR ? b : null; }
  return { mesh, update(vm, people, headAt, itemAt) {
    n = 0;
    for (const p of vm.people) {
      if (p.phase === 'gone') continue; const h = headAt(p.id, H); if (!h) continue; const stairs = p.path === 'stairs' && ['approach', 'wait', 'blocked'].includes(p.phase), b = bones(people, p.id);
      if (b) for (const s of 'LR') { A.setFromMatrixPosition(b['foot' + s].matrixWorld); if (b['toe' + s]) B.setFromMatrixPosition(b['toe' + s].matrixWorld); else B.copy(A); if (!(Math.abs(A.x) + Math.abs(A.z) > 0)) continue; const y = ground(stairs, A.z), dx = B.x - A.x, dz = B.z - A.z, lift = Math.max(0, Math.min(A.y - .10, B.y - .03) - y); put(A.x + dx * .55, y, A.z + dz * .55, Math.atan2(dx, dz), .30, .20, 1 - lift / .12); }
      else put(h.x, ground(stairs, h.z), h.z, 0, .34, .34, .8);
      if (p.who === 'nurul') continue; const i = itemAt(p.id, H); if (i) { const y = ground(stairs, i.z), cart = p.who !== 'rajan'; put(i.x, y, i.z, 0, cart ? .40 : .20, cart ? .40 : .20, cart ? .95 : p.phase === 'aboard' ? .9 : .25); }
    }
    mesh.count = n; mesh.visible = n > 0; mesh.instanceMatrix.needsUpdate = k.needsUpdate = true; } };
}
