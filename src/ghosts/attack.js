// The loud moments. Nothing is ever laid over the picture: whoever comes, comes through the lift, in its light, at the lens that has watched all night.
// createAttack({ THREE, people }) -> update(vm, dt, { still, soft }) after people.update. Returns what the rest of the picture must do about it:
//   { on, lights: 0..1 left of the cabin lamps, gap: 0..1 how far the leaves are forced, lamp: { x, y, z, k, warm }, roll, zoom, push, near }
// Order of every one of them: the sound goes, the light goes, a breath of nothing, a shape that does not move, and only then the run.
import { clamp, lerp, ease } from './kit.js';
import { longHair } from './hair.js';
const REST = () => ({ on: false, lights: 1, gap: 0, lamp: null, roll: 0, zoom: 1, push: 0, black: 0, run: false, sag: 0 });
export const RUSH = { copy: 4.55, ghost: 1.55, hold: .62 };            // seconds into each at which it reaches you. The sound is cut to these
export const ROOF = [.7, 1.65, 2.6, 3.55, 5.0, 5.35, 5.7];                    // four steps across, a stop above you, and three knocks
const HER = new Set(['pontianak', 'alone', 'tall']);

export function createAttack({ THREE, people }) {
  const to = new THREE.Vector3(), out = REST(); let who = null, own = null, cam = 6, lens = { x: 0, y: 0 };
  const away = () => { if (who) { const p = people.pose(who, null); if (p) p.uniforms.uPane.value = 0; who = null; } };
  const halo = (p, h) => { const H = p.uniforms.uHalo.value; h ? H.set(h.x, h.y, h.z, h.r) : H.set(0, 0, 0, 0); };
  // stand them so that the head is exactly there, whatever the body has to do about it
  function put(name, x, y, z, o) {
    if (who && who !== name) away(); who = name; const p = people.pose(name, { x, z, face: o.face || 0, item: { x: x + .12, z: z + .05 }, mine: true, as: own === name ? own : null }); if (!p) return false;
    if (name === 'her' && !p.long) p.group.traverse((m) => { if (m.isMesh && !p.long && m.geometry === p.kit.hair) { p.long = longHair(THREE, p.kit.hair, p.uniforms.uPane); m.material = m.material.clone(); m.material.visible = false; m.castShadow = false; m.add(p.long); } });
    p.p.wrong = o.wrong; p.p.shape = o.shape ?? 1; p.p.mouth = o.mouth; p.p.slack = o.reach ? 0 : 1; p.p.reach = o.reach || 0; p.p.shake = o.shake || 0; p.p.gape = o.gape || 0; p.p.look = 'you'; p.vm.cabinDark = o.dim ?? .4; p.group.rotation.set(o.pitch || 0, o.face || 0, o.tilt || 0, 'YXZ'); p.update(p.p, p.vm, 1 / 60, {}, () => null); p.group.rotation.set(o.pitch || 0, o.face || 0, o.tilt || 0, 'YXZ');
    p.group.scale.setScalar(o.scale || 1); p.group.updateMatrixWorld(true); p.eyes(to); p.group.position.x += x - to.x; p.group.position.y += y - to.y; p.group.position.z += z - to.z; p.thing.root.visible = false; if (p.kit.bare) { if (!p.lip) p.group.traverse((m) => { if (m.isMesh && m.geometry === p.kit.hair) p.lip = m; }); if (p.lip) p.lip.geometry = o.wrong > .5 ? p.kit.bare : p.kit.hair; } halo(p, o.halo || (name === 'her' && !o.pane ? { x, y: y - .04, z, r: .46 } : null));      // of her, only hair and a face come out of the dark. Never what she is wearing
    p.uniforms.uPane.value = o.pane || 0; return true;
  }
  // t: seconds from the start of the run. It covers the lift in an eighth of a second and stops so that you have to look at it. Then the light finds the other eye.
  // No grin and nothing below the jaw: one side of a face, a mouth that has come open too far, and the dark it is standing in
  // Only ever one eye and what is round it: a whole face held in the light is a mask
  function run(name, t, from, side, over = 0) {      // over: it hangs from the ceiling, and looks at you upside down
    if (t < .10) { away(); out.lights = 0; out.run = true; return; }                 // black first. Nobody sees it cross the floor
    const k = ease(clamp(t / .13)), last = ease(clamp((t - .56) / .10)), D = lerp(lerp(1.02, .92, clamp(t / .56)), .60, last), j = t > .08 ? .5 + .7 * last : 0, z = lerp(from.z, cam - D, k), mx = lens.x * D - side * .035 * k, my = 1.42 + lens.y * D + .02 * k;
    const x = lerp(from.x, mx, k) + j * .006 * D * Math.sin(t * 91), y = lerp(from.y, my, k) + j * .005 * D * Math.sin(t * 73 + 1);
    out.on = put(name, x, y, z, { wrong: 1, shape: .30, mouth: -.6, reach: ease(clamp(t / .1)) * (1 - last), shake: j, gape: .12 + .75 * last, face: lerp(from.face || 0, side * -.16, k), tilt: over * Math.PI + side * .20 * k + j * .04 * Math.sin(t * 57), pitch: .12 * k, dim: .05,
      halo: { x: x + (over ? -1 : 1) * side * .034, y: y - lerp(0, .012, last), z: z + .06, r: name === 'her' ? .115 : lerp(.072, .088, last) } }) || out.on;
    out.lamp = { x: x + side * .20, y: my - .20, z: cam - D + .30, k: lerp(.36, .24, last) * clamp(t / .05), warm: 0 }; out.roll = side * .08 * ease(clamp(t / .18)) + .015 * Math.sin(t * 63) * Math.exp(-t * 3); out.zoom = 1 + .06 * k; out.lights = .04; out.run = true;
  }
  return { get out() { return out; }, update(vm, dt, { still = false, soft = false, view = null } = {}) {
    Object.assign(out, REST()); if (view) { cam = view.z; lens = view; } const s = vm.scare, l = vm.phase === 'loss' ? vm.loss : null, gentle = still || soft;
    own = (l && l.as) || null; if (l) {
      const copy = !l.cause || l.cause === 'copy', at = copy ? RUSH.copy : RUSH.ghost, t = l.t - at, name = HER.has(l.who) || HER.has(l.cause) ? 'her' : l.as || l.who, side = l.t && (l.who || '').length % 2 ? 1 : -1;
      if (t < -1.35 || t > RUSH.hold + .02) return away(), out;
      const wait = ease(clamp((t + 1.05) / .7)), from = { x: side * .10, y: copy ? 1.40 : 1.44, z: 3.3 };
      if (gentle) { const a = ease(clamp((t + 1) / .9)) * (1 - ease(clamp((t - .2) / .5))); out.on = put(name, 0, 1.40, cam - 1.5, { wrong: 1, dim: .5 }); out.lamp = { x: .2, y: 1.0, z: cam - 1.2, k: .35 * a, warm: 1 }; out.lights = 0; return out; }
      if (l.quiet && t >= -.25) { away(); out.lights = 0; return out; }                       // every other time it only stands there, and then there is nothing to see
      if (t < 0) { out.on = put(name, from.x, from.y, from.z, { wrong: .85, dim: .97 - .12 * wait, tilt: side * .05 }); out.lamp = { x: 0, y: .92, z: 4.0, k: .10 * wait, warm: 1 }; out.lights = 0; return out; }      // only the button is lit, and there is somebody between you and it
      run(name, t, from, side, l.cause === 'between' ? 1 : 0); return out;
    }
    // One too many. The same dark, the same back, and this time it does not turn round. You are left to look at it
    if (s && s.kind === 'extra') {
      const name = HER.has(s.who) ? 'her' : s.who, side = s.side || 1, end = s.dur - .9, gone = clamp((s.t - end) / .12); if (s.t < .9) { out.lights = 1 - ease(clamp(s.t / (gentle ? .6 : .06))); return away(), out; }
      if (gone >= 1) { away(); out.lights = ease(clamp((s.t - end - .45) / .35)); return out; }
      out.lights = .20 * ease(clamp((s.t - .9) / .5)) * (1 - gone); out.on = put(name, side * .06, 1.44 - .02 * ease(clamp((s.t - 3) / 1.6)), 3.5, { face: Math.PI, wrong: 0, dim: .55, tilt: side * .10 * ease(clamp((s.t - 3) / 1.6)) }); out.lamp = { x: 0, y: 1.0, z: 4.6, k: .16 * (1 - gone), warm: 1 }; return out;      // only the head goes over, very slowly, listening
    }
    // The doors part by themselves where there is no floor. A hand's width of black, and after a while you see that it is not all black
    if (s && s.kind === 'ajar') {
      const name = HER.has(s.who) ? 'her' : s.who, open = ease(clamp((s.t - .3) / 1.3)) * (1 - ease(clamp((s.t - s.dur + 1) / .85))), a = ease(clamp((s.t - 2.2) / 1.5)) * open; out.gap = .20 * open; out.lights = lerp(1, .12, open);
      out.on = put(name, .02, 1.42 , lerp(-.5, -.03, a), { wrong: 1, shape: .45, mouth: -.3, dim: .3, tilt: .07 * a, pane: -Math.max(.001, .56 * out.gap) }); out.lamp = { x: .03, y: 1.2, z: .8, k: .8 * a, warm: 0 }; if (!still) out.zoom = 1 + .12 * open; return out;
    }
    // It comes back. The doors are shut, the lift has not moved, and for a while the glass is only glass
    if (s && s.kind === 'glass') {
      const name = HER.has(s.who) ? 'her' : s.who, side = s.side || 1, t = s.t - s.at, end = s.dur - .5; out.lights = lerp(1, .42, ease(clamp(s.t / 1.2)));
      if (t < 0) { if (!still) out.zoom = 1 + .10 * ease(clamp(s.t / s.at)); return away(), out; }
      const gone = clamp((s.t - end) / .08), hit = Math.exp(-t * 6); if (gone >= 1) { away(); out.lights = ease(clamp((s.t - end - .2) / .3)); return out; }
      out.lights = .16 * (1 - gone); out.zoom = still ? 1 : 1.10 + .12 * clamp(t / 1.6) + .03 * hit; out.roll = still ? 0 : side * .012 * hit * Math.sin(t * 70);
      out.on = put(name, side * .262, 1.42 - .012 * t, lerp(-.05, .10, ease(clamp(t / .07))), { wrong: 1, shape: .30, mouth: -.6, gape: .1 + .6 * ease(clamp((t - .7) / .9)), reach: gentle ? 0 : 1, face: side * -.12, tilt: side * .10 * ease(clamp((t - .4) / 1.4)), dim: .2, pane: 1 }); out.lamp = { x: side * .10, y: 1.25, z: .75, k: (gentle ? .35 : .85) * (1 - gone), warm: 0 }; return out;
    }
    // Somebody is walking about on top of the lift. The light shows you where
    if (s && s.kind === 'roof') { let d = 0; for (const at of ROOF.slice(0, 4)) d = Math.max(d, clamp((s.t - at) / .05) * Math.exp(-Math.max(0, s.t - at) * 3.2)); out.lights = (1 - .78 * d) * lerp(1, .62, ease(clamp(s.t / .8)) * (1 - ease(clamp((s.t - s.dur + .7) / .6)))); return away(), out; }
    // The light goes, and comes back low, and everybody you were kind to has turned round
    if (s && s.kind === 'faces') { const end = s.dur - .9; out.lights = s.t < .9 ? 1 - ease(clamp(s.t / (gentle ? .6 : .06))) : s.t < end ? .26 * ease(clamp((s.t - .9) / .7)) : s.t < end + .45 ? .26 * (1 - clamp((s.t - end) / .08)) : ease(clamp((s.t - end - .45) / .4)); out.lamp = s.t > .9 && s.t < end ? { x: 0, y: 1.1, z: 4.4, k: .16 * ease(clamp((s.t - 1.4) / 1.2)), warm: 1 } : null; return away(), out; }
    if (s && s.kind === 'slam') {
      const name = HER.has(s.who) ? 'her' : s.who, side = s.side || 1, inside = s.mode === 'inside', at = s.at, t = s.t - at;
      if (t > RUSH.hold) { away(); out.black = 1 - ease(clamp((t - RUSH.hold - .22) / .3)); out.lights = 1 - out.black; return out; }
      if (gentle) { const a = ease(clamp(s.t / (at * .8))) * (1 - ease(clamp((t - .1) / .5))); out.on = put(name, side * .1, 1.42, 3.0, { wrong: 1, dim: 1 - .5 * a }); out.lamp = { x: 0, y: 1, z: 3.6, k: .3 * a, warm: 1 }; out.lights = 1 - .9 * a; return out; }
      if (inside) {                                               // out go the lights. When they come back there is one more, with its back to you
        if (s.t < .9) { out.lights = 1 - ease(clamp(s.t / .06)); return away(), out; }
        if (t < 0) { const turn = ease(clamp((t + .42) / .40)); out.lights = .20 * ease(clamp((s.t - .9) / .5)); out.on = put(name, side * .06, 1.44, 3.5, { face: Math.PI * (1 - turn), wrong: turn, dim: .55 }); out.lamp = { x: 0, y: 1.0, z: 4.6, k: .16, warm: 1 }; return out; }
        run(name, t, { x: side * .06, y: 1.44, z: 3.5 }, side); return out;
      }
      const g = ease(clamp(s.t / .07)); out.gap = .34 * g + .02 * Math.sin(s.t * 80) * g; out.lights = lerp(1, .30, g);              // the leaves are forced, and it is standing in the gap
      if (t < 0) { out.on = put(name, .01 * Math.sin(s.t * 70), 1.42, -.02, { wrong: ease(clamp((s.t - .1) / .4)), reach: .5 * g, shake: .5, dim: .3 }); out.lamp = { x: 0, y: 1.1, z: 1.1, k: 1.3 * g, warm: 0 }; out.zoom = 1 + .5 * ease(clamp(s.t / at)); return out; }
      run(name, t, { x: 0, y: 1.42, z: -.02 }, side); out.gap = .34; return out;
    }
    // In the glass of the doors, over your shoulder. No sound to it, no cue: she is a little nearer each time, and nobody has said she is there
    const b = vm.behind; if (b && b.a > .01 && vm.phase === 'travel') {
      const a = ease(b.a), side = vm.night % 2 ? 1 : -1, size = lerp(.34, 1.45, b.k * b.k * .75 + b.k * .25); out.sag = .72 * a;
      out.on = put('her', side * lerp(.318, .352, b.k), lerp(1.45, 1.47, b.k), .05, { scale: size, wrong: .8, shape: .22, mouth: -.35, gape: .10 * b.k, tilt: side * lerp(.02, .20, b.k), face: side * -.10, dim: 0, pane: a * lerp(.13, .34, b.k) }); return out;
    }
    away(); return out;
  } };
}
