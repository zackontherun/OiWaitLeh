// The loud moments. Nothing is ever laid over the picture: whoever comes, comes through the lift, in its light, at the lens that has watched all night.
// createAttack({ THREE, people }) -> update(vm, dt, { still, soft }) after people.update. Returns what the rest of the picture must do about it:
//   { on, lights: 0..1 left of the cabin lamps, gap: 0..1 how far the leaves are forced, lamp: { x, y, z, k, warm }, roll, zoom, push, near }
// Order of every one of them: the sound goes, the light goes, a breath of nothing, a shape that does not move, and only then the run.
import { clamp, lerp, ease } from './kit.js';
import { longHair } from './hair.js';
const REST = () => ({ on: false, lights: 1, gap: 0, lamp: null, roll: 0, zoom: 1, push: 0, black: 0, run: false });
export const RUSH = { copy: 4.55, ghost: 1.55, hold: .95 };            // seconds into each at which it reaches you. The sound is cut to these
const HER = new Set(['pontianak', 'alone', 'tall']);

export function createAttack({ THREE, people }) {
  const to = new THREE.Vector3(), out = REST(); let who = null, cam = 6, lens = { x: 0, y: 0 };
  const away = () => { if (who) { people.pose(who, null); who = null; } };
  // stand them so that the head is exactly there, whatever the body has to do about it
  function put(name, x, y, z, o) {
    if (who && who !== name) away(); who = name; const p = people.pose(name, { x, z, face: o.face || 0, item: { x: x + .12, z: z + .05 }, mine: true }); if (!p) return false;
    if (name === 'her' && !p.long) p.group.traverse((m) => { if (m.isMesh && !p.long && m.geometry === p.kit.hair) { p.long = longHair(THREE, p.kit.hair); m.material = m.material.clone(); m.material.visible = false; m.castShadow = false; m.add(p.long); } });
    p.p.wrong = o.wrong; p.p.reach = o.reach || 0; p.p.shake = o.shake || 0; p.p.gape = o.gape || 0; p.p.look = 'you'; p.vm.cabinDark = o.dim ?? .4; p.group.rotation.set(o.pitch || 0, o.face || 0, o.tilt || 0, 'YXZ'); p.update(p.p, p.vm, 1 / 60, {}, () => null); p.group.rotation.set(o.pitch || 0, o.face || 0, o.tilt || 0, 'YXZ');
    p.group.updateMatrixWorld(true); p.eyes(to); p.group.position.x += x - to.x; p.group.position.y += y - to.y; p.group.position.z += z - to.z; p.thing.root.visible = false; return true;
  }
  // t: seconds from the start of the run. It covers the lift in an eighth of a second, stops so that you have to look at it, and then comes the rest of the way
  function run(name, t, from, side) {
    const k = ease(clamp(t / .13)), last = ease(clamp((t - .56) / .12)), D = lerp(lerp(1.12, .98, clamp(t / .56)), .33, last), j = t > .08 ? .7 + .6 * last : 0, z = lerp(from.z, cam - D, k), mx = lens.x * D, my = 1.42 + lens.y * D;
    const x = lerp(from.x, mx, k) + j * .008 * D * Math.sin(t * 91), y = lerp(from.y, my, k) + j * .007 * D * Math.sin(t * 73 + 1);
    out.on = put(name, x, y, z, { wrong: 1, reach: ease(clamp(t / .1)), shake: j, gape: .7 * last, face: lerp(from.face || 0, 0, k), tilt: side * .16 * k + j * .05 * Math.sin(t * 57), pitch: .10 * k, dim: .15 }) || out.on;
    out.lamp = { x: side * -.22, y: my - .16, z: cam - D + .36, k: lerp(.34, .20, last) * clamp(t / .05), warm: 0 }; out.roll = side * .10 * ease(clamp(t / .18)) + .02 * Math.sin(t * 63) * Math.exp(-t * 3); out.zoom = 1 + .10 * k; out.lights = .10; out.run = true;
  }
  return { get out() { return out; }, update(vm, dt, { still = false, soft = false, view = null } = {}) {
    Object.assign(out, REST()); if (view) { cam = view.z; lens = view; } const s = vm.scare, l = vm.phase === 'loss' ? vm.loss : null, gentle = still || soft;
    if (l) {
      const copy = !l.cause || l.cause === 'copy', at = copy ? RUSH.copy : RUSH.ghost, t = l.t - at, name = HER.has(l.who) || HER.has(l.cause) ? 'her' : l.as || l.who, side = l.t && (l.who || '').length % 2 ? 1 : -1;
      if (t < -1.35 || t > RUSH.hold + .02) return away(), out;
      const wait = ease(clamp((t + 1.05) / .7)), from = { x: side * .10, y: copy ? 1.40 : 1.44, z: 3.3 };
      if (gentle) { const a = ease(clamp((t + 1) / .9)) * (1 - ease(clamp((t - .2) / .5))); out.on = put(name, 0, 1.40, cam - 1.5, { wrong: 1, dim: .5 }); out.lamp = { x: .2, y: 1.0, z: cam - 1.2, k: .35 * a, warm: 1 }; out.lights = 0; return out; }
      if (l.quiet && t >= -.25) { away(); out.lights = 0; return out; }                       // every other time it only stands there, and then there is nothing to see
      if (t < 0) { out.on = put(name, from.x, from.y, from.z, { wrong: .85, dim: .97 - .12 * wait, tilt: side * .05 }); out.lamp = { x: 0, y: .92, z: 4.0, k: .10 * wait, warm: 1 }; out.lights = 0; return out; }      // only the button is lit, and there is somebody between you and it
      run(name, t, from, side); return out;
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
      out.on = put(name, .02, 1.42 , lerp(-.5, -.03, a), { wrong: 1, dim: .3, tilt: .07 * a }); out.lamp = { x: .03, y: 1.2, z: .8, k: .8 * a, warm: 0 }; if (!still) out.zoom = 1 + .12 * open; return out;
    }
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
    away(); return out;
  } };
}
