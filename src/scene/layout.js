// Where everything sits, in CSS pixels. Long lens, camera never tilts: only the picture slides up and down inside the frame, so uprights stay upright.
// Everything is measured in s = pixels per metre at the doors, and D = how far back the eye stands. Upright phones look from farther away through a longer lens:
// the doorway and the faces in it grow, while the two who stand nearest to us stay inside the frame.
export const GAP = .075;                                                                    // title picture: half the gap between the doors, metres
const IND = 1.03, KERB = 1.40, HW = 1.105;                                                    // metres: indicator top above the eye, front of the nearest wheel (z), half width at the doors
export function plan(W, H, safe) {
  const s = { top: 0, right: 0, bottom: 0, left: 0, ...safe }, r = Math.round(Math.max(45, Math.min(58, Math.min(W * .146, H * .080)))), U = r / .120, tall = W < H * .8;
  const spare = H - s.top - s.bottom, pad = spare < 480 ? 6 : spare < 620 ? 9 : Math.min(s.bottom ? 16 : 26, 12 + (spare - 620) * .08), ph = .172 * U + r + pad + s.bottom, panelTop = Math.round(H - ph), headPad = s.top + Math.min(18, spare * .014);
  const D = tall ? 8.5 : 6, up = IND * D / (D - .13), down = 1.42 * D / (D - KERB), least = tall ? 34 : spare < 480 ? 12 : 40;                    // least = the calm strip of floor under the wheels, for the words
  const m = Math.min(W / 2 / HW, (panelTop - headPad - least) / (up + down)), free = Math.max(0, panelTop - headPad - least - m * (up + down)), strip = least + Math.min(free * .42, tall ? 46 : 20), cy = panelTop - strip - m * down;
  return { W, H, safe: s, s: m, D, f: m * D, cx: W / 2, cy, r, U, panelTop, strip, button: { x: W / 2, y: panelTop + .172 * U, r }, headTop: cy - m * 1.05 * D / (D - .1), title: title(W, H) };
}
// the title keeps the top 27 per cent of every screen dark and empty for the lettering
const title = (W, H) => { const f = Math.min(W / 2 / .205, H * 1.197); return { f, s: f / 6, cy: H - f * .43 }; };
