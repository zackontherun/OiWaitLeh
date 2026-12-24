// The lamps that light people, ghosts and what they carry. The set is a path traced picture; these agree with it.
// The cabin and the landing are two rooms: every lamp belongs to one of them and hands over at the sill, so a face crossing it keeps its brightness.
import * as THREE from 'three';
const C = THREE.ShaderChunk; let patched = false;
function patch() {                                        // the camera never turns, so depth along the view is z in the world
  if (patched) return; patched = true;
  const rep = (k, a, b) => { if (C[k].includes(a)) C[k] = C[k].replace(a, b); };
  C.lights_fragment_begin = 'float roomZ = cameraPosition.z - vViewPosition.z, roomIn = smoothstep( -.55, .20, roomZ ), roomOut = 1. - roomIn;\n' + C.lights_fragment_begin;
  rep('lights_fragment_begin', 'getPointLightInfo( pointLight, geometryPosition, directLight );', 'getPointLightInfo( pointLight, geometryPosition, directLight ); directLight.color *= ( UNROLLED_LOOP_INDEX < 3 ) ? roomOut : roomIn;');
  rep('lights_fragment_begin', 'getSpotLightInfo( spotLight, geometryPosition, directLight );', 'getSpotLightInfo( spotLight, geometryPosition, directLight ); directLight.color *= ( UNROLLED_LOOP_INDEX == 1 ) ? roomIn : ( UNROLLED_LOOP_INDEX == 3 ) ? roomOut + .22 * roomIn : roomOut;');
  rep('lights_fragment_begin', 'irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );', 'irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal ) * ( ( UNROLLED_LOOP_INDEX == 0 ) ? roomIn : roomOut );');
  // a still nine point filter: the stock one is dithered, which showed as dots on every shirt
  const s = C.shadowmap_pars_fragment, a = s.indexOf('// Use IGN to rotate sampling pattern per pixel'), e = s.indexOf(') * 0.2;', a);
  if (a > 0 && e > 0) { const t = (x, y, w) => `texture( shadowMap, vec3( shadowCoord.xy + vec2( ${x}., ${y}. ) * radius * .62, shadowCoord.z ) ) * ${w}`; C.shadowmap_pars_fragment = s.slice(0, a) + 'shadow = ' + [t(0, 0, '.25'), t(1, 0, '.125'), t(-1, 0, '.125'), t(0, 1, '.125'), t(0, -1, '.125'), t(1, 1, '.0625'), t(-1, 1, '.0625'), t(1, -1, '.0625'), t(-1, -1, '.0625')].join(' + ') + ';' + s.slice(e + 8); }
}
patch();
const COOLC = [.78, 1, .86], WARMC = [1, .60, .28], lum = (a) => (a[0] + a[1] + a[2]) / 3;

