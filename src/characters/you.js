// The person holding the button. Nobody ever sees a face, only a yellow raincoat with the hood up: small on the lift's own camera from the first night, and once, at the end, outside.
// Also the pale one, for the camera only. Both are turned on a lathe: they are looked at from far away, or from behind a closing door.
import { clamp, lerp, ease } from './rig.js';
const TAU = Math.PI * 2;
const lathe = (THREE, pts, n, fold) => {                          // pts: [radius, height]. fold(angle, height 0..1) -> how far the cloth hangs in or out
  const g = new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), n), p = g.attributes.position, lo = pts[0][1], hi = pts[pts.length - 1][1];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + fold(Math.atan2(x, z), (y - lo) / (hi - lo)); p.setX(i, x * k); p.setZ(i, z * k * .74); }
  g.computeVertexNormals(); return g;
};
export function makeYou(THREE, basic = false) {
  const group = new THREE.Group(), M = basic ? THREE.MeshLambertMaterial : THREE.MeshStandardMaterial, mat = (color, o = {}) => new M({ color, side: THREE.DoubleSide, ...(basic ? {} : { roughness: .52, metalness: 0, ...o }) });
  const yellow = mat(basic ? 0xd8a510 : 0xd09a18), boots = mat(0x15181a), trousers = mat(0x23272c, { roughness: .95 }), dark = new THREE.MeshBasicMaterial({ color: 0x010101 }), skin = mat(0x8d6a50, { roughness: .8 });
  const add = (g, m, p = group) => { const o = new THREE.Mesh(g, m); o.castShadow = !basic;  p.add(o); return o; };
  // wet cloth: long dark runs of water, a crumple, and dirt that climbs from the hem
  if (!basic) {
    const W = 256, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); let a = 7; const rnd = () => ((a = (a * 16807) % 2147483647) / 2147483647); x.fillStyle = '#b9b9b9'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { const w = 2 + rnd() * 9, l = 60 + rnd() * 320, X = rnd() * W, Y = rnd() * H - 80, g = x.createLinearGradient(0, Y, 0, Y + l), d = rnd() < .62; g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.3, d ? 'rgba(20,18,14,.17)' : 'rgba(255,255,255,.10)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(X, Y, w, l); }
    const g = x.createLinearGradient(0, H * .55, 0, H); g.addColorStop(0, 'rgba(12,10,8,0)'); g.addColorStop(1, 'rgba(12,10,8,.72)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    const tex = new THREE.CanvasTexture(c); tex.wrapS = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = true; yellow.map = tex; yellow.bumpMap = tex; yellow.bumpScale = 3.2;
  }
  const coat = add(lathe(THREE, [[.300, .235], [.288, .30], [.262, .55], [.236, .82], [.214, 1.05], [.212, 1.20], [.196, 1.30], [.150, 1.385], [.105, 1.44], [.085, 1.49]], 110, (a, h) => Math.pow(Math.max(0, 1 - h), .8) * (.085 * Math.sin(a * 6 + 1 + h * .8) + .045 * Math.sin(a * 11 + h * 3) + .020 * Math.sin(a * 23)) + .022 * Math.sin(a * 2 + h * 11) * (1 - h) + .010 * Math.sin(a * 5 + h * 26)), yellow);
  const hood = new THREE.Group(); hood.position.set(0, 1.525, .035); group.add(hood);
  const shell = new THREE.SphereGeometry(.150, 56, 40), q = shell.attributes.position;                // too big for whoever is in it: it hangs forward, to a soft point, and hides everything
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), f = clamp((z - .02) / .13), top = clamp((y - .02) / .13); q.setXYZ(i, x * (.84 - .10 * top) + .006 * Math.sin(y * 70 + z * 30), y * 1.13 + .030 * top * f, z + .035 * top * f + .006 * Math.sin(x * 60 + y * 45) - .075 * ease(f) * (Math.hypot(x / .092, (y + .035) / .115) < 1 ? 1 : 0)); }
  shell.computeVertexNormals(); add(shell, yellow, hood);
  const face = add(new THREE.SphereGeometry(1, 28, 20), dark, hood); face.scale.set(.090, .116, .055); face.position.set(0, -.036, .098); face.castShadow = false;
  const limb = (m, r0, r1, l) => { const g = new THREE.CylinderGeometry(r0, r1, l, 18, 4); g.translate(0, -l / 2, 0); return add(g, m); };
  const legs = [-1, 1].map((k) => { const hip = new THREE.Group(); hip.position.set(k * .095, .80, 0); group.add(hip); const t = limb(trousers, .078, .066, .52); hip.add(t); const b = limb(boots, .070, .066, .32); b.position.y = -.46; hip.add(b); const s = add(new THREE.SphereGeometry(1, 18, 12), boots, hip); s.scale.set(.060, .048, .132); s.position.set(0, -.756, .052); return hip; });
  const arms = [-1, 1].map((k) => { const sh = new THREE.Group(); sh.position.set(k * .178, 1.325, 0); group.add(sh); sh.add(add(new THREE.SphereGeometry(.066, 18, 14), yellow)); sh.add(limb(yellow, .066, .058, .30)); const el = new THREE.Group(); el.position.y = -.285; sh.add(el); el.add(add(new THREE.SphereGeometry(.058, 16, 12), yellow)); el.add(limb(yellow, .058, .070, .29)); const h = add(new THREE.SphereGeometry(1, 14, 12), skin, el); h.scale.set(.034, .066, .024); h.position.y = -.325; return { sh, el, k }; });
  const flat = add(new THREE.CircleGeometry(.36, 32), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .5, depthWrite: false })); flat.rotation.x = -Math.PI / 2; flat.position.y = .008; flat.castShadow = false; flat.visible = !basic;
  return { group,
    // walk: metres covered and speed. reach: 0..1, the right hand out to a button at chest height. wave: 0..1, the same hand up beside the hood
    set({ walk = 0, speed = 0, reach = 0, wave = 0, look = 0, t = 0 }) {
      const a = clamp(speed / 1.4), ph = walk / 1.25 * TAU, sw = Math.sin(ph); legs[0].rotation.x = .52 * a * sw; legs[1].rotation.x = -.52 * a * sw; group.children[0].rotation.set(.02 * a, .05 * a * sw, .02 * a * Math.cos(ph)); hood.rotation.set(.16 - .12 * wave + .03 * Math.sin(t * .9), look, .012 * Math.sin(t * .6));
      for (const { sh, el, k } of arms) { const r = k < 0 ? reach : 0, w = k < 0 ? wave : 0; sh.rotation.set(-1.02 * r - .55 * a * sw * k * (1 - r) * (1 - w) - .25 * w, 0, k * (.075 + .05 * a) * (1 - r) + k * 1.25 * w); el.rotation.set(-.62 * r - .30 * a * (1 - w), 0, k * 1.65 * w); }
      group.position.y = .018 * a * Math.abs(Math.cos(ph)); flat.position.y = .008 - group.position.y;
    } };
}
export function makePale(THREE) {
  const group = new THREE.Group(), dress = new THREE.MeshLambertMaterial({ color: 0xb9bdb6, side: THREE.DoubleSide }), hair = new THREE.MeshLambertMaterial({ color: 0x070707, side: THREE.DoubleSide });
  group.add(new THREE.Mesh(lathe(THREE, [[.24, .10], [.21, .5], [.17, .95], [.19, 1.25], [.17, 1.40], [.06, 1.47]], 48, (a, h) => (1 - h) * .09 * Math.sin(a * 9)), dress)); const h = new THREE.Mesh(lathe(THREE, [[.17, .92], [.165, 1.2], [.14, 1.45], [.115, 1.62], [.06, 1.70], [.001, 1.715]], 40, (a, y) => .05 * Math.sin(a * 11 + y * 4)), hair); group.add(h); return { group };
}
