// The lift's own camera, on a small screen beside the indicator. It looks back from over the doors: at your neighbours, and at whoever is holding the button.
// Nearly always it tells the truth. What it adds between floors is never a clue and never costs you anything. Drawn small, and only about fifteen times a second.
import * as THREE from 'three';
import { makeYou, makePale } from '../characters/you.js';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const SCREEN = { x: -.652, y: 2.303, z: .16, w: .67, h: .50 };
const FRAG = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D t; uniform float uTime, uSnow, uOn; float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main(){ vec2 q = vUv - .5; vec2 uv = .5 + q * (1. + .16 * dot(q, q)); float row = floor(uv.y * 96.), n = floor(uTime * 12.); uv.x += (h(vec2(row, n)) - .5) * (.004 + .16 * uSnow * step(.7, h(vec2(floor(row / 7.), n + 3.)))); vec3 c = texture2D(t, uv).rgb; c = pow(max(c, 0.), vec3(.56)); float g = dot(c, vec3(.3, .59, .11)); c = mix(vec3(g), c, .80) * vec3(.92, 1.04, .96) * 1.02 + vec3(.012, .020, .017);
float s = h(vec2(floor(uv.x * 128.), row) + n); c = mix(c, vec3(s * .55), clamp(uSnow, 0., 1.)) + (s - .5) * .045; c *= .86 + .14 * step(.5, fract(uv.y * 48.)); c *= 1. - 1.5 * dot(q, q); gl_FragColor = vec4(c * uOn, 1.); }`;
export function createCctv(R, setS) {
  const rt = new THREE.WebGLRenderTarget(256, 192, { samples: 0 }), S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 4 / 3, .05, 12); cam.position.set(-.42, 2.75, -1.15); cam.lookAt(.02, .92, 1.30);
  const walls = []; const wall = (w, h, c, p, r) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); walls.push([m.material, m.material.color.clone()]); m.position.set(...p); m.rotation.set(...r); S.add(m); return m; };
  wall(2.3, 3.2, 0x39403a, [0, 0, 1.5], [-Math.PI / 2, 0, 0]); wall(2.3, 2.4, 0x68716a, [0, 1.2, 3.0], [0, 0, 0]); wall(3.2, 2.4, 0x5b635d, [1.12, 1.2, 1.5], [0, Math.PI / 2, 0]); wall(3.2, 2.4, 0x5b635d, [-1.12, 1.2, 1.5], [0, Math.PI / 2, 0]); wall(2.1, .05, 0x8d958d, [0, .92, 2.95], [0, 0, 0]);
  const sun = new THREE.DirectionalLight(0xf2f4e4, 2.6); sun.position.set(-.3, 3, .2); const hemi = new THREE.HemisphereLight(0xe8efe4, 0x2c302c, 1.5); S.add(sun, hemi);
  const you = makeYou(THREE, true), other = makeYou(THREE, true), pale = makePale(THREE); for (const o of [you, other, pale]) S.add(o.group);
  const U = { t: { value: rt.texture }, uTime: { value: 0 }, uSnow: { value: 0 }, uOn: { value: 1 } }, screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w - .07, SCREEN.h - .07), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: FRAG, uniforms: U }));
  const shellM = new THREE.MeshBasicMaterial({ color: 0x0d0f0e }), lipM = new THREE.MeshBasicMaterial({ color: 0x1b1f1d }), box = new THREE.Group(), slab = (w, h, z, m) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.z = z; box.add(o); return o; };
  slab(SCREEN.w, SCREEN.h, 0, lipM); slab(SCREEN.w - .016, SCREEN.h - .016, .001, shellM); const lampM = new THREE.MeshBasicMaterial({ color: 0xff2010 }), dot = slab(.012, .012, .003, lampM); dot.position.set(SCREEN.w / 2 - .03, -SCREEN.h / 2 + .018, .003); screen.position.z = .002; box.add(screen); box.position.set(SCREEN.x, SCREEN.y, SCREEN.z); setS.add(box);
  // the neighbours' own materials expect the lift's lens and lamps. On here they wear plain ones with the same pictures
  const plain = new Map(), swap = []; const dull = (m) => { let p = plain.get(m); if (!p) { p = new THREE.MeshLambertMaterial({ map: m.map || null, color: m.map ? 0xffffff : m.color || 0x888888, side: THREE.DoubleSide, alphaTest: m.alphaTest || 0, vertexColors: !!m.vertexColors }); plain.set(m, p); } return p; };
  let wait = 0, was = '', snow = 0, arm = 0, turn = 0; const eye = new THREE.Vector3();
  return { box, debug: { rt, cam }, you,
    // k: light left in the cabin. people: { group } as the lift has them. o: { quick, still, wave }
    update(vm, dt, { people, show, k, still, slow, wave = 0, t }) {
      box.visible = show; if (!show) return; const feed = vm.feed || null, kind = feed && feed.on ? feed.kind : ''; U.uTime.value = still ? 0 : t % 60; if (kind !== was) { was = kind; snow = still ? 0 : 1; } snow = Math.max(0, snow - dt * 2.6); U.uSnow.value = Math.max(snow, .85 * clamp((vm.cabinDark || 0) - .5) * 2 * (still ? .3 : 1)); U.uOn.value = .74 + .16 * clamp(k);
      const e = .22 + .78 * clamp(k * 1.5); shellM.color.setRGB(.012 * e, .014 * e, .013 * e); lipM.color.setRGB(.05 * e, .06 * e, .055 * e); lampM.color.setRGB(still || t % 1.6 < 1.1 ? .9 : .12, .02, .01);
      arm += ((vm.button.down ? 1 : 0) - arm) * (1 - Math.exp(-14 * dt)); turn += ((kind === 'turn' ? 1 : 0) - turn) * (1 - Math.exp(-3 * dt)); wait -= dt; if (wait > 0 && dt > 0) return; if (vm.end && vm.end.stays) return;      // the last picture, with everybody still in it
      wait = slow ? .125 : .066;
      you.group.position.set(.10, 0, 1.95);
      you.group.rotation.y = Math.PI;                               // 'turn': it puts its hand up, and yours is on the button
      { const w = Math.max(wave, turn); you.set({ reach: arm * (1 - w), wave: w, t }); };
      other.group.visible = kind === 'double'; other.group.position.set(-.36, 0, 2.45); other.group.rotation.y = 0; other.set({ t }); pale.group.visible = kind === 'behind'; pale.group.position.set(-.38, 0, 2.40); pale.group.rotation.y = Math.PI;
      const g = people.group, home = g.parent, hid = []; if (kind === 'gone' && feed.who) for (const c of g.children) if (c.name === feed.who && c.visible) { c.visible = false; hid.push(c); }
      swap.length = 0; const inside = vm.phase !== 'level1'; if (inside) { g.traverse((m) => { if (m.isMesh && !Array.isArray(m.material)) { swap.push(m, m.material); if (m.material.visible !== false && (m.material.isMeshStandardMaterial || m.material.map)) m.material = dull(m.material); } }); S.add(g); }
      for (const c of g.children) if (c.visible && c.isGroup && c.getWorldPosition(eye).z < 0 && inside) { c.visible = false; hid.push(c); }
      const a = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.setClearColor(0x050605, 1); R.clear(); for (const [m, c] of walls) m.color.copy(c).multiplyScalar(.30 * clamp(.25 + k * 1.6)); hemi.intensity = 2.6 * clamp(.30 + k * 1.6); sun.intensity = 2.6 * clamp(.25 + k * 1.6); R.render(S, cam); R.setClearColor(0x000000, 1); R.shadowMap.autoUpdate = a;
      if (inside) { for (let i = 0; i < swap.length; i += 2) swap[i].material = swap[i + 1]; home.add(g); } for (const c of hid) c.visible = true;
    } };
}
