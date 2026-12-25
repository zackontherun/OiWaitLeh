// One neighbour: where they are, how they walk, what they hold, where they look. A copy runs exactly this code.
import { pathAt, SLOTS, PLAN } from '../../shared/plan.js';
import { makeRig, clamp, lerp, ease, damp, wrap } from './rig.js';
import { makeThing } from './things.js';
import { wrongCurve } from './skin.js';

const TAU = Math.PI * 2, st = PLAN.stairs, TREAD = (st.zFoot - st.zTop) / st.steps, RISE = st.rise / st.steps;
//            stride = a + b v   stoop   crouch  hips   swing  cadence of breath, resting eyes
//            roll: how much the hips and shoulders give at each step. load: leaning away from what they carry. limp: one leg is older than the other
const BODY = {
  goh:   { a: 0.36, b: 0.60, stoop: 0.055, crouch: 0.016, wide: 0.088, swing: 0.30, breath: 0.27, sway: 0.044, duty: 0.64, down: 0.03, lid: -0.12, roll: 1.9, load: 0.035, limp: 0.10 },
  rajan: { a: 0.45, b: 0.76, stoop: 0.020, crouch: 0.012, wide: 0.092, swing: 0.34, breath: 0.23, sway: 0.026, duty: 0.62, down: 0.02, lid: -0.10, roll: 1.2, load: 0.075, limp: 0 },
  sim:   { a: 0.36, b: 0.56, stoop: 0.105, crouch: 0.018, wide: 0.095, swing: 0.24, breath: 0.25, sway: 0.034, duty: 0.66, down: 0.06, lid: -0.10, roll: 1.4, load: 0.030, limp: 0.30 },
  nurul: { a: 0.40, b: 0.60, stoop: 0.030, crouch: 0.014, wide: 0.076, swing: 0.36, breath: 0.26, sway: 0.028, duty: 0.58, down: 0.02, lid: -0.12, roll: 1.5, load: 0, limp: 0 },
};
export const groundAt = (path, x, z) => (path === 'stairs' && z < st.zFoot ? Math.min(st.steps, Math.floor((st.zFoot - z) / TREAD) + 1) * RISE : 0);
const treadMid = (z) => (z < st.zFoot && z > st.zTop ? st.zFoot - (Math.floor((st.zFoot - z) / TREAD) + 0.5) * TREAD : z);
const softPath = (path, d) => { const a = pathAt(path, d + 0.28), b = pathAt(path, d), c = pathAt(path, d - 0.28); return { x: (a.x + 2 * b.x + c.x) / 4, y: (a.y + 2 * b.y + c.y) / 4, z: (a.z + 2 * b.z + c.z) / 4 }; };
const herm = (a, m, b, n, t) => { const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * m + (3 * t2 - 2 * t3) * b + (t3 - t2) * n; };
const CROSS = 2.2;
const ENTER = {                      // tangents of the way in: past whoever already stands there, then round to face the doors
  goh: { m: [0.05, 1.15], n: [-1.0, -0.05], turn: -1 }, rajan: { m: [-0.05, 1.15], n: [1.0, -0.05], turn: -1 }, sim: { m: [0, 2.6], n: [1.7, 0.1], turn: -1 }, nurul: { m: [0, 2.6], n: [-1.7, 0.1], turn: 1 },
};
// our people stand a hand's width closer to what they hold, and a little open to the room
const NUDGE = { goh: { x: 0.05, z: 0.05, face: -0.32, ix: -0.03, iz: -0.05 }, rajan: { x: 0, z: 0.02, face: 0.30, ix: -0.02, iz: 0.06 }, sim: { x: 0, z: 0, face: 0.22, ix: 0.04, iz: 0.03 }, nurul: { x: 0, z: 0, face: -0.30 } };
const PLACE = Object.fromEntries(Object.entries(SLOTS).map(([k, v]) => { const n = NUDGE[k]; return [k, { x: v.x + n.x, z: v.z + n.z, face: v.face + n.face, item: v.item && { x: v.item.x + n.ix, z: v.item.z + n.iz } }]; }));
const OUT = [[-0.85, -4.7], [0.62, -5.3], [-0.15, -5.9], [1.05, -4.5]];
function along(pts, s) { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s <= L || i === pts.length - 1) { const u = clamp(s / L); return [lerp(a[0], b[0], u), lerp(a[1], b[1], u)]; } s -= L; } }
const lengthOf = (pts) => pts.slice(1).reduce((s, b, i) => s + Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1]), 0);

