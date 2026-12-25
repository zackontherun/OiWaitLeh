// The picture. Projects the path traced set on to light geometry, lights the people to match, and runs the cabin: doors, shaft, indicator, panel, water.
import * as THREE from 'three';
import { PLAN, pathAt } from '../shared/plan.js';
import { VERT, LANDING, CABIN, SHAFT, FRONT, LED, PANEL, SHADE, FLAT, PRESSED } from './scene/shaders.js';
import { LOOK, SCALE, light, bits } from './scene/look.js';
import { createPost } from './scene/post.js';
import { plan, GAP } from './scene/layout.js';
import { createLights } from './scene/lights.js';
import { createBlobs } from './scene/blobs.js';
import { createAttack } from './ghosts/attack.js';
import { createGovernor } from './scene/quality.js';
import { createCctv } from './scene/cctv.js';
import { makeYou } from './characters/you.js';

const FR = { land: [.112, -.252, .126], cab: [.34, -.44, .46], title: [.34, -.52, .50], level1: [.20, -.29, .24], front: [.40, -.50, .50] };
const V3 = (a) => new THREE.Vector3(...a), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
let settle = false; const follow = (a, b, k, dt) => settle ? b : a + (b - a) * (1 - Math.exp(-k * dt));

const NONE = { group: null, overlay: null, overlayCamera: null, update() {}, glass: () => null }, MISSING = 'Some of its pictures did not arrive. Check the connection and open it again.';

