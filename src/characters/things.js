// What they carry. Trolleys are towed by the handle, wheels turn by the distance they really cover, bags hang and swing.
import { clamp, lerp, ease, damp, wrap } from './rig.js';
import { PLAN } from '../../shared/plan.js'; import { clothFor } from './skin.js';
const R = 0.118, WH = 1.24, LEN = 0.858, SIDE = 0.150, st = PLAN.stairs;
export function makeThing(THREE, kit, who, u) {
  const material = clothFor(THREE, kit.material, u);
  const root = new THREE.Group(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), mesh = (n, parent = root) => { const m = new THREE.Mesh(kit[n], material); m.castShadow = m.receiveShadow = true; parent.add(m); return m; }; root.name = 'thing';
  const v1 = V(), v2 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(), mid = V(); let fresh = true;
  // in the last act both things move by themselves, together: metres of roll, or a share of the tilt
  const own = (vm, owner) => (owner && vm.loss ? ease((vm.loss.t - 2.45) / 2.3) : 0);

  if (who === 'goh' || who === 'sim') {
    const frame = new THREE.Group(); root.add(frame); mesh('trolley_' + who, frame); const near = mesh(who === 'goh' ? 'wheel_red' : 'wheel_black', frame), far = mesh('wheel_black', frame); const tied = who === 'goh' ? mesh('striped') : null, tie = { x: 0, vx: 0, z: 0, vz: 0, px: 0, pz: 0, ux: 0, uz: 0 }; near.position.x = -SIDE; far.position.x = SIDE; near.scale.setScalar(WH); far.scale.setScalar(WH);
    const s = { x: 0, z: 0, y: 0, yaw: 0, lean: 0.7, spin: 0, odd: 0, hitch: 0, vy: 0, bump: 0, roll: 0, carry: 0, wL: 0, wR: 1 }, yaw = who === 'goh' ? 2.22 : -2.22, top = V(); let skew = 0;                    // it never runs true: it tracks out to one side, so its wheels show
    return {
      root, yaw, center: () => mid, reset() { fresh = true; },
      update(c) {
        const { t, dt, over, arm, loc, p, vm, group } = c, aboard = p.phase === 'crossing' || p.phase === 'aboard' || p.phase === 'leaving', stand = t.item ? t.stand : 0; let px = s.x, pz = s.z;
        // the hand that pulls, a little behind the hip
        const hx = -(c.shX + 0.135), hy = c.shY - (who === 'goh' ? 0.545 : 0.60) + 0.008 * c.A * c.c, hz = -0.20 - 0.02 * c.A * c.c; v1.set(hx, hy + c.s.hy * 0, hz).applyAxisAngle(c.r.Y, c.s.face); const Hx = v1.x + c.s.x, Hz = v1.z + c.s.z, gy = c.groundAt(aboard ? '' : c.path, s.x, s.z), Hy = v1.y + c.s.y - (c.s.y > 0.02 && !aboard ? 0.02 : 0);
        if (fresh) { s.yaw = c.s.face; s.y = gy; s.roll = 0; s.vy = 0; } const up = clamp(Hy - s.y - R, -0.08, LEN - 0.05), d = Math.sqrt(LEN * LEN - up * up); let wx, wz;
        if (fresh) { wx = Hx - Math.sin(s.yaw) * d; wz = Hz - Math.cos(s.yaw) * d; } else { let ux = Hx - s.ax, uz = Hz - s.az; const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l; wx = Hx - ux * d; wz = Hz - uz * d; }
        const open = aboard || s.y > 0.02 ? 0 : clamp((c.s.z + 3.3) / 1.1), near0 = clamp((-0.25 - c.s.z) / 0.5); skew = fresh ? 0.62 * open * near0 : damp(skew, 0.62 * open * near0, 3.5, dt);
        let ty = fresh ? s.yaw : Math.atan2(Hx - wx, Hz - wz), lean = Math.atan2(d, up); s.ax = wx; s.az = wz;
        if (skew > 0.001) { ty += skew; wx = Hx - Math.sin(ty) * d; wz = Hz - Math.cos(ty) * d; }
        const up2 = !aboard && c.path === 'stairs' ? ease((st.zFoot + 0.55 - c.s.z) / 0.5) : 0; s.carry = up2;
        if (up2 > 0) { v2.set(-(c.shX + 0.150), 0, 0.02).applyAxisAngle(c.r.Y, c.s.face); const cx = c.s.x + v2.x, cz = c.s.z + v2.z; wx = lerp(wx, cx, up2); wz = lerp(wz, cz, up2); ty = ty + wrap(c.s.face + (who === 'goh' ? 0.95 : -0.95) - ty) * up2; lean = lerp(lean, 0.17, up2); s.ax = Hx - Math.sin(c.s.face) * 0.6; s.az = Hz - Math.cos(c.s.face) * 0.6; }
        if (stand > 0 && t.item) { const e = ease(stand), g = c.grip, mv = c.s.room * 0.05; const ix = t.item.x - (t.item.x - c.s.x) * (mv + g * 0.060) * 1.2, iz = t.item.z - (t.item.z - c.s.z) * (mv + g * 0.060) * 1.2; wx = lerp(fresh ? ix : wx, ix, e); wz = lerp(fresh ? iz : wz, iz, e); ty = ty + wrap(t.item.yaw - ty) * e; lean = lerp(lean, 0, e); }
        const o = own(vm, c.owner), nr = o * 0.25; wx += Math.sin(ty) * nr; wz += Math.cos(ty) * nr;
        const g2 = up2 > 0 ? lerp(gy, Math.max(c.groundAt(c.path, wx, wz), c.s.y - 0.10) + 0.035 + 0.045 * Math.abs(Math.sin(Math.PI * 2 * c.s.ph)), up2) : gy; if (fresh) { px = wx; pz = wz; s.y = g2; } const go = (wx - px) * Math.sin(ty) + (wz - pz) * Math.cos(ty); s.x = wx; s.z = wz; s.yaw = ty; if (stand > 0) { s.ax = wx; s.az = wz; }
        // the sill: both wheels drop and climb, and the red one sticks for a moment
        const atSill = Math.exp(-(((s.z + 0.02) / 0.035) ** 2)) * (Math.abs(go) > 1e-5 ? 1 : 0.3); if (px !== wx && pz < -0.05 && wz >= -0.05) s.hitch = 1; s.hitch = Math.max(0, s.hitch - dt / 0.30); s.bump = damp(s.bump, atSill * 0.011, 40, dt); s.spin += go / R; const stick = who === 'goh' ? s.hitch : 0; s.odd = damp(s.odd, s.spin, stick > 0.35 ? 0 : 26, dt); if (fresh || stick === 0 && Math.abs(s.odd - s.spin) < 0.02) s.odd = s.spin;
        // stairs: roll off each tread and knock down onto the next
        if (up2 > 0.02) { s.y = damp(s.y, g2, 16, dt); s.vy = 0; } else if (gy < s.y - 1e-4) { s.vy -= 9.8 * dt; s.y = Math.max(gy, s.y + s.vy * dt); if (s.y === gy) { s.bump = 0.012; s.vy = 0; } } else { s.y = damp(s.y, gy, 20, dt); s.vy = 0; } if (fresh) s.y = g2;
        // never further than an arm: the trolley follows the hand, not the other way round
        if (!(c.owner && vm.loss.t > 2.3)) { const m = s.wL > s.wR ? 1 : -1; v2.set(m * c.shX, c.shY - 0.01, 0.01).applyAxisAngle(c.r.Y, c.s.face); const sx = c.s.x + v2.x, sy = c.s.y + v2.y, sz = c.s.z + v2.z, cl = Math.cos(lean) * LEN, sl = Math.sin(lean) * LEN, tx = s.x + Math.sin(s.yaw) * sl - sx, tz = s.z + Math.cos(s.yaw) * sl - sz, dy = sy - (s.y + R + cl), reach = (c.r.armLen[0] + c.r.armLen[1]) + c.r.hand.R.palm * 1.0 + 0.055, h = Math.hypot(tx, tz), mx = Math.sqrt(Math.max(0.01, reach * reach - dy * dy)); if (h > mx) { const k = 1 - mx / h; s.x -= tx * k; s.z -= tz * k; } }
        const lift = s.bump, knock = who === 'goh' ? 0.010 * Math.sin(s.odd) * clamp(c.A) : 0.004 * Math.sin(s.spin * 2) * clamp(c.A); s.lean = lean + (c.grip * 0.095 + 0.020 * c.grip * Math.sin(p.gT * 21) * Math.exp(-p.gT * 3)) * (Math.sin(ty) * (c.s.x - s.x) + Math.cos(ty) * (c.s.z - s.z) > 0 ? 1 : -1) + o * 0.05 * Math.sin(o * Math.PI);
        frame.position.set(s.x, s.y + R + lift, s.z); frame.quaternion.setFromEuler(e1.set(s.lean, s.yaw, knock + (stick > 0 ? 0.05 * Math.sin(stick * Math.PI) : 0), 'YXZ')); near.rotation.x = who === 'goh' ? s.odd : s.spin; far.rotation.x = s.spin + 0.6; top.set(who === 'goh' ? 0 : 0, LEN, 0.006).applyQuaternion(frame.quaternion).add(frame.position); mid.set(0, 0.45, -0.05).applyQuaternion(frame.quaternion).add(frame.position);
        if (tied) {                                                                    // the striped bag is only knotted on, so it hangs straight and swings
          v2.set(-0.150, 0.785, 0.045).applyQuaternion(frame.quaternion).add(frame.position); if (dt > 0 && !fresh) { const ux = (v2.x - tie.px) / dt, uz = (v2.z - tie.pz) / dt, ax = clamp((ux - tie.ux) / dt, -9, 9), az = clamp((uz - tie.uz) / dt, -9, 9), n = Math.ceil(dt / 0.016), h = dt / n; tie.ux = ux; tie.uz = uz; if (!c.dead) for (let i = 0; i < n; i++) { tie.vx += (-52 * tie.x + az * 2.2 - 2.2 * tie.vx) * h; tie.vz += (-52 * tie.z - ax * 2.2 - 2.2 * tie.vz) * h; tie.x = clamp(tie.x + tie.vx * h, -0.5, 0.5); tie.z = clamp(tie.z + tie.vz * h, -0.4, 0.4); } } else if (fresh) tie.x = tie.z = tie.vx = tie.vz = tie.ux = tie.uz = 0;
          tie.px = v2.x; tie.pz = v2.z; tied.position.copy(v2); tied.quaternion.setFromEuler(e1.set(tie.x, s.yaw, tie.z, 'XZY'));
        }
        // hold it: fingers over the bar. Whichever hand is nearer has it; both while it changes sides
        loc(top.x, top.y, top.z, v1); const at = v1.clone(), bar0 = v2.set(1, 0, 0).applyAxisAngle(c.r.Y, s.yaw - c.s.face).clone(), up3 = Math.max(stand, s.carry); s.wR = damp(s.wR, ease((0.155 - at.x) / 0.10), 12, fresh ? 9 : dt); s.wL = damp(s.wL, ease((at.x - 0.045) / 0.10), 12, fresh ? 9 : dt);
        for (const k of 'RL') {
          const m = k === 'R' ? -1 : 1, wt = k === 'R' ? s.wR : s.wL * (1 - c.s.wL); if (wt < 0.01) continue; const arm_ = k === 'R' ? arm : c.armL, sh = V(m * c.shX, c.shY, 0), bar = bar0, hold = at.clone().addScaledVector(bar, (bar.x * m > 0 ? 1 : -1) * 0.030 * Math.min(1, s.wL + s.wR > 1 ? 1 : 0)), f = hold.clone().sub(sh).normalize(); f.addScaledVector(bar, -f.dot(bar)).normalize();
          if (up3 > 0.02) f.lerp(V(f.x * 0.5, -0.30, f.z * 0.5 + 0.55), up3).addScaledVector(bar, -f.dot(bar) * up3).normalize(); const n = V().crossVectors(bar, f); if (up3 > 0.5 ? n.y > 0 : n.z > 0) n.negate();
          const pl = c.r.hand[k].palm * 0.90, wrist = hold.clone().addScaledVector(f, -pl).addScaledVector(n, -0.0245); const q = (s.keep = s.keep || {})[k] || (s.keep[k] = {}); if (own(vm, c.owner) > 0.01 && q.w) { wrist.copy(q.w); f.copy(q.f); n.copy(q.n); } else { q.w = wrist.clone(); q.f = f.clone(); q.n = n.clone(); }
          over(arm_, wt, wrist, f, n, k, 1.12 + 0.16 * c.grip, 1.38 + 0.22 * c.grip, 0.50 + 0.25 * c.grip, V(m * lerp(0.75, 0.42, up3), lerp(-0.42, -1.15, up3), -0.85));
        }
        fresh = false; void group;
      },
      after() {},
      still(x, z, a, lean = 0) { root.visible = true; frame.position.set(x, R, z); frame.quaternion.setFromEuler(e1.set(lean, a, 0, 'YXZ')); if (tied) { tied.position.set(-0.150, 0.785, 0.045).applyQuaternion(frame.quaternion).add(frame.position); tied.rotation.set(0, a, 0); } mid.set(x, 0.5, z); },
    };
  }

  if (who === 'rajan') {
    const m = mesh('parcel'), a = V(), qa = new THREE.Quaternion(), b = V(), qb = new THREE.Quaternion();
    return {
      root, yaw: 0.5, center: () => mid, reset() { fresh = true; }, after() {},
      update(c) {
        const { t, over, arm, loc, vm } = c, k = t.item ? ease(t.stand) : 0, o = own(vm, c.owner);                      // carried like a rifle, one end over the shoulder
        a.set(-(c.shX + 0.110), 0.25 + c.s.y + 0.010 * c.A * Math.cos(2 * 6.283 * (c.s.ph - 0.07)), 0.335).applyAxisAngle(c.r.Y, c.s.face); a.x += c.s.x; a.z += c.s.z; qa.setFromEuler(e1.set(-0.10 + 0.015 * c.A * c.c, c.s.face - 0.22, 0.03, 'YXZ'));
        if (t.item) { const mv = c.s.room * 0.05 + c.grip * 0.07; b.set(t.item.x + (c.s.x - t.item.x) * mv, 0, t.item.z + (c.s.z - t.item.z) * mv); const l = 0.035 - 0.05 * c.grip; qb.setFromEuler(e1.set(l + o * 0.20, t.item.yaw, 0, 'YXZ')); a.lerp(b, k); a.y += Math.sin(k * Math.PI) * 0.02; qa.slerp(qb, k); }
        m.position.copy(a); m.quaternion.copy(qa); mid.set(0, 0.68, 0).applyQuaternion(qa).add(a);
        const h = lerp(0.84, 1.315, k); v1.set(lerp(-0.02, 0.0, k), h, 0.0).applyQuaternion(qa).add(a); loc(v1.x, v1.y, v1.z, v1); const side = V(-0.128, 0, 0).applyQuaternion(qa).applyAxisAngle(c.r.Y, -c.s.face), front = V(0, 0, 0.070).applyQuaternion(qa).applyAxisAngle(c.r.Y, -c.s.face); const n = side.clone().normalize().negate(), f = front.clone().normalize().add(V(0, 0.18, 0)).normalize(); side.multiplyScalar(1.17); front.multiplyScalar(-0.35).add(side);            // the arm goes round the outside, the fingers come over the edge
        if (k > 0) { const to = V(-c.shX, 0, 0.02).sub(v1).setY(0).normalize(), f2 = to.clone().negate().add(V(0, -0.16 - 0.35 * c.grip, 0)).normalize(); f.lerp(f2, k).normalize(); n.lerp(V(0, -1, 0), k).normalize(); front.lerp(to.multiplyScalar(0.012).add(V(0, 0.018, 0)), k); }
        const w = v1.clone().add(front).addScaledVector(f, -c.r.hand.R.palm * lerp(0.8, 0.62, k)); if (o > 0.01 && this.w) { w.copy(this.w); } else this.w = w.clone(); over(arm, 1, w, f, n, 'R', lerp(0.85, 0.30, k) + 0.45 * c.grip, lerp(1.05, 0.65, k) + 0.45 * c.grip, 0.30, V(lerp(-1, -0.45, k), lerp(-0.5, -0.6, k), lerp(-0.9, -1, k))); fresh = false; const across_ = k * lerp(0, 1, Math.max(c.grip, c.s.stare > 3 ? 0.0 : 0));
        if (across_ > 0.01) {                                                           // and the other hand comes across when he does not trust you
          const y2 = 1.13; v1.set(0, y2, 0).applyQuaternion(qa).add(a); loc(v1.x, v1.y, v1.z, v1); const to = V(c.shX, 0, 0.05).sub(v1).setY(0).normalize(), across = V(-to.z, 0, to.x); if (across.x > 0) across.negate(); const f3 = across.clone().multiplyScalar(0.8).add(V(0, 0.42, 0)).addScaledVector(to, -0.25 - 0.1 * c.grip).normalize(), n3 = to.clone().negate(), w3 = v1.clone().addScaledVector(to, 0.098).addScaledVector(across, -0.055).addScaledVector(f3, -c.r.hand.L.palm * 0.55); if (o > 0.01 && this.w3) w3.copy(this.w3); else this.w3 = w3.clone();
          over(c.armL, across_ * (1 - c.s.wL), w3, f3, n3, 'L', 0.40 + 0.30 * c.grip, 0.50 + 0.35 * c.grip, 0.3, V(0.8, -1, -0.2));
        }
      },
      still(x, z, y) { m.position.set(x, 0, z); m.rotation.set(0, y, 0); },
    };
  }

  // supper: two bags from one hand, and the hand does the walking for them
  const bag = mesh('supper'), cup = mesh('drink'), sw = [{ x: 0, z: 0, vx: 0, vz: 0, w: 6.4 }, { x: 0, z: 0, vx: 0, vz: 0, w: 7.6 }], last = V(), vel = V(), acc = V(), h = V(); let lock = null;
  return {
    root, yaw: 0, center: () => mid, reset() { fresh = true; lock = null; },
    update(c) {
      const care = clamp(c.A), g = c.grip, y = lerp(c.shY - 0.44, c.shY - 0.30, care * (0.4 + 0.6 * c.hurry)) + 0.06 * g + 0.006 * c.A * c.c, pos = V(-(c.shX + lerp(0.045, 0.030, care)), y, lerp(0.13, 0.27, care) + 0.02 * c.s.room); c.over(c.arm, 1, pos, V(-0.12, -0.42, 1), V(0.25, -1, -0.35), 'R', 0.95 + 0.3 * g, 1.15 + 0.3 * g, 0.55, V(-0.5, -0.6, -1));
    },
    after(c) {
      const { r, s, dt, dead, vm, owner, A } = c, H = r.P[r.I.finaR], K = r.P[r.I.idxbR]; h.copy(H).lerp(r.P[r.I.finbR], 0.6).applyAxisAngle(r.Y, s.face); h.x += s.x; h.z += s.z; h.y += s.y - 0.012; if (fresh) { last.copy(h); vel.set(0, 0, 0); sw.forEach((b) => { b.x = b.z = b.vx = b.vz = 0; }); }
      if (dt > 0) { v1.copy(h).sub(last).divideScalar(dt); acc.copy(v1).sub(vel).divideScalar(dt).clampLength(0, 14); vel.copy(v1); last.copy(h); }
      const damped = lerp(1.1, 7, clamp(A)); let n = Math.min(4, Math.ceil(dt / 0.016)) || 0; const o = owner && vm.loss ? vm.loss.t - 2.45 : -1;
      for (const b of sw) { if (o > 0) { const a = ease(o / 1.6) * 0.34 * Math.sin(o * 3.3); b.x = a; b.z = 0; b.vx = b.vz = 0; } else if (!dead) for (let i = 0; i < n; i++) { const d = dt / n; b.vx += (-b.w * b.w * b.x + acc.z * 3.2 * (1 - 0.6 * clamp(A)) - damped * b.vx) * d; b.vz += (-b.w * b.w * b.z - acc.x * 3.2 * (1 - 0.6 * clamp(A)) - damped * b.vz) * d; b.x = clamp(b.x + b.vx * d, -0.6, 0.6); b.z = clamp(b.z + b.vz * d, -0.5, 0.5); } }
      if (o > 0) q2.setFromEuler(e1.set(0, 0, 0)); bag.position.copy(h); bag.quaternion.setFromEuler(e1.set(sw[0].x, s.face + 0.5, sw[0].z, 'XZY')); v1.copy(K).applyAxisAngle(r.Y, s.face); v2.set(0.075, 0.004, 0.035).applyAxisAngle(r.Y, s.face); cup.position.copy(h).add(v2); cup.quaternion.setFromEuler(e1.set(sw[1].x, s.face - 0.3, sw[1].z, 'XZY')); mid.copy(h).y -= 0.18; fresh = false;
    },
    still(x, z, y) { bag.position.set(x, 0.31, z); cup.position.set(x + 0.12, 0.24, z); void y; },
  };
}
