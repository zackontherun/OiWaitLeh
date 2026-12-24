// SHARED (director). World plan in metres. three.js axes: +x right, +y up, camera looks toward -z.
// z = 0 is the marked lift sill. z > 0 is the cabin, z < 0 is the landing.
export const PLAN = {
  block: 'Blk 44', street: 'Embun Road',
  storeys: [19, 16, 13, 10, 7, 4, 1],            // the only storeys Lift A serves
  sill: 0,
  cabin: { x: 1.05, zFront: 0.10, zBack: 2.6, h: 2.28 },   // interior half-width, depth, ceiling
  aperture: { x: 0.56, h: 2.08 },                 // door opening half-width and height. Doors are centre-opening.
  doorZ: 0.02,                                     // plane of the two door leaves
  lobby: { x0: -1.7, x1: 1.5, zNear: -0.12, zFar: -2.6, h: 2.6 },
  stairs: { x0: -0.95, x1: -0.05, zFoot: -2.86, zTop: -5.2, rise: 1.53, steps: 9 }, // flight climbs AWAY from us to a half landing
  corridor: { x0: 0.05, x1: 1.2, zNear: -2.6, zCorner: -5.3, zEnd: -13 },           // recedes on the right; side passage opens at zCorner on the right
  camera: { x: 0, y: 1.42, z: 6.0, halfWidthAt: 1.24, atZ: 0.5 },  // long lens; portrait must show 2 x 1.24 m at z = 0.5
  standBlocked: 0.55,                              // where a shut-out person stops, metres before the sill
};
// Where each resident stands once aboard, and where their thing rests. Facing: radians about +y, 0 = facing the camera (+z), PI = facing the doors.
export const SLOTS = {
  goh:   { x: -0.76, z: 0.42, face: 2.05, item: { x: -0.47, z: 0.80 } },
  rajan: { x:  0.76, z: 0.42, face: -2.05, item: { x: 0.60, z: 0.30 } },
  sim:   { x:  0.84, z: 1.45, face: -1.9, item: { x: 0.50, z: 1.18 } },
  nurul: { x: -0.84, z: 1.50, face: 1.9, item: null },
};
export const RESIDENTS = ['goh', 'rajan', 'sim', 'nurul'];
// Walk-up routes to the sill. Arrays of [x, y, z]. The engine only knows distance to the sill in metres along these.
export const PATHS = {
  corridor: [[1.7, 0, -5.55], [0.78, 0, -5.3], [0.64, 0, -3.6], [0.3, 0, -1.8], [0.06, 0, -0.7], [0, 0, 0]],
  stairs: [[-1.5, 1.53, -5.7], [-0.5, 1.53, -5.45], [-0.5, 1.53, -5.2], [-0.5, 0, -2.86], [-0.32, 0, -2.1], [0, 0, -0.7], [0, 0, 0]],
};
// horizontal arc length, so walking speed on steps is ground speed
const seg = (a, b) => Math.hypot(b[0] - a[0], b[2] - a[2]);
export const PATH_LEN = Object.fromEntries(Object.entries(PATHS).map(([k, p]) => [k, p.slice(1).reduce((s, b, i) => s + seg(p[i], b), 0)]));
// d = metres left to the sill (0 at the sill). Returns {x,y,z,dirX,dirZ}
export function pathAt(name, d) {
  const p = PATHS[name]; let left = Math.max(0, Math.min(PATH_LEN[name], d));
  for (let i = p.length - 1; i > 0; i--) {
    const L = seg(p[i - 1], p[i]);
    if (left <= L || i === 1) {
      const u = L ? 1 - left / L : 1, a = p[i - 1], b = p[i];
      return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, z: a[2] + (b[2] - a[2]) * u, dirX: (b[0] - a[0]) / (L || 1), dirZ: (b[2] - a[2]) / (L || 1) };
    }
    left -= L;
  }
}
