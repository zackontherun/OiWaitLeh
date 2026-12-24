"""What each neighbour wears tonight. Each function returns draped garments in bind pose, before thickness and trim."""
import numpy as np, mh, cloth, cast, pose
from cloth import Body, garment, polar, smooth01
BIND = dict(nurul=dict(arm=(.36, -1, -.02), fore=(.10, -1, .2)))
TINT = dict(blouse=(.10, .27, .27), trousers=(.06, .06, .075), shirt=(.22, .29, .35), polo=(.75, .74, .68), bermudas=(.32, .27, .19), jacket=(.62, .36, .05), pants=(.05, .055, .07))
B = mh.base()
def tights(): return B['f'][mh.group('helper-tights')]
def cen(body, f): return body.v[f].mean(1)
ARMS = [b for b in mh.BONES if b[:-1] in ('arm', 'fore', 'twist', 'hand', 'fina', 'finb', 'idxa', 'idxb', 'thua', 'thub')]
LEGS = [b for b in mh.BONES if b[:-1] in ('thigh', 'shin', 'foot', 'toe')]

def top(body, name, sleeve, hem, ease=.012, boxy=1., neck=(0., .0), sl_ease=.02, sl_flare=.012, flare=.0, sub=1, **k):
    """sleeve: metres along the arm from the shoulder joint. hem: y of the hem (bind pose). neck: (drop front, tilt)"""
    J = body.J; T = tights(); arm = body.limb(ARMS); leg = body.limb(LEGS); c = cen(body, T); hipy = J['thighL'][1][1] + .005; ym = J['neck'][1][1]
    keep = c[:, 1] > min(hem, hipy) - .06; F = T[keep & (c[:, 1] > hipy - .05)]
    torso = np.nonzero((arm < .35) & (np.arange(len(body.v)) < 13380))[0]; ych = J['armL'][1][1]
    zc = J['chest'][1][2]; Rc = polar(body, ych - .17, ych - .06, torso, c=(0, zc)); Rh = polar(body, hipy, hipy + .07, torso, c=(0, zc))
    def easef(v):
        o = v.copy(); d = v[:, [0, 2]] - [0, zc]; a = np.arctan2(d[:, 0], d[:, 1]); r = np.hypot(*d.T); y = v[:, 1]
        u = smooth01((ych - .10 - y) / (ych - .10 - hipy)); line = Rc(a) * (1 - u) + np.maximum(Rh(a), Rc(a) * .96) * u
        below = smooth01((ych - .03 - y) / .10) * boxy; r2 = np.maximum(r, line * below + r * (1 - below)) + ease * (.35 + .65 * smooth01((ych + .02 - y) / .12)) + flare * u
        sc = r2 / np.maximum(r, 1e-6); t = 1 - smooth01((arm - .25) / .5); near = smooth01((r - .02) / .05)
        o[:, 0] = v[:, 0] * (1 + (sc - 1) * t * near); o[:, 2] = zc + (v[:, 2] - zc) * (1 + (sc - 1) * t * near); o[:, 1] += .004 * smooth01((y - ych) / .05) * t
        for s in 'LR':
            A, E, H = J['arm' + s][1], J['fore' + s][1], J['hand' + s][1]; wA = v[:, 0] * (1 if s == 'L' else -1) > 0
            for P, Q, bones, off in ((A, E, ('arm',), 0), (E, H, ('fore', 'twist'), np.linalg.norm(E - A))):
                ax = (Q - P) / np.linalg.norm(Q - P); al = (v - P) @ ax; rad = v - P - al[:, None] * ax; rr = np.linalg.norm(rad, axis=1, keepdims=True) + 1e-9; g = body.limb([b + s for b in bones])
                e = sl_ease + sl_flare * np.clip((al + off) / sleeve, 0, 1.2) - .3 * sl_ease * (1 - smooth01(al / .08)) * (off == 0); o += rad / rr * (e * g * wA)[:, None]
        return o
    cuts = []
    for s in 'LR':
        A, E, H = J['arm' + s][1], J['fore' + s][1], J['hand' + s][1]; La = np.linalg.norm(E - A); P, Q, off = (A, E, sleeve) if sleeve < La else (E, H, sleeve - La); ax = (Q - P) / np.linalg.norm(Q - P); cuts.append((P + ax * off, ax, [b + s for b in ('arm', 'fore', 'twist', 'hand')]))
    nk = J['neck'][1]; cuts.append((nk + [0, neck[0], 0.0], np.array([0, 1, neck[1]]), None)); base_y = max(hem, hipy - .0)
    cuts.append((np.array([0, base_y, 0]), np.array([0, -1, 0]), None)); ext = None
    if hem < base_y - .01: ext = [(lambda p: p[1] < base_y + .004 and abs(p[0]) < .5, (0, hem - base_y, 0), max(2, int((base_y - hem) / .03)), k.pop('skirt', .02))]
    k.pop('skirt', None); top_y = nk[1] + neck[0]
    pin = lambda p: np.clip(1 - ((nk[1] + neck[0] - (p[:, 2] - nk[2]) * neck[1]) - p[:, 1]) / .012, 0, 1) * (np.hypot(p[:, 0], p[:, 2] - nk[2]) < .14)
    def skip(c):
        m = np.zeros(len(c), bool)
        for s in 'LR':
            A, E, H = J['arm' + s][1], J['fore' + s][1], J['hand' + s][1]; La = np.linalg.norm(E - A); ax = (H - E) / np.linalg.norm(H - E); m |= (((c - E) @ ax) > max(.02, sleeve - La + .03)) & (np.linalg.norm(np.cross(c - E, ax), axis=1) < .09) & (np.abs(c[:, 0]) > .2)
        return m
    return garment(name, body, F, easef, cuts, ext, pin, sub=sub, col_skip=skip, **k)

