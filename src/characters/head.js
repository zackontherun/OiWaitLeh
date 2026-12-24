// One neighbour's head on its own, for a close-up. Same geometry, pictures and shaders as the person in the lift.
// const h = people.headFor('goh'); scene.add(h.group); h.set({ wrong: 0.8 }); h.look(0.1, 0); h.group sits with the point between the eyes at its origin, facing +z, metres.
import { materialsFor, wrongCurve } from './skin.js';
export function makeHead(THREE, kit) {
  const m = materialsFor(THREE, kit), group = new THREE.Group(), pivot = new THREE.Group(), I = {}, at = kit.bones.map((b) => new THREE.Vector3(b[2], b[3], b[4])), bones = kit.bones.map((b, i) => { const o = new THREE.Bone(); I[b[0]] = i; o.position.copy(at[i]); return o; });
  kit.bones.forEach((b, i) => { if (b[1] >= 0) { bones[b[1]].add(bones[i]); bones[i].position.sub(at[b[1]]); } });
  const face = new THREE.SkinnedMesh(kit.face, m.face), hair = new THREE.Mesh(kit.hair, m.hair); pivot.add(bones[0], face); face.bind(new THREE.Skeleton(bones, at.map((r) => new THREE.Matrix4().makeTranslation(-r.x, -r.y, -r.z))), new THREE.Matrix4()); bones[I.head].add(hair); hair.position.copy(at[I.head]).negate();
  face.morphTargetInfluences = hair.morphTargetInfluences = kit.morphs.map(() => 0); face.frustumCulled = hair.frustumCulled = false; const eye = at[I.eyeL].clone().add(at[I.eyeR]).multiplyScalar(0.5); pivot.position.copy(eye).negate(); group.add(pivot); group.name = 'head-' + kit.who; const neckY = bones[I.head].position.y;
  const h = { who: kit.who, group, face, hair, geometry: kit.face, hairGeometry: kit.hair, materials: m, uniforms: m.u, morphs: kit.morphs, bones, bone: (n) => bones[I[n]], eyes: { L: at[I.eyeL].clone().sub(eye), R: at[I.eyeR].clone().sub(eye), r: kit.eyeR },
    // { blink, smile, brows, open, wrong } 0..1 each. wrong also greys the skin, floods the eyes and draws out the neck
    set(o) { kit.morphs.forEach((n, i) => { if (o[n] !== undefined) face.morphTargetInfluences[i] = n === 'wrong' ? wrongCurve(o[n]) : o[n]; }); if (o.wrong !== undefined) { m.u.uWrong.value = o.wrong; bones[I.head].position.y = neckY + 0.045 * o.wrong * o.wrong; } if (o.fill !== undefined) m.u.uFill.value = o.fill; return h; },
    look(yaw, pitch = 0) { bones[I.eyeL].rotation.set(pitch, yaw + 0.042, 0); bones[I.eyeR].rotation.set(pitch, yaw - 0.042, 0); m.u.uAim.value.set(yaw, -pitch); return h; },
    turn(x = 0, y = 0, z = 0) { bones[I.head].rotation.set(x, y, z); return h; }, dispose() { m.face.dispose(); m.hair.dispose(); m.body.dispose(); } };
  return h.look(0, 0);
}
