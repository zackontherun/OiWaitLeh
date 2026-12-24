// The dead. createGhosts({ THREE, assets, people }) -> { group, update(vm, dt, ctx), overlay, overlayCamera, glass(vm), prepare() }
//
// group    world space, child of the people's lit root. Pontianak: cards path traced from the game camera, three lamps in three channels, relit by scene/lights.js each frame.
//          The tall one: real geometry. Fingers: one instanced finger, bent in the shader. Omen: strands on the cabin light. Scratch: five lines on the glass.
//          She is only ever moved while vm.dip is near 1, because her card is transparent by then; nothing here animates her in the light except her hair.
// overlay  close shots, 1 unit = screen height. Alpha 1 and black round the picture, so it never has an edge. Runs off vm.loss.t (0.15 s, a copy at 3.2 s) and vm.scare 'slam'.
// glass()  what is at the door's glass strips while the doors are shut, for 'stare', 'follow', 'slam', 'scratch' -> null, or
//          { texture, uv: [u0, v0, u1, v1], x, y: centre of the card in metres at the doors, scale: its height in metres, aspect: width / height, dark: 0..1 }
//          Cells, head to waist with soft alpha: columns ordinary | wrong | pressed; rows goh, rajan, sim, nurul, pontianak. The set artist masks it to the strips and slides it with the floors.
//          The glass is only 2 x 17 cm, so 'slam' is told by the overlay: the doors go black and the face hits the whole picture. The strips show an eye each.
// ctx.soft no lunges and no cuts: the same pictures come and go slowly. ctx.reduced: the same, and nothing sways.
import { SLOTS } from '../shared/plan.js';
import { picture, lampsOf, clamp, ease, lerp } from './ghosts/kit.js';
import { makePale, makePetals, makeOmen, makeScratch } from './ghosts/pale.js';
import { makeTall } from './ghosts/tall.js';
import { makeGrip } from './ghosts/fingers.js';
import { makeClose } from './ghosts/close.js';
const EYE = { goh: 1.42, rajan: 1.60, sim: 1.52, nurul: 1.49, pontianak: 1.55 }, ROW = { goh: 0, rajan: 1, sim: 2, nurul: 3, pontianak: 4, tall: 4 }, SEEN = ['stare', 'follow', 'slam', 'scratch'];

export async function createGhosts({ THREE, assets }) {
  const group = new THREE.Group(); group.name = 'ghosts'; const [cards, door, faces, sill] = await Promise.all(['ghosts_cards.webp', 'ghosts_door.webp', 'ghosts_glass.webp', 'ghosts_sill.webp'].map((n) => picture(assets, n).catch(() => null)));
  const close = makeClose(assets), lamps = () => lampsOf(group), parts = [], use = (p) => { if (p.bind) p.bind(lamps); group.add(p.group || p.mesh); (p.group || p.mesh).visible = false; parts.push(p); return p; };
  const pale = cards && use(makePale(cards, sill)), petals = use(makePetals()), omen = door && use(makeOmen(door)), scratch = use(makeScratch()), tall = door && use(makeTall(door)), grip = use(makeGrip()); let t = 0;
  group.add(close.warmer); close.load();                                              // the big pictures arrive while the title is up
  return {
    group, overlay: close.scene, overlayCamera: close.camera,
    update(vm, dt, ctx = {}) {
      dt = Math.min(dt || 0, .1); t += dt; const soft = !!ctx.soft, still = !!ctx.reduced, show = ctx.shot === undefined || ctx.shot === 'ride' || ctx.shot === 'loss' || ctx.shot === 'evidence'; group.visible = show; if (!show) { close.warmer.visible = false; close.scene.children[0].visible = false; return; }
      const tt = still ? 0 : t; if (pale) pale.update(vm, tt, soft); petals.update(vm, t, still); if (omen) omen.update(vm, tt, dt, still); scratch.update(vm, dt); if (tall) tall.update(vm, tt, dt, soft || still); grip.update(vm, tt, soft); if (ctx.shot !== 'evidence') close.update(vm, dt, { soft, reduced: still }); else close.scene.children[0].visible = false;
    },
    glass(vm) {
      const w = vm.hush; if (faces && w && w.on) {                    // between floors, where nobody can stand. Only the button shows it, and it is nearer each time you look
        const n = Math.min(4, w.step), k = [1.0, 1.25, 1.6, 2.0, 2.5][n], col = n > 1 ? 1 : 0, r = ROW[w.who] ?? 0, lit = vm.button.down ? 1 : 0, x = SLOTS[w.who].x > 0 ? -.265 : .265; w.seen = (w.seen || 0) + (lit - (w.seen || 0)) * .12;
        return { texture: faces, uv: [col / 3 + .002, 1 - (r + 1) / 5 + .002, (col + 1) / 3 - .002, 1 - r / 5 - .002], x, y: (EYE[w.who] || 1.44) - .335 * k, scale: 1.07 * k, aspect: 150 / 535, dark: 1 - .92 * w.seen * ease((w.t - .6) / 1.2) };
      }
      const s = vm.scare; if (!faces || !s || !SEEN.includes(s.kind)) return null; const r = ROW[s.who] ?? 4, side = s.side || 1, u = clamp(s.t / (s.dur || 1)); const eye = EYE[s.who] || 1.44; let col = 0, k = 1.15, x = side * .265, dark = 0;
      if (s.kind === 'stare') { dark = 1 - .92 * ease(u / .16) * (1 - ease((u - .88) / .12)); k = 1.12 + .08 * u; }
      else if (s.kind === 'follow') { const n = Math.min(2, Math.floor(u * 3)); col = n === 2 ? 1 : 0; k = [1.0, 1.35, 2.0][n]; dark = [.30, .12, 0][n]; x = side * (.265 + [0, 0, .05][n]); }
      else if (s.kind === 'slam') { col = 2; k = 2.6; dark = .1 + .9 * ease((u - .8) / .2); }
      else { k = 1.2; dark = .35 + .65 * ease((u - .84) / .16); }
      return { texture: faces, uv: [col / 3 + .002, 1 - (r + 1) / 5 + .002, (col + 1) / 3 - .002, 1 - r / 5 - .002], x, y: eye - .335 * k, scale: 1.07 * k, aspect: 150 / 535, dark };
    },
  };
}
