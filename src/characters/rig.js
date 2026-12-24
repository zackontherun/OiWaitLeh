// A small body: world-aligned bones, two-bone limbs, feet that stay where they are put. One skeleton moves cloth, face and hair.
import { materialsFor } from './skin.js';
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t, ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function makeRig(THREE, kit) {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), X = V(1), Y = V(0, 1), Z = V(0, 0, 1);
  const names = kit.bones.map((b) => b[0]), I = Object.fromEntries(names.map((n, i) => [n, i])), par = kit.bones.map((b) => b[1]), rest = kit.bones.map((b) => V(b[2], b[3], b[4]));
  const bones_ = [], bones = kit.bones.map((b, i) => { const o = new THREE.Bone(); o.name = b[0]; if (par[i] >= 0) { bones_[par[i]].add(o); o.position.copy(rest[i]).sub(rest[par[i]]); } else o.position.copy(rest[i]); bones_.push(o); return o; });
  const mats = materialsFor(THREE, kit), root = new THREE.Group(), mesh = new THREE.SkinnedMesh(kit.body, mats.body), face = new THREE.SkinnedMesh(kit.face, mats.face), hair = new THREE.Mesh(kit.hair, mats.hair), skeleton = new THREE.Skeleton(bones, rest.map((r) => new THREE.Matrix4().makeTranslation(-r.x, -r.y, -r.z)));
  root.add(bones[0], mesh, face); mesh.bind(skeleton, new THREE.Matrix4()); face.bind(skeleton, new THREE.Matrix4()); bones[I.head].add(hair); hair.position.copy(rest[I.head]).negate();
  for (const m of [mesh, face, hair]) { m.castShadow = m !== hair; m.receiveShadow = true; m.frustumCulled = false; } face.morphTargetInfluences = kit.morphs.map(() => 0); hair.morphTargetInfluences = face.morphTargetInfluences; const MI = Object.fromEntries(kit.morphs.map((n, i) => [n, i])); let stretch = 0; const headAt = rest[I.head].clone().sub(rest[I.neck]);
  const W = names.map(Q), P = rest.map((r) => r.clone());                                  // orientation and place of every bone, in the body's own space
  const len = (a, b) => rest[I[a]].distanceTo(rest[I[b]]), t1 = V(), t2 = V(), t3 = V(), t4 = V(), q1 = Q(), q2 = Q(), m1 = new THREE.Matrix4();
  // a hand's own axes at rest: along the fingers, toward the index finger, out of the palm
  const hand = {}; for (const s of 'LR') { const h = rest[I['hand' + s]], a = rest[I['idxa' + s]], b = rest[I['fina' + s]], f = a.clone().add(b).multiplyScalar(0.5).sub(h).normalize(), l = a.clone().sub(b); l.addScaledVector(f, -l.dot(f)).normalize(); const n = V().crossVectors(f, l), th = rest[I['thub' + s]].clone().sub(h); if (n.dot(th) < 0) n.negate(); hand[s] = { f, l, n, curl: V().crossVectors(f, n).normalize(), inv: new THREE.Matrix4().makeBasis(V().crossVectors(f, n), f, n).transpose(), palm: a.clone().add(b).multiplyScalar(0.5).sub(h).length() }; }
  const place = (n) => { const i = I[n], p = par[i]; P[i].copy(rest[i]).sub(rest[p]); if (n === 'head') P[i].y += stretch; P[i].applyQuaternion(W[p]).add(P[p]); return P[i]; };
  const set = (n, q) => { W[I[n]].copy(q); return place(n); };
  const follow = (n) => set(n, W[par[I[n]]]);
  // turn a bone that rests along dir a so that it points along b, keeping the parent's roll
  function aim(out, base, a, b) { t3.copy(a).applyQuaternion(base); q2.setFromUnitVectors(t3, b); out.multiplyQuaternions(q2, base); return out; }
  // two bones from A to target T, bending toward pole
  function limb(A, l1, l2, T, pole, outMid) { t1.copy(T).sub(A); let d = t1.length(); const max = (l1 + l2) * 0.998; if (d > max) { t1.multiplyScalar(max / d); d = max; } if (d < 0.05) d = 0.05; t1.divideScalar(t1.length() || 1); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); t2.copy(pole).addScaledVector(t1, -pole.dot(t1)).normalize(); outMid.copy(A).addScaledVector(t1, x).addScaledVector(t2, h); return t4.copy(A).addScaledVector(t1, d); }
  const r = {
    THREE, root, mesh, face, hair, u: mats.u, bones, setStretch(x) { stretch = x; bones[I.head].position.copy(headAt); bones[I.head].position.y += x; }, morph(n, x) { face.morphTargetInfluences[MI[n]] = x; }, I, W, P, rest, hand, len, place, set, follow, V, Q, X, Y, Z,
    legLen: [len('thighL', 'shinL'), len('shinL', 'footL')], armLen: [len('armL', 'foreL'), len('foreL', 'handL')],
    leg(s, ankle, footQ, pole) { const A = place('thigh' + s), K = r['k' + s], a = r.d['thigh' + s], b = r.d['shin' + s]; const end = limb(A, r.legLen[0], r.legLen[1], ankle, pole, K).clone(); q1.copy(W[I.hips]).slerp(footQ, 0.5); aim(W[I['thigh' + s]], q1, a, t1.copy(K).sub(A).normalize()); place('shin' + s); aim(W[I['shin' + s]], q1, b, t1.copy(end).sub(P[I['shin' + s]]).normalize()); set('foot' + s, footQ); },
    arm(s, wrist, pole) { const A = place('arm' + s), K = r['e' + s], end = limb(A, r.armLen[0], r.armLen[1], wrist, pole, K).clone(); q1.copy(W[I['clav' + s]]); aim(W[I['arm' + s]], q1, r.d['arm' + s], t1.copy(K).sub(A).normalize()); place('fore' + s); aim(W[I['fore' + s]], W[I['arm' + s]], r.d['fore' + s], t1.copy(end).sub(P[I['fore' + s]]).normalize()); place('twist' + s); place('hand' + s); return end; },
    // orientation of a hand whose fingers point along f and whose palm faces n (body space)
    palm(s, f, n, out) { const h = hand[s], ff = t1.copy(f).normalize(), nn = t2.copy(n).addScaledVector(ff, -n.dot(ff)).normalize(); m1.makeBasis(t3.crossVectors(ff, nn), ff, nn).multiply(h.inv); return out.setFromRotationMatrix(m1); },
    fingers(s, a, b, idx, thumb) { const c = hand[s].curl, H = W[I['hand' + s]]; const go = (n, p, ang, ax = c) => { q1.setFromAxisAngle(ax, ang); W[I[n + s]].multiplyQuaternions(W[I[p + s]], q1); place(n + s); }; go('idxa', 'hand', idx ?? a); go('idxb', 'idxa', idx === undefined ? b : idx * 0.7); go('fina', 'hand', a); go('finb', 'fina', b); go('thua', 'hand', thumb * 0.5); go('thub', 'thua', thumb); void H; },
    commit() { for (let i = 0; i < bones.length; i++) { const p = par[i]; if (p < 0) { bones[i].position.copy(P[i]); bones[i].quaternion.copy(W[i]); } else bones[i].quaternion.copy(q1.copy(W[p]).invert().multiply(W[i])); } },
    kL: V(), kR: V(), eL: V(), eR: V(), d: {},
  };
  for (const s of 'LR') { const dir = (a, b) => rest[I[b + s]].clone().sub(rest[I[a + s]]).normalize(); r.d['thigh' + s] = dir('thigh', 'shin'); r.d['shin' + s] = dir('shin', 'foot'); r.d['arm' + s] = dir('arm', 'fore'); r.d['fore' + s] = dir('fore', 'hand'); }
  return r;
}