def legs(body, name, hem, ease=.012, hemr=.09, sub=1, rise=.0, **k):
    J = body.J; T = tights(); c = cen(body, T); arm = body.limb(ARMS); wy = J['spine'][1][1] + .02 + rise; F = T[(c[:, 1] < wy + .05) & (np.abs(c[:, 0]) < .33) & (arm[T].mean(1) < .3)]
    crotch = J['thighL'][1][1] - .05
    def easef(v):
        o = v.copy(); N = normals(v); hip = smooth01((v[:, 1] - crotch) / .06); o += N * (ease * hip * smooth01((wy + .01 - v[:, 1]) / .06))[:, None]
        for s, x in (('L', 1), ('R', -1)):
            A, K, Fo = J['thigh' + s][1], J['shin' + s][1], J['foot' + s][1]; side = (v[:, 0] * x > 1e-4) | ((np.abs(v[:, 0]) <= 1e-4) & (x > 0)); y = v[:, 1]
            t = np.clip((A[1] - y) / (A[1] - Fo[1]), 0, 1); ax = np.where((y > K[1])[:, None], A + (K - A) * ((A[1] - y) / (A[1] - K[1]))[:, None], K + (Fo - K) * ((K[1] - y) / (K[1] - Fo[1]))[:, None])
            d = v - ax; d[:, 1] = 0; r = np.linalg.norm(d, axis=1) + 1e-9; want = np.maximum(r + ease, hemr * (.9 + .25 * (1 - t))); u = (1 - hip) * side * smooth01((t - .02) / .2) * (np.abs(v[:, 0]) < .4); o += d / r[:, None] * ((want - r) * u)[:, None]
        return o
    cuts = [(np.array([0, wy, 0]), np.array([0, 1, 0]), None)]; ank = J['footL'][1][1] + .03; ext = None
    cy = max(hem, ank); cuts.append((np.array([0, cy, 0]), np.array([0, -1, 0]), None))
    if hem < cy - .01: ext = [(lambda p: p[1] < cy + .004 and p[0] > 0, (0, hem - cy, .0), 3, .0), (lambda p: p[1] < cy + .004 and p[0] < 0, (0, hem - cy, .0), 3, .0)]
    pin = lambda p: np.clip(1 - (wy - p[:, 1]) / .03, 0, 1)
    return garment(name, body, F, easef, cuts, ext, pin, sub=sub, **k)
def normals(v):
    N = np.zeros_like(v); f = B['f']; a = v[f]; n = np.cross(a[:, 2] - a[:, 0], a[:, 3] - a[:, 1]); [np.add.at(N, f[:, k], n) for k in range(4)]; return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)

def dress(who, sub=1):
    b = Body(cast.CAST[who], BIND.get(who, {})); J = b.J; hip = J['thighL'][1][1]; G = {}
    over = lambda up, d: (lambda v: d * smooth01((hip + up - v[:, 1]) / .05))
    if who == 'goh':
        G['trousers'] = legs(b, 'trousers', .055, ease=.012, hemr=.080, sub=sub, mass=.25, bend=1.2, grow=.015)
        G['blouse'] = top(b, 'blouse', .215, hip - .055, ease=.014, neck=(.028, .55), sl_ease=.020, sl_flare=.012, flare=.004, sub=sub, bend=.3, grow=.02, col_off=over(.13, .012))
    if who == 'rajan':
        G['trousers'] = legs(b, 'trousers', .06, ease=.014, hemr=.092, sub=sub, mass=.3, bend=1.6, grow=.015)
        G['shirt'] = top(b, 'shirt', .315, hip - .085, ease=.016, neck=(.030, .62), sl_ease=.020, sl_flare=.004, flare=.006, sub=sub, bend=.3, grow=.025, col_off=over(.14, .014))
    if who == 'sim':
        G['bermudas'] = legs(b, 'bermudas', J['shinL'][1][1] - .02, ease=.016, hemr=.098, sub=sub, mass=.25, bend=1.4, grow=.015)
        G['polo'] = top(b, 'polo', .19, hip - .065, ease=.018, neck=(.030, .60), sl_ease=.022, sl_flare=.012, flare=.006, sub=sub, bend=.3, grow=.02, col_off=over(.13, .014))
    if who == 'nurul':
        G['pants'] = legs(b, 'pants', .075, ease=.007, hemr=.066, sub=sub, mass=.25, bend=1.0, grow=.02)
        G['jacket'] = top(b, 'jacket', .475, hip - .085, ease=.020, neck=(.034, .35), sl_ease=.024, sl_flare=.004, flare=.006, sub=sub, mass=.18, bend=1.6, tension=18, grow=.02, col_off=over(.14, .012))
    return b, G