export function makePerson(THREE, kit, things, who, id) {
  const r = makeRig(THREE, kit), B = BODY[who], group = new THREE.Group(), { V, Q } = r; group.name = id; group.add(r.root); r.u.uWet.value = 1;
  const thing = makeThing(THREE, things, who, r.u); const rest = r.rest, I = r.I, W = r.W, P = r.P, hipY = rest[I.hips].y, ankleH = rest[I.footL].y, ball = rest[I.toeL].z - rest[I.footL].z, heel = 0.05, shY = rest[I.armL].y, shX = rest[I.armL].x;
  const L = r.legLen[0] + r.legLen[1], hipJ = rest[I.thighL].clone().sub(rest[I.hips]);
  const s = { x: 0, y: 0, z: 0, face: 0, vx: 0, vz: 0, sp: 0, turn: 0, ph: 0.56, walk: 0, step: false, seen: false, hy: hipY, look: [0, 0], eye: [0, 0], chest: 0, blink: 0, nextBlink: 1.5, t: 0, shift: 0, shiftTo: 0.4, nextShift: 4, glance: null, nextGlance: 2, nextDart: 1, dart: [0, 0], breath: 0, smile: 0, open: 0, wL: 0, wSide: 0, phase: '', still: 0, wrong: 0, fill: 1, stare: 0, grip: 0, room: 0, adj: 0, lift: 0 };
  const rnd = (() => { let a = who.length * 7919 + who.charCodeAt(1) * 131; return () => ((a = (a * 16807) % 2147483647) / 2147483647); })();                                   // same person, same habits
  const foot = { L: { x: 0, y: 0, z: 0, yaw: 0, f: 0, sw: false, fx: 0, fy: 0, fz: 0, fyaw: 0, p: 0 }, R: { x: 0, y: 0, z: 0, yaw: 0, f: 0, sw: false, fx: 0, fy: 0, fz: 0, fyaw: 0, p: 0 } };
  const rnd0 = (who.charCodeAt(0) % 7) / 7;
  const q1 = Q(), q2 = Q(), q3 = Q(), v1 = V(), v2 = V(), v3 = V(), e1 = new THREE.Euler(), rotE = (out, x, y, z, o = 'YXZ') => out.setFromEuler(e1.set(x, y, z, o)), head = V(), arms = { L: { pos: V(), q: Q(), pole: V(), a: 0.3, b: 0.35, i: undefined, th: 0.2 }, R: { pos: V(), q: Q(), pole: V(), a: 0.3, b: 0.35, i: undefined, th: 0.2 } };
  const home = (k, x, z, face, out) => { const o = k === 'L' ? B.wide : -B.wide; out.x = x + Math.cos(face) * o; out.z = z - Math.sin(face) * o; return out; };
  let path = 'corridor';

  // ---- where the body should be ------------------------------------------------------------------------------------------
  const tgt = { x: 0, y: 0, z: 0, face: 0, item: null, stand: 0 };
  function where(p, vm) {
    const t = tgt; t.item = null; t.stand = 0; const S = PLACE[who], sc = vm.scare, turned = !!sc && sc.kind === 'faces' && p.phase === 'aboard' && sc.t > .15 && sc.t < sc.dur - .75;
    if (p.at) { t.x = p.at.x || 0; t.z = p.at.z || 0; t.y = 0; t.face = p.at.face || 0; const i = p.at.item; if (i || i === undefined) { t.item = { x: i ? i.x : t.x - 0.36, z: i ? i.z : t.z + 0.16, yaw: (i && i.yaw) ?? thing.yaw }; t.stand = 1; } return t; }
    if (p.phase === 'crossing' || p.phase === 'aboard') {
      const lost = vm.loss && vm.loss.idOut === p.id, E = ENTER[who];
      if (lost) {                                                   // just inside, and no further
        const u = 1 - Math.exp(-p.tIn * 2.1); t.x = 0.26 * u * (who === 'rajan' || who === 'sim' ? -1 : 1); t.z = 0.36 * u; t.y = 0; t.face = 0; t.stand = ease((p.tIn - 0.35) / 0.95); const d = S.item ? { x: S.item.x - S.x, z: S.item.z - S.z } : null; if (d) t.item = { x: t.x + (who === 'goh' ? -0.36 : who === 'sim' ? 0.36 : 0.26), z: t.z + 0.20, yaw: thing.yaw }; return t;
      }
      const u = clamp(p.tIn / CROSS), k = 1 - Math.pow(1 - u, 1.55), x0 = p.lane * 0.03; t.x = herm(x0, E.m[0], S.x, E.n[0] * 0.55, k); t.z = herm(0, E.m[1], S.z, E.n[1], k); t.y = 0;
      const k2 = Math.min(1, k + 0.03), dx = herm(x0, E.m[0], S.x, E.n[0] * 0.55, k2) - t.x, dz = herm(0, E.m[1], S.z, E.n[1], k2) - t.z, go = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : 0, tr = ease((u - (who === 'goh' ? 0.34 : 0.52)) / (who === 'goh' ? 0.66 : 0.48)), end = S.face + (E.turn > 0 && S.face < 0 ? TAU : E.turn < 0 && S.face > 0 ? -TAU : 0);
      t.face = turned ? -.10 * Math.sign(S.x) : u >= 1 ? S.face : lerp(go, end, tr); t.stand = ease((u - 0.45) / 0.5); if (S.item) t.item = { x: S.item.x, z: S.item.z, yaw: thing.yaw }; return t;
    }
    if (p.phase === 'leaving') {
      const i = vm.end ? vm.end.order.findIndex((o) => o.id === p.id) : 0, last = vm.end && i === vm.end.order.length - 1, kind = last ? (vm.end.perfect ? 'hold' : 'back') : 'go';
      const end = kind === 'hold' ? [0.29, -0.30] : kind === 'back' ? [0.30, -1.75] : OUT[i % 4], pts = [[S.x, S.z], [S.x * 0.35, 0.42 + (S.z - 0.42) * 0.35], [0.0, -0.25], end]; const T = lengthOf(pts), sp = p.v || 1, raw = sp * (p.pT - 0.5 * (1 - Math.exp(-p.pT / 0.5))), d = raw < T - 0.5 ? raw : T - 0.5 * Math.exp(-(raw - T + 0.5) / 0.5);
      const a = along(pts, d - 0.18), b = along(pts, d), c = along(pts, d + 0.18); t.x = (a[0] + 2 * b[0] + c[0]) / 4; t.z = (a[1] + 2 * b[1] + c[1]) / 4; t.y = 0; const dir = Math.atan2(c[0] - a[0], c[1] - a[1]), near = ease((d - T + 0.75) / 0.6), F = kind === 'go' ? Math.PI + [-0.5, 0.5, 0, -0.4][i % 4] : kind === 'hold' ? -0.16 : 0.12;
      const f0 = ease(p.pT / 0.7); t.face = wrap(S.face + wrap(dir - S.face) * f0); t.face = wrap(t.face + wrap(F - t.face) * near);
      t.stand = Math.max(1 - ease(p.pT / 0.6), kind === 'go' ? 0 : ease((d - T + 0.35) / 0.33)); t.item = p.pT < 1.2 ? S.item && { x: S.item.x, z: S.item.z, yaw: thing.yaw } : { x: t.x - 0.40, z: t.z - 0.10, yaw: thing.yaw }; return t;
    }
    path = p.path; const q = softPath(p.path, p.d), f = pathAt(p.path, Math.max(0, p.d - 0.42)), g = pathAt(p.path, p.d + 0.2), dx = f.x - g.x, dz = f.z - g.z, off = p.lane * 0.28 * ease((p.d - 0.15) / 1.4), h = Math.atan2(dx, dz);
    t.x = q.x + Math.cos(h) * off; t.z = q.z - Math.sin(h) * off; t.y = q.y; t.face = h; return t;
  }

  // ---- one frame -----------------------------------------------------------------------------------------------------------
  function update(p, vm, dt, ctx, other) {
    const t = where(p, vm), jump = !s.seen || Math.hypot(t.x - s.x, t.z - s.z) > 0.9, loss = vm.loss, owner = loss && (loss.idIn === p.id || loss.idOut === p.id);
    const frozen = owner && loss.t > (loss.idIn === p.id ? 0.35 : 1.55), dead = frozen && (loss.t > 2.35 || loss.t < 1.6);
    s.t += dt; let adj = 0;
    // a glance over the shoulder needs the feet too
    if (p.phase === 'aboard' && !frozen) { const w = lookAt(p, vm, other); if (w && p.look) { const a = wrap(Math.atan2(w.x - t.x, w.z - t.z) - t.face); if (Math.abs(a) > 1.05) adj = Math.sign(a) * Math.min(0.75, Math.abs(a) - 0.85); } }
    s.adj = jump ? adj : damp(s.adj, adj, 3.2, dt);
    const way = p.gesture === 'make_way' ? ease(p.gT / 1.2) * (1 - ease((p.gT - 3.9) / 1.0)) : 0, mr = p.gesture === 'make_room' ? Math.sin(clamp(p.gT / 1.1) * Math.PI) : way * 2.2; if (way && t.item) t.item.x += Math.sign(t.x) * way * .11; s.room = mr; const back = mr * 0.055, face = t.face + s.adj, tx = t.x - Math.sin(t.face) * back * 0.4 + Math.sign(t.x) * back, tz = t.z;
    if (jump) { Object.assign(s, { x: tx, y: t.y, z: tz, face, vx: 0, vz: 0, sp: 0, walk: 0, ph: 0.56, seen: true, turn: 0, step: false }); for (const k of 'LR') { const F = foot[k]; home(k, tx, tz, face, F); F.y = groundAt(path, F.x, F.z); if (p.phase === 'crossing' || p.phase === 'aboard' || p.phase === 'leaving') F.y = 0; F.yaw = face; F.sw = false; F.p = 0; F.lift = 0; } }
    else if (dt > 0) {
      const vx = (tx - s.x) / dt, vz = (tz - s.z) / dt, k = 1 - Math.exp(-14 * dt); s.vx += (vx - s.vx) * k; s.vz += (vz - s.vz) * k; s.x = tx; s.z = tz; s.y = t.y; const df = wrap(face - s.face), nf = s.face + df * (1 - Math.exp(-7 * dt)); s.turn = damp(s.turn, wrap(nf - s.face) / dt, 10, dt); s.face = wrap(nf);
    }
    s.sp = Math.hypot(s.vx, s.vz); const onStairs = path === 'stairs' && s.z < st.zFoot - 0.02 && p.phase !== 'aboard' && p.phase !== 'crossing' && p.phase !== 'leaving';
    gait(dt, onStairs, frozen);
    group.position.set(s.x, s.y, s.z); group.rotation.y = s.face;
    body(p, vm, dt, ctx, other, dead, owner, t);
  }
  function gait(dt, stairs, frozen) {
    const walking = s.sp > 0.14, A = s.walk = damp(s.walk, walking ? clamp(s.sp / 0.85, 0.25, 1.25) : 0, walking ? 9 : 6, dt); let stride = stairs ? TREAD * 2 : Math.min(B.a + B.b * s.sp, L * 1.42); let rate = walking ? Math.max(0.72, s.sp / stride) : 1.25;
    let err = 0; for (const k of 'LR') { home(k, s.x, s.z, s.face, v1); const F = foot[k]; err = Math.max(err, Math.hypot(F.x - v1.x, F.z - v1.z) + 0.16 * Math.abs(wrap(F.yaw - s.face))); }
    if (walking) s.step = true; else if (err > 0.085) s.step = true; else if (err < 0.03 && !foot.L.sw && !foot.R.sw) s.step = false;
    if (frozen && s.sp < 0.02) s.step = foot.L.sw || foot.R.sw; if (!s.step) { for (const k of 'LR') { const F = foot[k]; F.p = damp(F.p, 0, 12, dt); F.lift = 0; } return; }
    s.ph += rate * dt; const duty = B.duty;
    for (const k of 'LR') {
      const F = foot[k], f = (((s.ph + (k === 'R' ? 0.5 : 0)) % 1) + 1) % 1, swing = f >= duty, a = Math.min(1, A + (stairs ? 0.25 : 0)); F.f = f;
      if (swing && !F.sw) { F.sw = true; F.fx = F.x; F.fy = F.y; F.fz = F.z; F.fyaw = F.yaw; F.p0 = F.p; }
      const u = swing ? (f - duty) / (1 - duty) : 1;
      if (F.sw) {
        const tr = (1 - (swing ? f : 1)) / rate, th = walking ? (duty * 0.5) / rate : 0, face = s.face + clamp(s.turn * (tr + th * 0.6), -0.7, 0.7); home(k, s.x + s.vx * (tr + th), s.z + s.vz * (tr + th), face, v1); if (stairs || (path === 'stairs' && v1.z < st.zFoot && s.z < st.zFoot + 0.3)) v1.z = treadMid(v1.z) + 0.02;
        const g = path === 'stairs' && s.z < st.zFoot + 0.4 ? groundAt(path, v1.x, v1.z) : 0, e = ease(u), e2 = Math.pow(u, 0.8); F.x = lerp(F.fx, v1.x, e); F.z = lerp(F.fz, v1.z, e); F.y = lerp(F.fy, g, g < F.fy ? ease((u - 0.35) / 0.65) : ease(u / 0.6)); F.yaw = F.fyaw + wrap(face + (k === 'L' ? 0.09 : -0.09) - F.fyaw) * e; F.lift = Math.sin(Math.PI * Math.pow(u, 0.72)) * (0.028 + 0.042 * a) * (stairs ? 1.2 : 1);
        F.p = u < 0.55 ? lerp(F.p0, -0.08 * a, ease(u / 0.55)) : lerp(-0.08 * a, (stairs ? 0.18 : -0.26) * a, ease((u - 0.55) / 0.45)); void e2; if (!swing || u >= 1) { F.sw = false; F.lift = 0; }
      } else F.p = f < 0.1 ? lerp((stairs ? 0.18 : -0.26) * a, 0, ease(f / 0.1)) : f > duty - 0.24 ? 0.62 * a * Math.pow(clamp((f - duty + 0.24) / 0.24), 1.6) * (walking ? 1 : 0.35) : damp(F.p, 0, 20, dt);
    }
  }
  function lookAt(p, vm, other) {
    if (p.look === 'you') return v3.set(PLAN.camera.x, 1.46, 4.4); if (p.look === 'behind') return v3.set(PLAN.camera.x + .55, 1.72, 7.4); if (p.look === 'nobody') return v3.set(.12, 1.60, .62); if (p.look === 'camera') return v3.set(-.65, 2.42, .1); if (p.look === 'up') return v3.set(PLAN.camera.x * .5, 3.6, 1.6); if (p.look === 'door') return v3.set(0, 1.45, -1.2);
    if (p.look && other) { const h = other(p.look); if (h) return v3.copy(h); }
    if (p.phase === 'approach' || p.phase === 'wait') return null; if (p.phase === 'blocked') return v3.set(0, 1.46, 4.4); return null;
  }

  // ---- everything above the feet ---------------------------------------------------------------------------------------------
  function body(p, vm, dt, ctx, other, dead, owner, t) {
    const U = clamp(vm.unease || 0), wr = s.wrong = clamp(Math.max(p.wrong || 0, vm.scare && vm.scare.kind === 'faces' && p.phase === 'aboard' && vm.scare.t > .3 && vm.scare.t < vm.scare.dur - .75 ? .46 : 0)), in_ = p.phase === 'aboard'; s.still = damp(s.still, in_ && U > 0.15 ? U * ease(1.4 * Math.sin((vm.t || 0) * 0.53 + 0.8) + 0.5) : 0, 2.5, dt);                  // everybody stops at once, and starts again
    const A = s.walk, c = Math.cos(TAU * s.ph), life = dead ? 0 : dt * (1 - 0.94 * s.still) * (1 - 0.7 * wr), puff = p.puffed && p.tIn < 9 ? 1 : 0, hurry = p.hurry || 0, idle = 1 - clamp(A * 1.6);
    s.breath += life * TAU * B.breath * (1 + puff * 1.1 + hurry * 0.5); const br = Math.sin(s.breath) * (0.010 + 0.022 * puff) * (dead || (owner && vm.loss.t > 0.35) ? 0 : 1);
    if ((s.nextShift -= life) < 0) { s.nextShift = 4 + rnd() * 6; s.shiftTo = (s.shiftTo > 0 ? -1 : 1) * (0.35 + rnd() * 0.65); } s.shift = damp(s.shift, s.shiftTo * idle, 1.6, life);
    const cs = Math.cos(s.face), sn = Math.sin(s.face), loc = (x, y, z, o) => { const dx = x - s.x, dz = z - s.z; return o.set(dx * cs - dz * sn, y - s.y, dx * sn + dz * cs); };           // world -> body
    // hips
    const lean = B.stoop + 0.05 * A + 0.07 * hurry * A + 0.10 * puff * (0.4 + 0.6 * idle), side = B.sway * A * Math.cos(TAU * (s.ph - 0.31)) + 0.026 * s.shift, step = Math.cos(TAU * (s.ph - 0.31)), late = Math.cos(TAU * (s.ph - 0.40)), dip = B.limp * A * Math.max(0, step), bob = -0.022 * A * Math.cos(2 * TAU * (s.ph - 0.07)) - 0.045 * dip; let hy = hipY - B.crouch - 0.012 * A + bob - 0.006 * Math.abs(s.shift), hz = -0.35 * lean * 0.12 + 0.012 * A * Math.sin(2 * TAU * (s.ph - 0.07));
    rotE(W[I.hips], lean * 0.35, -0.140 * A * c, 0.040 * B.roll * A * step + 0.035 * s.shift);
    const ank = {}; for (const k of 'LR') {
      const F = foot[k], yaw = wrap(F.yaw - s.face); rotE(q1, F.p, yaw, 0); const piv = F.p > 0 ? ball : -heel; loc(F.x, F.y, F.z, v1); v2.set(0, ankleH, -piv).applyQuaternion(q1); ank[k] = V(v1.x, v1.y + F.lift, v1.z).add(v3.set(0, 0, piv).applyQuaternion(rotE(q2, 0, yaw, 0))).add(v2); ank[k].q = q1.clone();
      v2.copy(hipJ); if (k === 'R') v2.x = -v2.x; v2.applyQuaternion(W[I.hips]); const h = Math.hypot(ank[k].x - v2.x - side, ank[k].z - v2.z - hz); hy = Math.min(hy + 0, Math.max(0.2, ank[k].y + Math.sqrt(Math.max(0.01, (L * 0.996) ** 2 - h * h)) - v2.y));
    }
    s.hy = s.fresh === undefined || dt === 0 ? hy : hy < s.hy ? damp(s.hy, hy, 30, dt) : damp(s.hy, hy, 16, dt); s.fresh = 1; P[I.hips].set(side, s.hy, hz);
    for (const k of 'LR') { const F = foot[k], yaw = wrap(F.yaw - s.face), o = (k === 'L' ? 1 : -1) * 0.10; r.leg(k, ank[k], ank[k].q, v1.set(Math.sin(yaw + o), 0.15, Math.cos(yaw + o)).clone()); rotE(q3, F.p > 0 ? -F.p * 0.85 : 0, 0, 0); r.set('toe' + k, q2.multiplyQuaternions(ank[k].q, q3)); }

    // where the eyes go, then the head, then the shoulders
    let w = lookAt(p, vm, other), yaw = 0, pit = B.down; if (in_ && !p.look && !p.gesture && !owner && U > 0.3) { s.stare += dt; if (s.stare > lerp(9, 3.2, U) + rnd0 * 3 && s.stare < lerp(12, 14, U) + rnd0 * 3) w = v3.set(PLAN.camera.x, 1.46, 4.6); else if (s.stare > 18) s.stare = 0; } else s.stare = 0; if (wr > 0.02) w = v3.set(PLAN.camera.x, 1.44, 5.2); const aboard = p.phase === 'aboard' || p.phase === 'crossing';
    if (!w && !owner) { if ((s.nextGlance -= life) < 0) { s.nextGlance = 1.6 + rnd() * 3.6; const k = rnd(); s.glance = !aboard ? (k < 0.4 ? [0, 0.22] : [(rnd() - 0.5) * 0.4, 0]) : k < 0.40 ? 'panel' : k < 0.62 ? 'thing' : k < 0.80 ? [0, 0.28] : [(rnd() - 0.5) * 0.9, 0.02]; } const g = s.glance; if (g === 'panel' && aboard) w = v3.set(0, 2.05, 0.1); else if (g === 'thing' && aboard) w = v3.copy(thing.center()); else if (Array.isArray(g)) { yaw = g[0]; pit = g[1]; } if (p.phase === 'approach' && p.d > 0.5 && !Array.isArray(g)) yaw = 0; }
    if (w) { loc(w.x, w.y, w.z, v1); v1.x -= side; const hh = rest[I.eyeL].y - 0.02; yaw = Math.atan2(v1.x, v1.z); pit = clamp(-Math.atan2(v1.y - hh, Math.hypot(v1.x, v1.z)), -0.45, 0.5); }
    if (p.level) { yaw = .06; pit = 0; }
    const far = 0.13 * U * (in_ && w ? 1 : 0) + 0.10 * wr; yaw = clamp(yaw + Math.sign(yaw) * Math.min(Math.abs(yaw), far), -1.5 - 0.4 * U, 1.5 + 0.4 * U); const tip = p.gesture === 'hold_door' ? 1 : 0, quick = (owner ? 6 : 4.6) * lerp(1, w && in_ ? 0.24 : 0.6, U); const od = Math.abs(yaw - s.look[0]); if (!(dead)) { s.look[0] = damp(s.look[0], yaw, quick, dt); s.look[1] = damp(s.look[1], pit, quick, dt); s.chest = damp(s.chest, clamp(yaw * 0.32, -0.42, 0.42), 2.6, dt); if ((s.nextDart -= life) < 0) { s.nextDart = .5 + rnd() * 1.5; s.dart = [(rnd() - .5) * .16, (rnd() - .5) * .07]; } s.eye[0] = damp(s.eye[0], clamp(yaw - s.look[0] + s.dart[0] * (1 - U * .8), -0.42, 0.42), 26, dt); s.eye[1] = damp(s.eye[1], clamp(pit - s.look[1] + s.dart[1] * (1 - U * .8), -0.25, 0.25), 26, dt); }
    const sw = 0.150 * A * c, load = B.load * Math.min(1, A), give = 0.030 * B.roll * A, hl = s.look[0] - s.chest; rotE(q1, lean * 0.6 + 0.3 * br, s.chest * 0.45 + sw * 0.35, -0.6 * give * step - load * 0.5 - 0.022 * s.shift); r.set('spine', q1); rotE(q1, lean + 0.02 - br * 0.6 + 0.014 * A * Math.cos(2 * TAU * (s.ph - 0.16)), s.chest + sw, -give * late - load - 0.05 * dip - 0.012 * s.shift); r.set('chest', q1);
    const nod = tip * (0.10 + 0.05 * Math.sin(Math.min(p.gT, 1.4) * 4.5)); rotE(q1, lean * 0.7 + s.look[1] * 0.35, s.chest + hl * 0.42, -tip * 0.08 - hl * 0.03 - 0.4 * load); r.set('neck', q1); const tw = (wr > 0.4 ? wr * 0.010 : 0) + 0.16 * (p.shake || 0); r.setStretch(0.045 * wr * wr * (p.shape ?? 1)); rotE(q2, s.look[1] * 1.0 + nod * 0.5 + 0.022 * A * Math.cos(2 * TAU * (s.ph - 0.24)) + 0.05 * wr + tw * Math.sin(s.t * 71), s.chest + hl + 0.25 * sw, -tip * 0.24 + 0.55 * give * late + 0.03 * Math.sin(s.t * 0.37) * (dead ? 0 : 1 - s.still) + (who.length % 2 ? 1 : -1) * 0.26 * wr * wr + tw * Math.sin(s.t * 53)); r.set('head', q2);
    for (const k of 'LR') { rotE(q3, s.eye[1], s.eye[0] + (k === 'L' ? 1 : -1) * 0.042, 0); r.set('eye' + k, q3.premultiply(W[I.head])); } r.u.uAim.value.set(s.eye[0], -s.eye[1]);          // the two eyes never quite agree
    head.copy(P[I.head]).add(v1.set(0, 0.10, 0.02).applyQuaternion(W[I.head])).applyAxisAngle(r.Y, s.face); head.x += s.x; head.y += s.y; head.z += s.z;

    // hands
    const G = p.gesture, gT = p.gT, env = (up, hold, down) => ease(gT / up) * (1 - ease((gT - up - hold) / down)); const raise = G === 'raise' ? env(0.34, 0.80, 0.36) : 0, signal = G === 'signal' ? env(0.36, 1.75, 0.45) : 0, hold = G === 'hold_door' ? ease((gT - 0.1) / 0.6) : 0, grip = G === 'grip' ? ease(gT / 0.16) * (1 - ease((gT - 3.4) / 0.6)) : 0; s.grip = grip; s.wL = damp(s.wL, Math.max(raise, signal), 16, dt); s.wSide = damp(s.wSide, puff * idle * (p.phase !== 'blocked' ? 1 : 0.4), 4, dt);
    for (const k of 'LR') {
      const m = k === 'L' ? 1 : -1, sh = grip * 0.10 + br * 0.5 + 0.04 * (k === 'L' ? raise : 0); rotE(q1, 0, 0, m * sh); r.set('clav' + k, q1.premultiply(W[I.chest])); r.place('arm' + k); const a = arms[k], ang = -m * 1.25 * B.swing * Math.min(1.2, A) * Math.cos(TAU * (s.ph - 0.03)) * (1 + 0.5 * hurry), S = P[I['arm' + k]]; a.pos.copy(rest[I['hand' + k]]).sub(rest[I['arm' + k]]); a.pos.multiplyScalar(0.985); a.pos.z += 0.015; a.pos.applyQuaternion(rotE(q2, -ang + lean * 0.3 + 0.02 * Math.sin(s.t * 0.6 + m), 0, m * (0.03 + 0.03 * A))); a.pos.y += 0.05 * Math.max(0, ang) + 0.10 * hurry * A; a.pos.z += 0.12 * hurry * A; a.pos.applyAxisAngle(r.Y, (s.chest + sw) * 0.6).add(S); a.pole.set(m * 0.45, -0.15, -1); r.palm(k, v1.set(m * -0.05, -1, 0.22 + ang * 0.5), v2.set(-m, 0, -0.35), a.q); a.a = 0.42 + .05 * Math.sin(s.t * .5 + m); a.b = 0.60; a.i = 0.30; a.th = 0.22;
    }
    const over = (a, w, pos, f, n, k, fa, fb, th, pole) => { if (w <= 0.001) return; a.pos.lerp(pos, w); a.q.slerp(r.palm(k, f, n, q3), w); a.a = lerp(a.a, fa, w); a.b = lerp(a.b, fb, w); a.i = lerp(a.i, fa, w); a.th = lerp(a.th, th, w); if (pole) a.pole.lerp(pole, w); };
    if (s.wSide > 0.001) over(arms.L, s.wSide * (1 - s.wL), v1.set(shX * 0.98 + 0.03, shY - 0.36, 0.075).clone(), v2.set(-0.7, -0.45, 0.45).clone(), V(-0.8, 0, -0.5), 'L', 0.25, 0.3, 0.1, V(1, 0, -0.7));
    if (s.wL > 0.001) { const sig = signal > raise, wv = sig ? Math.sin(Math.max(0, gT - 0.3) * 5.4) : Math.sin(Math.max(0, gT - 0.25) * 7.5) * 0.5; over(arms.L, s.wL, v1.set(shX + 0.115 + (sig ? 0 : 0.018 * wv), shY + (sig ? -0.05 + 0.028 * wv : 0.075), sig ? 0.33 : 0.23).clone(), v2.set(0.10 + (sig ? 0 : 0.12 * wv), 1, sig ? 0.25 + 0.22 * wv : 0.05).clone(), V(-0.1, -0.05, 1), 'L', 0.06, 0.10, 0.05, V(0.8, -0.9, -0.2)); }
    if (hold > 0.001) { loc(0.545, 1.16, -0.02, v1); over(arms.L, hold, v1.clone(), v2.set(0.35, 0.85, 0.4).clone(), V(0.9, 0, 0.45), 'L', 0.12, 0.18, 0.1, V(0.5, -1, -0.2)); }
    thing.update({ p, vm, dt, s, r, arm: arms.R, armL: arms.L, over, loc, t, group, dead, owner, A, c, grip, hurry, V, shX, shY, path, groundAt });
    if (p.reach > 0.001) for (const k of 'LR') { const m = k === 'L' ? 1 : -1; over(arms[k], p.reach, v1.set(m * (0.15 + 0.02 * Math.sin(s.t * 60 + m)), shY + 0.03 + 0.03 * m, 0.50).clone(), v2.set(m * -0.15, 0.55, 1).clone(), V(0, -1, 0.3), k, 0.10, 0.75, 0.2, V(m, -0.6, -0.2)); }      // both hands, at you
    if (p.slack) for (const k of 'LR') { const m = k === 'L' ? 1 : -1; over(arms[k], p.slack, v1.set(m * (shX + .035), shY - .56, .02).clone(), v2.set(m * -.05, -1, .12).clone(), V(-m, 0, -.35), k, .30, .40, .15, V(m * .4, -.15, -1)); }      // nothing in its hands, and nothing to do with them
    for (const k of 'LR') { const a = arms[k]; r.arm(k, a.pos, a.pole); W[I['hand' + k]].copy(a.q); q1.copy(W[I['fore' + k]]).slerp(a.q, 0.5); r.d.twist = r.d['fore' + k]; v1.copy(r.d['fore' + k]).applyQuaternion(W[I['fore' + k]]); v2.copy(r.d['fore' + k]).applyQuaternion(q1); q3.setFromUnitVectors(v2, v1); W[I['twist' + k]].multiplyQuaternions(q3, q1); r.place('twist' + k); r.place('hand' + k); r.fingers(k, a.a, a.b, a.i, a.th); }
    thing.after({ r, s, dt, dead, vm, p, owner, A, hurry, t });

    // face: together they blink on one clock; a smile is slow to leave
    const alone = !(in_ && U > 0.25); if (!dead && !(owner && vm.loss.t > 0.35) && wr < 0.25) { if (alone) { if ((s.nextBlink -= dt) < 0) { s.nextBlink = 1.8 + rnd() * 3.8; s.blink = 1; } if (od > 0.6 && s.blink <= 0 && s.nextBlink > 0.6 && dt > 0) s.nextBlink = 0.08; } else { const n = Math.floor((vm.t || 0) / lerp(3.4, 6.2, U)); if (n !== s.beat) { if (s.beat !== undefined) s.blink = 1; s.beat = n; s.nextBlink = 1 + rnd() * 2; } } } s.blink = Math.max(0, s.blink - dt / lerp(0.18, 0.34, alone ? 0 : U)); if (owner && vm.loss.t > 0.5) s.blink = 0;
    const joy = p.phase === 'blocked' ? 0.75 : G === 'hold_door' ? 1 : G === 'raise' ? 0.45 : G === 'look_back' && p.phase === 'leaving' ? 0.4 : puff ? 0 : in_ ? 0.06 + 0.5 * U * U * (s.stare > 3 ? 1 : 0.3) : 0.08; s.smile = damp(s.smile, joy, joy < s.smile ? lerp(1.1, 0.35, U) : 5, dead ? 0 : dt); s.open = damp(s.open, G === 'raise' && gT < 1.1 ? 0.45 + 0.35 * Math.sin(gT * 15) : puff ? 0.35 + 0.15 * Math.sin(s.breath) : 0, 14, dead ? 0 : dt);
    { const b = Math.sin(clamp(s.blink) * Math.PI) ** 0.6; r.morph('blink', wr > 0.25 ? 0 : B.lid * (1 - 2 * wr) * (1 - b) + b); } r.morph('smile', p.mouth ?? s.smile * (1 - 0.6 * wr)); r.morph('open', Math.max(Math.max(0, s.open) * (1 - wr), 1.6 * (p.gape || 0))); r.morph('brows', clamp((G === 'raise' || p.phase === 'blocked' ? 0.7 : 0.12) + 0.25 * U) * (1 - wr)); r.morph('wrong', wrongCurve(wr) * (p.shape ?? 1)); r.u.uWrong.value = wr;
    const inside = s.z > -0.05, dim = inside ? 1 - 0.93 * clamp(vm.cabinDark || 0) : (1 - 0.90 * clamp(vm.dip || 0)) * (vm.dark ? 0.42 : 1); r.u.uFill.value = s.fill = damp(s.fill, dim, 14, dt); r.commit();
  }
  return { id, who, group, thing, update, head, uniforms: r.u, eyes: (o) => o.copy(rest[I.eyeL]).add(rest[I.eyeR]).multiplyScalar(0.5).sub(rest[I.head]).applyQuaternion(W[I.head]).add(P[I.head]).applyMatrix4(group.matrixWorld), reset() { s.seen = false; s.fresh = undefined; thing.reset(); }, state: s, foot };
}
