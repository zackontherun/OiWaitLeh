// How each storey feels. Same building, same tubes, different upkeep. T landing tube, S stair, R corridor tubes, W light from the flats, N night outside.
const COOL = [1, 1, 1];
export const SCALE = [.8, 1.4, 1.6, .3];                       // what full white means in the T, R, W, N pictures
export const LOOK = {
  19: { T: .95, S: .78, R: .75, W: 1.05, N: 1.0, sway: [[.060, .092, .012, .075], [0, 0, 0, 0]], drip: [.34, -1.35] },          // a welcome
  16: { T: .52, S: .32, R: 1.10, W: .60, N: 1.6, tint: { T: [.84, 1.0, 1.08], R: [.88, 1.0, 1.06], S: [.84, 1.0, 1.08] }, drip: [-.40, -1.7] },   // everybody asleep, long blue corridor
  13: { T: .92, S: .82, R: .18, W: 1.25, N: 1.2, hum: .10, sway: [[.012, .078, .012, .056], [0, 0, 0, 0]], drip: [.22, -1.0] },   // a humming tube, washing out
  10: { T: .22, S: .70, R: .60, W: 1.10, N: 2.4, sway: [[.012, .092, .012, .075], [0, 0, 0, 0]], drip: [-.30, -1.2] },          // landing tube gone, warm light behind plants
  7:  { T: .10, S: 1.15, R: .42, W: .55, N: 4.0, tint: { S: [.80, 1.0, 1.10] }, drip: [.30, -1.5] },                            // only the stair is lit
  4:  { T: .74, S: .10, R: .06, W: 1.50, N: 2.0, hum: .05, tint: { T: [1.10, 1.0, .76] }, drip: [.10, -1.1] },   // old yellow tube, black stair
  1:  { T: 1, S: 0, R: 0, W: 0, N: 0, drip: null },
};
// The same six landings, but not the same tubes working: from the second night the light has moved to other floors, and each night has its own colour
const FLOORS = [19, 16, 13, 10, 7, 4], NIGHT = [COOL, [.80, 1.0, 1.16], [1.0, 1.04, .78], [.74, 1.06, .92], [1.14, .92, .74], [.90, .96, 1.18], [.96, 1.10, .82]];
export function light(storey, dark, t, reduced, night = 1) {
  const at = FLOORS.indexOf(storey), M = at < 0 ? COOL : NIGHT[(night - 1) % NIGHT.length], from = LOOK[FLOORS[(at + (night - 1) * 5) % 6]], L = at < 0 ? LOOK[storey] || LOOK[4] : night > 1 ? { ...from, tint: undefined } : LOOK[storey], out = {}; const hum = L.hum && !reduced ? 1 - L.hum * (.5 + .5 * Math.sin(t * 2.1) * Math.sin(t * .83 + 1)) - L.hum * .35 * Math.max(0, Math.sin(t * 47)) * Math.max(0, Math.sin(t * .47)) : 1;
  for (const k of ['T', 'S', 'R', 'W', 'N']) { let v = L[k]; if (k === 'T') v *= hum; if (dark) v *= { T: 0, S: .16, R: .14, W: .40, N: 1.7 }[k]; const c = (L.tint && L.tint[k]) || COOL; const m = k === 'W' ? COOL : M; out[k] = [c[0] * v * m[0], c[1] * v * m[1], c[2] * v * m[2]]; }
  return out;
}
// 5x7 lamp figures, one string per row
const G = {
  0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100010001000100011111', 3: '11111000100010000010000011000101110', 4: '00010001100101010010111110001000010',
  5: '11111100001111000001000011000101110', 6: '00110010001000011110100011000101110', 7: '11111000010001000100010000100001000', 8: '01110100011000101110100011000101110', 9: '01110100011000101111000010001001100',
  d: '00100001000010000100101010111000100', u: '00100011101010100100001000010000100', '-': '00000000000000011111000000000000000', ' ': '0'.repeat(35),
};
export function bits(text, arrow, scroll = 0) {          // 20 x 9 lamps -> Uint8 rows, bottom first
  const a = new Uint8Array(20 * 9), put = (ch, x0, dy) => { const g = G[ch] || G[' ']; for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (g[y * 5 + x] === '1') { const row = 1 + y + dy; if (row >= 1 && row <= 7) a[(8 - row) * 20 + x0 + x] = 255; } };
  if (arrow) put(arrow, 1, 0); const s = String(text).padStart(2, ' '); const x0 = arrow ? 8 : 4; if (s[0] === ' ') put(s[1], x0 + 3, scroll); else { put(s[0], x0, scroll); put(s[1], x0 + 6, scroll); } return a;
}