export async function createScene({ canvas, assets, createPeople, createGhosts, reduced = false, soft = false }) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
  R.outputColorSpace = THREE.LinearSRGBColorSpace; R.toneMapping = THREE.NoToneMapping; R.autoClear = false; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.info.autoReset = false; R.setClearColor(0x000000, 1);
  const post = createPost(R), hush = { reduced, soft }, flags = { refl: true, warm: false }; let lost = false;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; }); canvas.addEventListener('webglcontextrestored', () => { lost = false; flags.warm = false; resized = true; });

  // ---- pictures
  const get = async (n) => { try { return await assets('set/' + n); } catch { throw Object.assign(new Error(MISSING), { line: true }); } };
  const load = async (n, linear) => { const t = new THREE.Texture(await get(n + '.webp')); t.colorSpace = linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
  const STO = [19, 16, 13, 10, 7, 4], P = {}, jobs = []; const want = (k, n, lin) => jobs.push(load(n, lin).then((t) => { P[k] = t; }));
  for (const s of STO) for (const k of 'TRWC') want(k + s, `l${s}_${k}`); want('N', 'l_N'); want('S7', 'l7_S');
  want('S', 'l_S'); want('wet', 'l_wet', true); want('K', 'cab_K'); want('KS', 'cab_S'); want('title', 'title'); want('V1', 'level1_V'); want('C1', 'level1_C'); want('FA', 'front_A'); want('FB', 'front_B'); want('PK', 'panel_K'); want('PL', 'panel_L');
  let geo; jobs.push(get('geo.bin').then((b) => { geo = b; })); await Promise.all(jobs);

  // ---- geometry in millimetres
  const hl = new DataView(geo).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(geo, 4, hl))), pos = new Int16Array(geo, 4 + hl, head.v * 3), idx = new Uint16Array(geo, 4 + hl + Math.ceil(head.v * 6 / 4) * 4, head.i);
  const shape = (n) => { const [vo, vn, io, inn] = head.groups[n], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos.slice(vo * 3, (vo + vn) * 3), 3)); g.setIndex(new THREE.BufferAttribute(idx.slice(io, io + inn), 1)); return g; };
  const rects = (list) => { const p = [], ix = []; for (const [a, b, c, d] of list) { const i = p.length / 3; p.push(...a, ...b, ...c, ...d); ix.push(i, i + 1, i + 2, i, i + 2, i + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
  const rz = (x0, x1, y0, y1, z) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]];

  // ---- shared uniforms
  const U = { uTime: { value: 0 }, uOpen: { value: 0 }, uReduced: { value: reduced ? 1 : 0 }, uPeople: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) }, uBody: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) }, uCount: { value: 0 } };
  const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 0 });
  const mat = (fragmentShader, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms: { ...U, uSlide: { value: new THREE.Vector3() }, ...u }, side: THREE.DoubleSide, ...o });
  const col = () => ({ value: new THREE.Vector3() }), val = (value) => ({ value });
  const landU = () => ({ uFr: val(V3(FR.land)), tT: val(black), tR: val(black), tW: val(black), tN: val(P.N), tS: val(P.S), tC: val(black), tWet: val(P.wet), tRefl: val(rt.texture), kT: col(), kR: col(), kW: col(), kN: col(), kS: col(), kC: col(), uScale: val(new THREE.Vector4(...SCALE)), uRefl: val(0), uDrip: val(new THREE.Vector4(0, 0, -1, 0)), uSwayA: val(new THREE.Vector4(9, 9, 9, 9)), uSwayB: val(new THREE.Vector4(9, 9, 9, 9)), uRes: val(new THREE.Vector2()), LT: val(new THREE.Vector3(.15, 2.5, -1.35)), LR: val(new THREE.Vector3(.4, 2.45, -5.1)), uStair: val(1) });
  const land = mat(LANDING, landU()), lvl = mat(LANDING, landU()); lvl.uniforms.uFr.value.set(...FR.level1); lvl.uniforms.tT.value = P.V1; lvl.uniforms.tS.value = lvl.uniforms.tN.value = black; lvl.uniforms.tC.value = P.C1; lvl.uniforms.tWet.value = black; lvl.uniforms.LT.value.set(0, 2.9, -2.2);
  const cabU = (door) => ({ uFr: val(V3(FR.cab)), tK: val(P.K), tS: val(P.KS), tTitle: val(P.title), tRefl: val(rt.texture), kK: col(), kS: col(), uTitleFr: val(V3(FR.title)), uTitle: val(0), uRed: val(.02), uDoor: val(door), uDoorRefl: val(0), uStrip: val(0), uStripY: val(0), uEdge: val(0), uRing: col(), uRedWide: col(), uGlass: val(.5) });
  const cab = mat(CABIN, cabU(0)), doorL = mat(CABIN, cabU(1)), doorR = mat(CABIN, cabU(1)), see = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }, glassL = mat(CABIN, cabU(2), see), glassR = mat(CABIN, cabU(2), see);
  const pressed = mat(PRESSED, { tG: val(black), uGuv: val(new THREE.Vector4(0, 0, 1, 1)), uGpos: val(new THREE.Vector4(0, 1.3, 1, 1)), uGdark: val(0), uGoff: val(0), uGwin: val(0), uGlow: col() }, see);
  const shaft = mat(SHAFT, { uFr: val(V3(FR.land)), uY: val(0), uLightK: val(1), uTint: val(V3([.72, 1, .84])) });

  // ---- worlds: set first, then people, then glass; one depth buffer
  const setS = new THREE.Scene(), pplS = new THREE.Scene(), overS = new THREE.Scene(), hudS = new THREE.Scene(), endS = new THREE.Scene();
  const mm = (g, m, s = setS) => { const o = new THREE.Mesh(g, m); o.scale.setScalar(.001); o.frustumCulled = false; s.add(o); return o; };
  const mLand = mm(shape('arch'), land), props = {}; for (const s of STO) if (head.groups['p' + s]) props[s] = mm(shape('p' + s), land);
  const mLvl = mm(shape('level1'), lvl), mCab = mm(shape('cab'), cab);
  const add = (s, g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; s.add(o); return o; };
  const leaf = (s) => rects([[0, s * .185], [s * .345, s * .60]].map(([a, b]) => rz(a, b, .012, 2.10, .035)).concat([rz(s * .185, s * .345, .012, .86, .035), rz(s * .185, s * .345, 1.80, 2.10, .035)]));
  add(setS, leaf(-1), doorL); add(setS, leaf(1), doorR); const mShaft = add(setS, rects([rz(-.6, .6, 0, 2.12, -.09)]), shaft);
  const mPressed = add(overS, rects([rz(-.351, -.179, .852, 1.808, .027), rz(.179, .351, .852, 1.808, .027)]), pressed); mPressed.renderOrder = -1; mPressed.visible = false; add(overS, rects([rz(-.351, -.179, .852, 1.808, .030)]), glassL); add(overS, rects([rz(.179, .351, .852, 1.808, .030)]), glassR);
  const lamps = new THREE.DataTexture(bits('19', 'd'), 20, 9, THREE.RedFormat); lamps.needsUpdate = true; lamps.minFilter = lamps.magFilter = THREE.NearestFilter; lamps.unpackAlignment = 1;
  const led = new THREE.ShaderMaterial({ vertexShader: FLAT, fragmentShader: LED, uniforms: { tBits: val(lamps), uOn: val(1) } }); const mLed = add(setS, new THREE.PlaneGeometry(.47, .2115), led); mLed.position.set(0, 2.30, .1315);
  const dropM = new THREE.MeshBasicMaterial({ color: new THREE.Color(.34, .40, .36), transparent: true, opacity: .8 }), drop = add(setS, new THREE.PlaneGeometry(.0045, .07), dropM);
  const front = mat(FRONT, { uFr: val(V3(FR.front)), tA: val(P.FA), tB: val(P.FB), uK: val(new THREE.Vector3(.86, .86, .86)), uGo: val(1) }); front.uniforms.uOpen = val(1);
  add(endS, rects([rz(-6, 6, 0, 2.95, 0), [[-6, 0, 0], [6, 0, 0], [6, 0, 5.8], [-6, 0, 5.8]], [[-6, 2.95, 0], [6, 2.95, 0], [6, 2.95, 5.8], [-6, 2.95, 5.8]]]), front);
  const fled = new THREE.Mesh(new THREE.PlaneGeometry(.17, .0765), led); fled.position.set(-.70, 2.365, .02); endS.add(fled);

  // ---- the control panel, in pixels
  const hudC = new THREE.OrthographicCamera(0, 1, 1, 0, -10, 10), panelM = new THREE.ShaderMaterial({ vertexShader: FLAT, fragmentShader: PANEL, ...see, uniforms: { tK: val(P.PK), tL: val(P.PL), uRed: val(0), uLit: val(0), uDown: val(0), uFade: val(1), kK: col() }, depthTest: false, depthWrite: false }), shadeM = new THREE.ShaderMaterial({ vertexShader: FLAT, fragmentShader: SHADE, uniforms: { uA: val(.9) }, ...see, depthTest: false });
  const underM = new THREE.MeshBasicMaterial({ color: 0x010101, depthTest: false, depthWrite: false }), under = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), underM), shadeQ = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadeM), panelQ = new THREE.Mesh(new THREE.PlaneGeometry(1.04, .56), panelM); under.renderOrder = 0; shadeQ.renderOrder = 1; panelQ.renderOrder = 2; hudS.add(under, shadeQ, panelQ);

  // ---- lights for the people
  const root = new THREE.Group(); pplS.add(root); const lights = createLights(root, pplS), blobs = createBlobs(); pplS.add(blobs.mesh);
  const people = createPeople({ THREE, assets, parent: root }); if (people.ready) await people.ready;
  const ghosts = createGhosts ? { ...NONE, ...await createGhosts({ THREE, assets, people }) } : NONE; if (ghosts.group) root.add(ghosts.group);
  const attack = createAttack({ THREE, people }); let A = attack.out;
  const cctv = createCctv(R, setS), me = makeYou(THREE); me.group.visible = false; root.add(me.group);

  // ---- camera: an off-axis frustum in CSS pixels, so the lens can slide and zoom without tilting
  const cam = new THREE.PerspectiveCamera(); cam.matrixAutoUpdate = true; const view = { s: 133, get f() { return this.s * this.z; }, cx: 195, cy: 400, x: 0, y: 1.42, z: 6 }; let L = plan(390, 844, {}), dpr = 1, resized = false, level = { k: 1, shadow: 1024, refl: true };
  function aim() { const n = A.on ? .06 : .3, v = view; cam.position.set(v.x, v.y, v.z); cam.rotation.z = A.roll; cam.projectionMatrix.makePerspective(-v.cx / v.f * n, (L.W - v.cx) / v.f * n, v.cy / v.f * n, -(L.H - v.cy) / v.f * n, n, 60); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld(); }
  cam.updateProjectionMatrix = () => {};
  const toPx = (p) => { const d = view.z - p.z; return { x: view.cx + (p.x - view.x) / d * view.f, y: view.cy - (p.y - view.y) / d * view.f }; };
  const tmp = new THREE.Vector3(), headAt = (id, out) => { const h = people.headOf(id); if (!h) return null; return h.isObject3D ? h.getWorldPosition(out) : out.copy(h); }, itemAt = (id, out) => { const h = people.itemOf && people.itemOf(id); if (!h) return null; return h.isObject3D ? h.getWorldPosition(out) : h.isVector3 ? out.copy(h) : null; };
  // the canvas is sized once per turn of the phone; the picture behind it may shrink by a fifth, always just before it is drawn again
  function buffers() { const k = Math.min(dpr, 2), w = Math.round(L.W * k), h = Math.round(L.H * k); if (canvas.width !== w || canvas.height !== h) { R.setPixelRatio(1); R.setSize(w, h, false); } canvas.style.width = L.W + 'px'; canvas.style.height = L.H + 'px'; const pw = Math.round(w * level.k), ph = Math.round(h * level.k); post.size(pw, ph, k); rt.setSize(Math.max(64, pw / 3 | 0), Math.max(64, ph / 3 | 0)); lights.size(level.shadow); resized = false; }
  const governor = createGovernor((l) => { level = l; resized = true; });

  // ---- state that belongs to the eye, not the game
  const st = { t: 0, open: 0, shaftV: 0, shaftY: 0, storey: 0, press: 0, lit: 0, k: 1, cold: 0, title: 1, dripT: 0, panel: 1, fade: 1, shot: '', text: '', cut: 0, end: 0, slam: 9, wasSlam: false, sick: 0, cd: 0 };
  function pictures(s) { if (st.storey === s) return; st.storey = s; if (s === 1) return; const u = land.uniforms; for (const k of 'TRWC') u['t' + k].value = P[k + s]; u.tS.value = P['S' + s] || P.S; for (const n of STO) if (props[n]) props[n].visible = n === s; const k = LOOK[s].sway; u.uSwayA.value.set(...(k ? k[0] : [9, 9, 9, 9])); u.uSwayB.value.set(9, 9, 9, 9); }
  pictures(19);

  function shadows(vm) {                                 // feet, heights and girths for the soft shadows on the floor
    let n = 0; const put = (x, y, z, h, r, w, side) => { if (n < 10 && w > .01) { U.uPeople.value[n].set(x, y, z, h); U.uBody.value[n].set(r, w, side, 0); n++; } };
    for (const p of vm.people) { if (p.phase === 'gone') continue; const h = headAt(p.id, tmp); if (!h || !isFinite(h.x)) continue; const out = p.phase === 'approach' || p.phase === 'wait' || p.phase === 'blocked', y = out && p.path === 'stairs' ? pathAt('stairs', p.d).y : 0, side = h.z < 0 ? -1 : 1; put(h.x, y, h.z, Math.max(1.2, h.y + .1 - y), .19, 1, side); const it = itemAt(p.id, tmp); if (it && isFinite(it.x)) put(it.x, y, it.z, .85, .13, .9, it.z < 0 ? -1 : 1); }
    U.uCount.value = n;
  }
  const v = (o, a, k = 1) => o.value.set(a[0] * k, a[1] * k, a[2] * k);

  // ---- what the lights of the cabin do when something has got in. t seconds since the loss
  const OUT_COPY = 3.05, OUT_GHOST = .03, BACK = 3.2;
  function fall(vm, shot, shotT) {
    if (vm.phase !== 'loss' || shot === 'evidence') return { on: false, t: 0, sag: 0, black: 0 };
    const l = vm.loss || {}, t = Math.max(Number.isFinite(l.t) ? l.t : vm.phaseT || 0, shotT > 50 ? 99 : 0), copy = !l.cause || l.cause === 'copy', slow = hush.soft || hush.reduced;
    return { on: true, t, copy, sag: copy ? ease((t - .6) / 2.1) : 0, black: ease((t - (copy ? OUT_COPY : OUT_GHOST)) / (slow ? .6 : .08)) * (copy ? 1 : 1 - ease((t - BACK) / 1.1)) };      // after a ghost a little light comes back, and they are all looking at you
  }
  // everybody else turns to the second one, then to you; both come through. Lent to the view for one frame only: the engine's own numbers are put back.
  const lent = [];
  function lend(vm, f) {
    lent.length = 0; if (!f.on || !f.copy) return; const l = vm.loss || {};
    for (const p of vm.people) { if (p.phase === 'gone') continue; lent.push(p, p.look, p.wrong); const own = p.id === l.idIn || p.id === l.idOut; if (!own && f.t > 2.35) p.look = 'you'; else if (!own && !p.look && f.t > 1.4) p.look = l.idOut || 'door'; if (own) p.wrong = Math.max(p.wrong || 0, ease((f.t - 2.3) / .7)); }
  }
  const giveBack = () => { for (let i = 0; i < lent.length; i += 3) { lent[i].look = lent[i + 1]; lent[i].wrong = lent[i + 2]; } };
  const shown = (s) => !!s && s.visible !== false && s.children.some((c) => c.visible);

  function atGlass(vm, moving, open, cK) {                 // whoever is pressed to, or standing behind, the glass
    const g = open < .04 && ghosts.glass ? ghosts.glass(vm) : null, u = pressed.uniforms; mPressed.visible = !!(g && g.texture); const dim = mPressed.visible ? .24 : .5; glassL.uniforms.uGlass.value = glassR.uniforms.uGlass.value = dim; if (!mPressed.visible) return;
    const sc = vm.scare || {}, w = g.uv, im = g.texture.image || {}, follows = sc.kind === 'follow'; u.tG.value = g.texture; if (Array.isArray(w)) u.uGuv.value.set(...w); else if (w && w.isVector4) u.uGuv.value.copy(w); else u.uGuv.value.set(0, 0, 1, 1);
    const q = u.uGuv.value, asp = g.aspect || Math.abs((im.width || 1) * (q.z - q.x)) / Math.max(1, Math.abs((im.height || 1) * (q.w - q.y))), h = g.scale || 1; u.uGpos.value.set(g.x || 0, g.y ?? 1.35, h, h * asp); u.uGdark.value = clamp(g.dark || 0);
    let off = 0; if (follows && moving && !hush.reduced) { off = -(((shaft.uniforms.uY.value % 3) + 3) % 3); if (off < -1.5) off += 3; } u.uGoff.value = off; u.uGwin.value = follows && !hush.reduced ? 1 : 0; const p = vm.hush ? 2.1 : follows ? .85 : .55; u.uGlow.value.set(p * (.5 + .5 * cK[0]), p * (.55 + .45 * cK[1]), p * (.5 + .4 * cK[2]));
  }

  function render(vm, dt, { shot = 'ride', shotT = 0, focus = null } = {}) {
    if (lost) return; if (!(dt >= 0)) dt = 0; if (resized) buffers(); st.t += dt; const t = st.t, still = hush.reduced; U.uTime.value = t % 1000; const first = st.shot === ''; if (st.shot !== shot) { st.shot = shot; st.cut = 0; }
    st.cut += dt; A = shot === 'ride' || shot === 'loss' ? attack.update(vm, dt, { still, soft: hush.soft, view: { z: view.z, x: (L.W / 2 - view.cx) / view.f, y: (view.cy - L.H * .40) / view.f } }) : attack.update({ people: [] }, dt); const open = Math.max(clamp(vm.door.open), A.gap), f = fall(vm, shot, shotT), inLoss = f.on, lit = (1 - f.black) * (1 - A.black);
    const lvl1 = vm.storey === 1 && vm.phase !== 'loss' || shot === 'level1' || shot === 'epilogue', moving = (vm.phase === 'travel' || (inLoss && open <= 0)) && shot !== 'evidence', play = shot === 'ride' || inLoss;
    // which landing is behind the doors
    if (!moving || open > 0) pictures(lvl1 ? 1 : LOOK[vm.storey] ? vm.storey : st.storey || 19);
    mLand.visible = !lvl1 && !moving; for (const n of STO) if (props[n]) props[n].visible = mLand.visible && n === st.storey; mLvl.visible = lvl1 && !moving; mShaft.visible = moving;
    // cabin light: breathes a little under way, sags and goes cold when the wrong one is in, sags green when she is above it, fails altogether on the later nights
    // the tubes are failing: worse with every floor and every night, worst between floors, and they sink when there is somebody in the glass
    const down = clamp((19 - (vm.storey || 19)) / 18), gloom = play && !lvl1 && !inLoss ? mix(moving ? .60 : .80, moving ? .34 : .56, clamp(down * .75 + ((vm.night || 1) - 1) * .07)) * (1 - A.sag) : 1;
    const omen = clamp(vm.omen || 0), breathe = still ? 1 : 1 + (moving ? .035 : .012) * Math.sin(t * 1.9) * Math.sin(t * .71) - omen * .10 * (.5 + .5 * Math.sin(t * 2.3)); st.k = first ? 1 : follow(st.k, (vm.dark ? .80 : 1) * gloom * [1, .72, .54][Math.min(2, vm.worn || 0)] * mix(1, .30, f.sag) * mix(1, .46, omen), 6, dt); st.cold = follow(st.cold, inLoss ? f.sag : 0, 5, dt); st.cd = first ? vm.cabinDark || 0 : follow(st.cd, vm.cabinDark || 0, 14, dt);
    const kK = st.k * breathe * (1 - .985 * st.cd) * lit * A.lights, cK = [mix(1, .72, st.cold) * mix(1, .80, omen) * kK, mix(1, .92, st.cold) * kK, mix(1, 1.06, st.cold) * mix(1, .66, omen) * kK];
    const deep = lvl1 ? 0 : (19 - st.storey) / 18, sick = play ? clamp(((vm.night || 1) - 1) * .10 + (vm.unease || 0) * .5 + deep * .20 + omen * .22, 0, .9) : 0; st.sick = first ? sick : follow(st.sick, sick, 1.2, dt);
    const title = shot === 'title' ? 1 : 0; st.title = first ? title : title ? 1 : follow(st.title, 0, still ? 20 : 3.4, dt); if (st.title < .004) st.title = 0;
    // shaft
    if (moving) { const up = inLoss; if (up) { st.shaftV = follow(st.shaftV, 3.4 + clamp(f.t - 3, 0, 6) * .5, 1.2, dt); st.shaftY += st.shaftV * dt; shaft.uniforms.uY.value = st.shaftY; } else { const n = 3, u = vm.travel; shaft.uniforms.uY.value = -ease(u) * 3 * n + 3 * n; st.shaftV = 6 * u * (1 - u) * 3 * n / 4.1; st.shaftY = 0; } } else st.shaftV = 0;
    shaft.uniforms.uLightK.value = (inLoss ? .55 : 1) * lit; if (inLoss) shaft.uniforms.uTint.value.set(.55, .85, 1); else shaft.uniforms.uTint.value.set(.72, 1, .84);
    const sy = moving ? 1.33 - ((shaft.uniforms.uY.value % 3) + 3) % 3 : 9, stripY = sy < -1.5 ? sy + 3 : sy, strip = moving && !still ? clamp(st.shaftV * .6) * lit : 0;
    // landing: the tubes sink and come back; the light from somebody's flat does not
    const k = light(st.storey, vm.dark, t, still, vm.night), lu = lvl1 ? lvl.uniforms : land.uniforms, look = LOOK[st.storey] || LOOK[1], dip = clamp(vm.dip || 0); U.uOpen.value = open;
    for (const [n, d] of [['T', .975], ['S', .94], ['R', .955], ['W', .30], ['N', 0]]) for (let i = 0; i < 3; i++) k[n][i] *= (1 - d * dip) * lit;
    if (lvl1) { v(lu.kT, [1, 1, 1], 1.4 / SCALE[0]); v(lu.kC, cK); lu.uRefl.value = .35; } else { v(lu.kT, k.T); v(lu.kR, k.R); v(lu.kW, k.W); v(lu.kN, k.N); v(lu.kS, k.S); v(lu.kC, cK); lu.uRefl.value = 1; }
    if (look.drip && !still) { st.dripT += dt; if (st.dripT > 3.1) st.dripT -= 3.1; const a = st.dripT - .72; lu.uDrip.value.set(look.drip[0], look.drip[1], a, 0); drop.visible = !moving && a < 0 && a > -.72; drop.position.set(look.drip[0], 2.58 - 4.9 * (a + .72) ** 2, look.drip[1]); } else { lu.uDrip.value.z = -1; drop.visible = false; }
    // what the open door lets in, and what glows by itself when nothing else does
    const spill = lvl1 ? [.9, .85, .7] : [.55 * k.T[0] + .5 * k.W[0], .62 * k.T[1] + .34 * k.W[1], .56 * k.T[2] + .2 * k.W[2]];
    const pushed = vm.button.red && vm.button.lit ? !vm.button.down : vm.button.down; st.press = follow(st.press, pushed ? 1 : 0, pushed ? 40 : 16, dt); st.lit = follow(st.lit, shot === 'title' ? 0 : vm.hush && vm.button.down === !!vm.hush.under ? .10 + (still ? 0 : .07 * Math.sin(t * 5)) : vm.button.lit ? 1 : .018, 9, dt); const ring = st.lit * mix(1, .3, st.cold) * lit;
    const slide = open * .575, red = (inLoss ? .030 : .020) * mix(1, .5, f.black), wide = .10 * st.cd * lit + .022 * f.black + .02 * omen;
    for (const m of [cab, doorL, doorR, glassL, glassR]) { const u = m.uniforms; v(u.kK, cK); v(u.kS, spill, 1.15 * (1 + .5 * st.cd)); u.uTitle.value = st.title; u.uRed.value = red; u.uStrip.value = strip; u.uStripY.value = stripY; u.uEdge.value = L.W / 2 / (view.s * view.z) > .24 ? 1 : 0; v(u.uRing, [1, .52, .20], ring * (.05 + .62 * st.cd)); v(u.uRedWide, [1, .05, .03], wide); }
    doorL.uniforms.uSlide.value.x = glassL.uniforms.uSlide.value.x = -slide; doorR.uniforms.uSlide.value.x = glassR.uniforms.uSlide.value.x = slide; atGlass(vm, moving, open, cK);
    // indicator
    const text = shot === 'title' ? '19' : vm.sign || String(vm.storey), arrow = inLoss && (!f.copy || f.t > 2.2) ? 'u' : vm.phase === 'travel' ? 'd' : '', key = text + arrow; if (key !== st.text) { st.text = key; lamps.image.data.set(bits(text, arrow)); lamps.needsUpdate = true; } led.uniforms.uOn.value = shot === 'title' ? .9 : 1;
    // button and panel
    const pu = panelM.uniforms; pu.uDown.value = st.press; pu.uLit.value = ring; pu.uRed.value = follow(pu.uRed.value, vm.button.red ? 1 : 0, 14, dt); v(pu.kK, cK.map((c) => Math.max(c, .035 * st.cd * lit)));
    // a slam: the lift jumps once and the light drops once. Not for anyone who asked for less
    const slam = !!vm.scare && ((vm.scare.kind === 'slam' && vm.scare.mode !== 'inside') || (vm.scare.kind === 'glass' && vm.scare.t >= vm.scare.at)); if (slam && !st.wasSlam && !still && !hush.soft) st.slam = 0; st.wasSlam = slam; st.slam += dt; const hit = Math.exp(-st.slam * 7.5), drop_ = 1 - .80 * clamp(1.25 - st.slam / .34);
    // lens
    const wantPanel = shot === 'title' || shot === 'epilogue' || shot === 'evidence' ? 1 : 0; st.panel = first ? wantPanel : follow(st.panel, wantPanel, still ? 30 : 4.2, dt); let s = title ? L.title.s : L.s, cy = title ? L.title.cy : L.cy, cx = L.cx, z = title ? 6 : L.D, x = 0, y = 1.42, fade = 1;
    if (inLoss && !still) s *= 1 + .10 * ease(f.t / 5);
    if (shot === 'evidence' && focus) {                   // hold on the one in here, then on the one out there, then both again. With nobody in here to compare, go straight out
      const [idOut, idIn] = focus, one = !idIn, T = still ? 6.4 : 7.4, u = (shotT % T) / T, a = one ? 0 : ease((u - .06) / .16) * (1 - ease((u - .42) / .16)), b = ease((u - (one ? .12 : .42)) / .16) * (1 - ease((u - .88) / .12));
      const at = (id) => { const i = itemAt(id, tmp); if (i) { i.y += .30; return i; } if (headAt(id, tmp)) return tmp.setY(tmp.y - .45); const g = vm.ghost; if (id === 'pontianak' && g && ghosts.group) { const q = pathAt('corridor', g.d || 2); return tmp.set(q.x, 1.15, q.z); } return id === 'tall' ? tmp.set(-.28, 1.62, -1.9) : tmp.set(0, 1.1, -1); };
      const to = (id, k) => { const q = at(id); return { x: q.x / (z - q.z), y: (q.y - 1.42) / (z - q.z), s: k }; }, pa = one ? { x: 0, y: 0, s: 1 } : to(idIn, 1.9), pb = to(idOut, 2.2), w0 = 1 - a - b;
      s *= Math.exp(Math.log(pa.s) * a + Math.log(pb.s) * b); const g = s * z, tx = pa.x * a + pb.x * b, ty = pa.y * a + pb.y * b + w0 * (1.0 - 1.42) / z, mid = L.H * .46; cx = L.W / 2 - tx * g; cy = mix(mid + ty * g, L.cy, w0 * w0);
    }
    const cut = !!(vm.end && vm.end.you); if (shot === 'epilogue') { const go = shotT < 3.3; if (!go) st.end = 1; else { const e = ease(shotT / 3.3); if (!still) { z = mix(L.D, 3.7, e); s *= 1 + .72 * e; } cy = mix(L.cy, L.H * .50, e); fade = cut ? 0 : 1 - ease((shotT - 2.75) / .5); } } else st.end = 0;
    if (st.end) { const e = shotT - 3.3, g = Math.max(L.H / 2 / .485, Math.min(L.W / 2 / .245, L.H / 2 / .35)) * (still ? 1 : 1 + .05 * ease(e / 9)); z = 6; s = g / 6; cx = L.W / 2 + g * .025; cy = L.H * .50; fade = ease(e / .7); }
    if (!still && shot !== 'evidence') { const j = moving ? 1 : .25; cx += (Math.sin(t * 7.3) * .35 + Math.sin(t * 2.1) * .5) * j; cy += (Math.sin(t * 9.1) * .35 + Math.sin(t * 1.3 + 1) * .7) * j; }
    Object.assign(view, first || shot === 'evidence' || shot === 'epilogue' ? { s, cx, cy, x, y, z } : { s: follow(view.s, s, 5, dt), cx: follow(view.cx, cx, 7, dt), cy: follow(view.cy, cy, 4.2, dt), x, y, z: follow(view.z, z, 5, dt) });
    const jolt = st.slam < .7 ? hit * L.W * .022 : 0, cx0 = view.cx, cy0 = view.cy; view.cx += jolt * Math.sin(st.slam * 74); view.cy += jolt * .8 * Math.cos(st.slam * 91); const s0 = view.s; view.s *= A.zoom; aim(); view.s = s0;

    // people, ghosts, and the lamps that light them
    const here = A.on || (vm.people.some((p) => p.phase !== 'gone') && shot !== 'title' && !st.end && f.black < .99); lend(vm, f); people.update(vm, dt, { shot, shotT, focus, reduced: still, soft: hush.soft }); giveBack();
    ghosts.update(vm, dt, { shot, shotT, reduced: still, soft: hush.soft, camera: cam, view, light: k, cabin: cK, open, home: lvl1, black: f.black, glow: st.lit * st.cd * lit }); const spook = ghosts.group && shot !== 'title' && !st.end && shot !== 'epilogue' && (ghosts.group.children.length ? shown(ghosts.group) : false), crowd = here || spook || vm.people.some((p) => p.id === 'you'), done = f.on && !still && !hush.soft && f.black > .98 && f.t > (f.copy ? 4.37 : 1.64), close = shown(ghosts.overlay) && !st.end && !done;   // once the face is gone: black, and only the number going up
    people.group.visible = here; if (here) { shadows(vm); blobs.update(vm, people, headAt, itemAt); } else { U.uCount.value = 0; blobs.mesh.visible = false; }
    if (crowd) lights.set(k, cK, { open, moving, home: lvl1, glow: st.lit * (.16 + 1.5 * st.cd) * lit, red: st.cd + omen * .5 }); if (crowd) lights.strike(A.lamp);

    // the one outside, at the very end: your coat, your hand
    const yo = vm.people.find((p) => p.id === 'you' && p.phase !== 'gone'); me.group.visible = !!yo && !st.end; const wave = yo ? yo.wave || 0 : 0;
    if (yo) { const a = pathAt(yo.path, yo.d), b = pathAt(yo.path, Math.max(0, yo.d - .3)); me.set({ walk: 9 - yo.d, speed: yo.v, wave, t }); me.group.position.x = a.x; me.group.position.z = a.z; me.group.rotation.y = yo.d > .8 ? Math.atan2(b.x - a.x, b.z - a.z) : 0; }

    // ---- draw
    R.info.reset();
    cctv.update(vm, dt, { people, show: st.title < .3 && shot !== 'epilogue' && shot !== 'title', k: kK, still, slow: governor.level > 2, wave, t }); const mayReflect = flags.refl && level.refl && flags.warm && !st.end && crowd, doorRefl = mayReflect && open < .02 && st.title < .5 && lit > .1, floorRefl = mayReflect && open > .05 && !moving;
    if (doorRefl || floorRefl) { const m = root, auto = R.shadowMap.autoUpdate, bl = blobs.mesh.visible; blobs.mesh.visible = false; if (floorRefl) m.scale.y = -1; else { m.scale.z = -1; m.position.z = .07; } R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(pplS, cam); R.setClearColor(0x000000, 1); m.scale.set(1, 1, 1); m.position.set(0, 0, 0); m.updateMatrixWorld(true); R.shadowMap.autoUpdate = auto; blobs.mesh.visible = bl; }
    if (!floorRefl) lu.uRefl.value = 0; doorL.uniforms.uDoorRefl.value = doorR.uniforms.uDoorRefl.value = doorRefl ? .30 : 0;
    R.setRenderTarget(post.main); R.clear();
    if (st.end) { front.uniforms.uOpen.value = cut ? 0 : 1 - ease((shotT - 3.3 - 2.0) / 2.6); R.render(endS, cam); }
    else { R.render(setS, cam); if (crowd) { R.render(pplS, cam); flags.warm = true; } R.render(overS, cam); }
    if (st.panel < .985 && !st.end && !A.run) { const h = L.H - L.panelTop + 30, off = st.panel * h, cyp = L.H - L.button.y - off + (view.cy - cy0) * -.6; panelQ.scale.setScalar(L.U); panelQ.position.set(L.cx + (view.cx - L.cx) * 1.2, cyp - .08 * L.U, 0); under.scale.set(Math.min(L.W, L.U * .99), h, 1); under.position.set(L.W / 2, h / 2 - off - 46, 0); shadeQ.scale.set(L.W, 84, 1); shadeQ.position.set(L.W / 2, L.H - L.panelTop - off + 41, 0); hudC.right = L.W; hudC.top = L.H; hudC.updateProjectionMatrix(); R.clearDepth(); R.render(hudS, hudC); }
    if (close) { R.clearDepth(); R.render(ghosts.overlay, ghosts.overlayCamera); }
    view.cx = cx0; view.cy = cy0;
    const pg = post.u; pg.uTime.value = still ? 0 : t % 100; pg.uCold.value = st.cold * .8 * lit; pg.uSick.value = st.sick * lit; pg.uFade.value = fade; pg.uVig.value = mix(.66, .80, st.cold) * (close ? .7 : 1); pg.uExp.value = mix(1.25, 1.55, st.title) * (1 - .10 * st.sick) * (st.slam < .43 ? drop_ : 1); post.render(); info = { calls: R.info.render.calls, tris: R.info.render.triangles, quality: governor.level, w: post.main.width, h: post.main.height };
    governor.frame(dt);
  }
  let info = {};
  for (const k in P) R.initTexture(P[k]); aim(); for (const s of [setS, pplS, overS, hudS, endS]) R.compile(s, cam); if (ghosts.overlay && ghosts.overlayCamera) R.compile(ghosts.overlay, ghosts.overlayCamera);   // no hitches later: everything is on the card before the title shows
  return {
    get lost() { return lost; }, get hurt() { return !!A.run; }, cast: (seats, guest) => people.use(seats, guest), get casting() { return people.busy; }, get settled() { return people.settled; },
    resize(w, h, d = 1, safe = {}) { dpr = d; L = plan(w, h, safe); st.shot = ''; governor.reset(); resized = true; const c = ghosts.overlayCamera; if (c) { c.left = -w / h / 2; c.right = w / h / 2; c.top = .5; c.bottom = -.5; c.updateProjectionMatrix(); } },
    // title: f = pixels per unit tangent, eye = horizon, gap = where the light stands between the two leaves. strip = the calm floor above the panel, for the words
    render, layout: () => ({ button: { ...L.button }, panelTop: L.panelTop, headTop: L.headTop, strip: { x: 0, y: L.panelTop - L.strip, w: L.W, h: L.strip }, world: { x: 0, y: 0, w: L.W, h: L.panelTop }, title: { x: 0, y: L.safe.top, w: L.W, h: L.title.cy - L.title.f * TOPT - L.safe.top, f: L.title.f, eye: L.title.cy, gap: { x0: L.cx - GAP / 5.975 * L.title.f, x1: L.cx + GAP / 5.975 * L.title.f } } }),
    project(id) { const h = headAt(id, tmp); if (!h) return { x: L.W / 2, y: L.H / 3, visible: false }; const p = toPx(h), outside = h.z < 0, half = .56 * U.uOpen.value * L.s; return { ...p, visible: p.x > 0 && p.x < L.W && p.y > 0 && p.y < L.panelTop && (!outside || Math.abs(p.x - L.cx) < half) }; },
    setReduced(b) { hush.reduced = !!b; U.uReduced.value = b ? 1 : 0; }, setSoft(b) { hush.soft = !!b; },
    debug: { cctv, people, ghosts, lights, flags, governor, blobs, get info() { return info; }, view, st, post, renderer: R, get L() { return L; }, noScale() { governor.stop(); }, settle(b) { settle = b; } },
  };
}
const TOPT = .180;
