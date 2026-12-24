// Reads the packed people and things (blender/people*) into three.js geometry. Geometry and pictures are shared by a person and their copy.
const TYPES = { u2: Uint16Array, i2: Int16Array, u1: Uint8Array, i1: Int8Array };
function unpack(buf) { const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n; return { head, get: (arrays) => Object.fromEntries(arrays.map(([k, t, o, len]) => [k, new TYPES[t](buf, base + o, len)])) }; }
function positions(q, lo, hi) { const p = new Float32Array(q.length); for (let i = 0; i < q.length; i++) p[i] = lo[i % 3] + (q[i] / 65535) * (hi[i % 3] - lo[i % 3]); return p; }
function geometry(THREE, a, lo, hi) {
  const g = new THREE.BufferGeometry(), nk = a.normal.length / (a.position.length / 3); g.setAttribute('position', new THREE.BufferAttribute(positions(a.position, lo, hi), 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.normal, nk, true)); g.setAttribute('uv', new THREE.BufferAttribute(a.uv, 2, true)); g.setIndex(new THREE.BufferAttribute(a.index, 1)); return g;
}
const picture = async (THREE, assets, f, srgb) => { const t = new THREE.Texture(await assets(f)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
function skinned(THREE, g, a) { g.setAttribute('skinIndex', new THREE.BufferAttribute(a.skinIndex, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(a.skinWeight, 4, true)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.85, 0), 1.4); return g; }
// morph targets, with the normals they deserve: worked out here, once, from the moved surface
function morphed(THREE, g, a, names, scale, normals) {
  const n = g.attributes.position.count, P = g.attributes.position.array, m = a.morphIndex.length; g.morphAttributes.position = names.map((_, k) => { const d = new Float32Array(n * 3); for (let i = 0; i < m; i++) for (let c = 0; c < 3; c++) d[a.morphIndex[i] * 3 + c] = (a.morph[(k * m + i) * 3 + c] / 32767) * scale; return new THREE.BufferAttribute(d, 3); }); g.morphTargetsRelative = true; if (!normals) return;
  const key = new Map(), weld = new Uint32Array(n); for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`; if (!key.has(k)) key.set(k, i); weld[i] = key.get(k); }
  const ix = g.index.array, face = (d) => { const N = new Float32Array(n * 3), v = (i, c) => P[i * 3 + c] + (d ? d[i * 3 + c] : 0); for (let t = 0; t < ix.length; t += 3) { const [i, j, k] = [ix[t], ix[t + 1], ix[t + 2]], ax = v(j, 0) - v(i, 0), ay = v(j, 1) - v(i, 1), az = v(j, 2) - v(i, 2), bx = v(k, 0) - v(i, 0), by = v(k, 1) - v(i, 1), bz = v(k, 2) - v(i, 2), nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; for (const q of [i, j, k]) { const w = weld[q] * 3; N[w] += nx; N[w + 1] += ny; N[w + 2] += nz; } } for (let i = 0; i < n; i++) { const w = weld[i] * 3; if (weld[i] === i) { const l = Math.hypot(N[w], N[w + 1], N[w + 2]) || 1; N[w] /= l; N[w + 1] /= l; N[w + 2] /= l; } else { N[i * 3] = N[w]; N[i * 3 + 1] = N[w + 1]; N[i * 3 + 2] = N[w + 2]; } } return N; };
  const base = face(null); g.morphAttributes.normal = g.morphAttributes.position.map((p) => { const N = face(p.array); for (let i = 0; i < N.length; i++) N[i] -= base[i]; return new THREE.BufferAttribute(N, 3); });
}
const IRIS = { goh: [.050, .024, .012], rajan: [.036, .017, .009], sim: [.062, .038, .026], nurul: [.044, .020, .010], devi: [.036, .017, .009], jun: [.048, .024, .013], tan: [.046, .024, .014], yati: [.050, .026, .014], her: [.02, .02, .02] };
const FILL = { goh: 0.95, rajan: 1.75, sim: 1.15, nurul: 1.1, devi: 1.55, jun: 1.05, tan: 1.15, yati: 1.25, her: .9 };                      // how much of a face is left in the dark: the same for the eye, not for the meter
// the cards on an upper lip, put away where nobody sees them: Wei Jun is seventeen
function shave(g, h) { const p = g.attributes.position.array, e = h.bones.find((b) => b[0] === 'eyeL'), I = g.index.array, on = (i) => p[i * 3 + 1] < e[3] - .025 && p[i * 3 + 2] > e[4] - .012 && Math.abs(p[i * 3]) < .040; for (let t = 0; t < I.length; t += 3) if (on(I[t]) && on(I[t + 1]) && on(I[t + 2])) I[t + 1] = I[t + 2] = I[t]; }
let hairPic = null;
export async function loadPerson(THREE, assets, who) {
  hairPic = hairPic || picture(THREE, assets, 'people_hair.webp', false); const n = 'people_' + who, [b, hb, map, normalMap, roughnessMap, face, faceN, faceR, hair] = await Promise.all([assets(n + '.bin'), assets(n + '_h.bin'), picture(THREE, assets, n + '.webp', true), picture(THREE, assets, n + '_n.webp'), picture(THREE, assets, n + '_r.webp'), picture(THREE, assets, n + '_h.webp', true), picture(THREE, assets, n + '_hn.webp'), picture(THREE, assets, n + '_hr.webp'), hairPic]);
  const B = unpack(b), H = unpack(hb), a = B.get(B.head.arrays), body = skinned(THREE, geometry(THREE, a, B.head.lo, B.head.hi), a), h = H.head, fa = H.get(h.face.arrays), ha = H.get(h.hair.arrays), fg = skinned(THREE, geometry(THREE, fa, h.lo, h.hi), fa), hg = geometry(THREE, ha, h.lo, h.hi); if (who === 'jun') shave(hg, h);
  fg.setAttribute('eye', new THREE.BufferAttribute(fa.eye, 4)); hg.setAttribute('color', new THREE.BufferAttribute(ha.color, 4, true)); morphed(THREE, fg, fa, h.morphs, h.morphScale, true); morphed(THREE, hg, ha, h.morphs, h.morphScale, false); hg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 0.6);
  return { who, body, face: fg, hair: hg, headBone: h.head, bones: h.bones, morphs: h.morphs, iris: IRIS[who], fill: FILL[who], eyeR: h.eyeR, tex: { map, normalMap, roughnessMap, face, faceN, faceR, hair } };
}
export async function loadThings(THREE, assets) {
  const [buf, map, normalMap, roughnessMap] = await Promise.all([assets('people_things.bin'), picture(THREE, assets, 'people_things.webp', true), picture(THREE, assets, 'people_things_n.webp'), picture(THREE, assets, 'people_things_r.webp')]), { head, get } = unpack(buf), out = { material: new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, roughness: 1, metalness: 0, side: THREE.DoubleSide }) };
  for (const e of head.groups) out[e.name] = geometry(THREE, get(e.arrays), e.lo, e.hi);
  return out;
}