export function createLights(root, scene) {
  const spot = (c, p, to, angle, pen, shadow, decay = 2) => { const l = new THREE.SpotLight(new THREE.Color().setRGB(...c), 0, 0, angle, pen, decay); l.position.set(...p); l.target.position.set(...to); if (shadow) { l.castShadow = true; l.shadow.camera.near = .25; l.shadow.camera.far = 4.2; l.shadow.focus = shadow; l.shadow.bias = -.0016; l.shadow.normalBias = .028; l.shadow.radius = 2.2; } root.add(l, l.target); return l; };
  const point = (c, p) => { const l = new THREE.PointLight(new THREE.Color().setRGB(...c), 0, 0, 2); l.position.set(...p); root.add(l); return l; };
  // the order matters: lights.js picks the room of a lamp by its place in this list
  const T = spot(COOLC, [.1, 2.54, -1.35], [.05, 0, -1.6], 1.35, .7, .70), K = spot([1, .95, .76], [0, 2.44, 1.25], [0, 0, .85], 1.12, .8, .86), out = spot([1, .93, .72], [0, 2.1, 1.6], [0, 1.1, -2.5], .60, .9), rim = spot(WARMC, [1.15, 2.95, -5.6], [-.1, 1.05, -.2], .46, 1, 0, 0);
  const S = point(COOLC, [-1.2, 3.4, -5.4]), R = point(COOLC, [.5, 2.45, -5.6]), W = point(WARMC, [.72, 1.55, -8.4]), glow = point([1, .50, .20], [0, .86, 2.7]);
  const inside = new THREE.HemisphereLight(0xffffff, 0x000000, 1), outside = new THREE.HemisphereLight(0xffffff, 0x000000, 1); inside.position.set(0, .55, 1); outside.position.set(0, .45, 1); scene.add(inside, outside);
  const size = (n) => { for (const l of [T, K]) if (l.shadow.mapSize.x !== n) { l.shadow.mapSize.set(n, n); if (l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; } } }; size(1024);
  return { T, K, out, rim, S, R, W, glow, inside, outside, size,
    // the one lamp that belongs to nobody: low, close and cold, under whoever has come
    strike(a) { if (!a) { glow.position.set(0, .86, 2.7); glow.color.setRGB(1, .50, .20); return; } glow.position.set(a.x, a.y, a.z); if (a.warm) glow.color.setRGB(1, .50, .20); else glow.color.setRGB(.80, .95, 1); glow.intensity = a.k; },
    // k: the landing's lamps, cK: cabin colour, o: { open, moving, home (Level 1), glow, red }
    set(k, cK, o) {
      const vis = o.moving ? 0 : 1, kk = lum(cK), op = Math.min(1, o.open * 1.3), I = (l, a, w) => { l.intensity = lum(a) * w * vis; };
      if (o.home) { T.position.set(0, 2.9, -2.0); T.target.position.set(0, 0, -2.4); T.color.setRGB(1, .97, .80); I(T, [1, 1, 1], 13); R.position.set(.8, 2.8, -6.3); R.color.setRGB(1, .86, .62); I(R, [1, 1, 1], 12); S.intensity = 0; W.position.set(0, 3.2, -14); W.color.setRGB(1, .56, .24); I(W, [1, 1, 1], 40); rim.color.setRGB(1, .66, .34); rim.intensity = 2.2 * vis; outside.color.setRGB(.27, .25, .20); outside.groundColor.setRGB(.20, .13, .07); outside.intensity = vis; }
      else {
        T.position.set(.1, 2.54, -1.35); T.target.position.set(.05, 0, -1.6); T.color.setRGB(...COOLC); I(T, k.T, 10); I(S, k.S, 17); R.position.set(.5, 2.45, -5.6); R.color.setRGB(...COOLC); I(R, k.R, 6.5); W.position.set(.72, 1.55, -8.4); W.color.setRGB(...WARMC); I(W, k.W, 9);
        const w = lum(k.W), r = lum(k.R) + .35 * lum(k.S); rim.color.setRGB(2.7 * w + .7 * r, 1.55 * w + .9 * r, .68 * w + .82 * r); rim.intensity = vis;
        const f = .185 * lum(k.T) + .05 * lum(k.R) + .075 * lum(k.S), c = .135 * kk * op; outside.color.setRGB(.86 * f + c + .006, f + .95 * c + .010, .90 * f + .76 * c + .011); outside.groundColor.setRGB(.05 * w + .3 * f, .032 * w + .32 * f, .015 * w + .3 * f); outside.intensity = 1;
      }
      K.intensity = 8.6 * kk; K.color.setRGB(cK[0] / kk || 0, .95 * cK[1] / kk || 0, .76 * cK[2] / kk || 0); out.intensity = 3.6 * kk * op * vis;
      const s = o.home ? .10 : .055 * lum(k.T) + .05 * lum(k.W); inside.color.setRGB(.235 * cK[0] + s * op + .020 * o.red, .225 * cK[1] + s * op + .0015 * o.red, .18 * cK[2] + s * op * .8 + .0015 * o.red); inside.groundColor.setRGB(.075 * cK[0], .08 * cK[1], .08 * cK[2]);
      glow.intensity = o.glow;
    } };
}
