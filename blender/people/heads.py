"""heads.py who : the four faces. MakeHuman (CC0) topology, our own shapes, folds, paint, hair and headwear.
-> assets/people_<who>_h.bin, _h.webp, _hn.webp, _hr.webp and people_work/heads/<who>/ (2048 sources for close ups)"""
import sys, os, pickle, json, struct, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, mh, view, cast, cloth, parts, wardrobe, hspec, face, pose
from assemble import pack, raster, spread, unwrap, smart, active, ob_from
from parts import BI, tri, vnorm, bvh, near, one
from face import *
from mathutils import Vector
B = mh.base(); K = B['v']; NB = len(mh.BONES)
class Body2(cloth.Body):
    """the old body with the new head on it, so every garment already draped still fits"""
    def __init__(s, who):
        bind = wardrobe.BIND.get(who, {}); s.spec = cast.CAST[who]; v, s.scale = hspec.build(who); s.v = hspec.long_fingers(cloth.close_hands(v)); s.J = mh.skeleton(s.v); s.w = mh.weights(); s.bindk = bind; s.vb, s.Jb = pose.to_bind(s.v, s.J, s.w, 1, **bind); s.drop = s.vb[np.unique(B['f'][mh.group('body')]), 1].min()
HLINE = dict(goh=[(0, 7.99), (.3, 7.97), (.55, 7.86), (.80, 7.66), (.98, 7.36), (1.10, 7.28), (1.20, 7.44), (1.45, 7.46), (1.70, 7.10), (2.2, 6.66), (3.15, 6.46)],
             rajan=[(0, 7.97), (.22, 7.99), (.48, 8.12), (.66, 7.98), (.84, 7.62), (.98, 7.22), (1.08, 7.08), (1.18, 7.42), (1.45, 7.44), (1.70, 7.06), (2.2, 6.56), (3.15, 6.34)],
             sim=[(0, 8.35), (.5, 8.30), (.80, 7.95), (.96, 7.50), (1.06, 7.26), (1.18, 7.44), (1.45, 7.46), (1.70, 7.08), (2.2, 6.60), (3.15, 6.40)], nurul=[(0, 8.02), (.6, 7.9), (.9, 7.6), (1.1, 7.3), (3.15, 6.5)])
def hline(who, th, y): L = np.array(HLINE[who]); return y - np.interp(np.abs(th), L[:, 0], L[:, 1])
def ear_of(k): return (np.abs(k[..., 0]) > .735) & (np.abs(k[..., 2] - .05) < .40) & (k[..., 1] > 6.78) & (k[..., 1] < 7.42)

# ---- the skin, cut into islands ---------------------------------------------------------------------------------------------
def skin_quads(b, who):
    f = B['f']; uvc = B['vt'][B['ft']].mean(1); inner = (uvc[:, 0] > .75) & (uvc[:, 1] < .15); c = K[f].mean(1); nk = b.Jb['neck'][1]; low = b.vb[f].mean(1)[:, 1] > nk[1] - .05; m = mh.group('body') & low & (np.abs(c[:, 0]) < 1.25) & (c[:, 1] > 5.3) & (b.limb(['armL', 'armR', 'clavL', 'clavR'])[f].mean(1) < .75)
    sock = uvc[:, 0] < .2; th, y = canon(c); hl = hline(who, th, y); mouth = m & inner & (c[:, 2] > 1.14); m &= ~inner & ~(sock & (c[:, 2] < 1.02)); scalp = m & (hl > .085) & ~ear_of(c)
    if who == 'sim': scalp &= y > 7.9; m &= ~(y > 8.12)
    if who == 'nurul': rim = np.interp(np.abs(th), [0, .35, .62, .80, .88, .82, 3.2], [8.02, 8.0, 7.9, 7.6, 7.05, 7.0, 7.0]); m &= (np.abs(th) < .98) & (y < 8.06); scalp &= False
    return np.nonzero(m & ~scalp)[0], np.nonzero(scalp & m)[0], np.nonzero(mouth)[0]
def cut(b, q, **k): i, inv = np.unique(B['f'][q], return_inverse=True); return dict(v=b.vb[i].copy(), f=inv.reshape(-1, 4).tolist(), w=b.w[i], ids=i, can=K[i], **k)
def island_uv(p):
    c = np.array([p['can'][q].mean(0) for q in p['f']]); ear = ear_of(c) & (c[:, 2] < .45); ids = np.where(ear, np.where(c[:, 0] > 0, 1, 2), 0); back = (c[:, 2] < .30) & ~ear; ids = np.where(back, np.where(c[:, 0] > 0, 3, 4), ids); q = unwrap(dict(v=p['v'], f=p['f'], w=p['w']), ids); p['uv'] = q['uv']; return p
def triang(p):
    F, U, k = [], [], 0; uv = p['uv'].reshape(-1, 2); at = [np.asarray(a) for a in (p['v'],)]; v = p['v']
    for q in p['f']:
        n = len(q)
        if n == 4: d = np.linalg.norm(v[q[0]] - v[q[2]]) <= np.linalg.norm(v[q[1]] - v[q[3]]); T = [(0, 1, 2), (0, 2, 3)] if d else [(0, 1, 3), (1, 2, 3)]
        else: T = [(0, i, i + 1) for i in range(1, n - 1)]
        for t in T: F.append([q[i] for i in t]); U += [uv[k + i] for i in t]
        k += n
    p['f'] = F; p['uv'] = np.array(U); return p

# ---- shapes of a face in motion ------------------------------------------------------------------------------------------------
def eye_geo(b, s): c = b.Jb['eye' + s][1]; i = np.unique(B['f'][mh.group(f'helper-{s.lower()}-eye')]); return c, np.median(np.sort(np.linalg.norm(b.vb[i] - c, axis=1))[-60:])
def lidmask(th, y): d = np.hypot((np.abs(th) - .300) / .132, (y - 7.288) / .050); return d
MORPHS = ['blink', 'smile', 'brows', 'open', 'wrong']
def morphs(b, who):
    ex = 'expression/units/' + ('asian' if who != 'rajan' else 'caucasian') + '/'; E = lambda n, w=1.: mh.expr(ex + n, w, b.scale); D = lambda n, w=1.: mh.expr(n, w, b.scale); th, y = canon(K); front = (K[:, 2] > .3) & (np.abs(K[:, 0]) < 1.2); t = np.abs(th); sg = np.sign(th); vb = b.vb; out = {}
    ld = lidmask(th, y); socket = {s: eye_geo(b, s) for s in 'LR'}
    def lids(shift, up, dn, w0=1.0):
        """slide the lids over the ball: up, dn = how far the rims move, in metres"""
        d = np.zeros_like(vb)
        for s, x in (('L', 1), ('R', -1)):
            c, R = socket[s]; m = front & (th * x > .05) & (np.abs(y - 7.288) < .28); wy = np.exp(-np.maximum(0, ld - 1) ** 2 / .55) * m; upper = smooth01((y - 7.284) / .014); ex_ = np.sqrt(np.maximum(0, 1 - ((t - .300) / .150) ** 2)); q = vb + (np.where(upper > .5, up, dn) * wy * ex_ * w0)[:, None] * np.array([0, 1, 0]); r = q - c; l = np.linalg.norm(r, axis=1); lim = np.maximum(l, np.minimum(np.linalg.norm(vb - c, axis=1), R * 1.075)); near_ = (ld < 1.7) & m; q = np.where(near_[:, None], c + r / l[:, None] * lim[:, None], q); d += (q - vb) * m[:, None]
        return d
    # blink: the rims really meet on the ball
    d = np.zeros_like(vb)
    for s, x in (('L', 1), ('R', -1)):
        c, R = socket[s]; m = front & (th * x > .05) & (np.abs(y - 7.288) < .30); wy = np.exp(-np.maximum(0, ld - 1.0) ** 2 / .50) * m; rimlow = vb[m & (ld < 1.12) & (y < 7.284)]; order = np.argsort(rimlow[:, 0]); line = np.interp(vb[:, 0], rimlow[order, 0], rimlow[order, 1]) + .0008; up = y > 7.284; q = vb.copy(); q[:, 1] += np.where(up, (line - vb[:, 1]) * wy, .0010 * wy); r = q - c; l = np.linalg.norm(r, axis=1); lim = np.maximum(l, np.minimum(np.linalg.norm(vb - c, axis=1), R * 1.09)); nr = (ld < 1.9) & m; q = np.where(nr[:, None], c + r / l[:, None] * lim[:, None], q); d += (q - vb) * m[:, None]
    out['blink'] = d; out['smile'] = E('mouth-corner-puller', .55) + E('eye-left-slit', .18) + E('eye-right-slit', .18); out['brows'] = E('eyebrows-left-inner-up', .8) + E('eyebrows-right-inner-up', .7) + E('eyebrows-left-up', .35) + E('eyebrows-right-up', .3); out['open'] = E('mouth-open', .45)
    # the true face
    w = E('mouth-corner-puller', .80) + E('mouth-open', .20) + E('eyebrows-left-inner-up', .7) + E('eyebrows-right-inner-up', 1.0) + E('eyebrows-left-up', .5) + E('eyebrows-right-up', .5); up_ = lambda *n: sum(D(a, k) for a, k in n)
    w += up_(('chin/chin-height-incr', .55), ('chin/chin-jaw-drop-incr', .75), ('head/head-fat-decr', .55), ('nose/nose-compression-compress', .35), *[(f'cheek/{s}-cheek-{n}-decr', k) for s in 'lr' for n, k in (('volume', 1.1), ('inner', 1.2))], *[(f'cheek/{s}-cheek-bones-incr', .7) for s in 'lr'], *[(f'eyes/{s}-eye-eyefold-down', .0) for s in 'lr'])
    wc = np.exp(-(np.maximum(0, np.abs(t - .235) - .02) / .110) ** 2 - ((y - 6.615) / np.where(y > 6.615, .120, .095)) ** 2) * front; ang = sg * .165 * wc; x, z = vb[:, 0], vb[:, 2] - b.Jb['head'][1][2] - .02; rot = np.stack([x * np.cos(ang) + z * np.sin(ang) - x, 0 * x, -x * np.sin(ang) + z * np.cos(ang) - z], 1); w += rot; w[:, 1] += .0100 * wc; w[:, 2] += .0030 * wc
    qf_ = B['f'][mh.group('body')]; ed = np.concatenate([qf_[:, [0, 1]], qf_[:, [1, 2]], qf_[:, [2, 3]], qf_[:, [3, 0]]]); ed = ed[front[ed].all(1)]; cn = np.zeros(len(vb)); np.add.at(cn, ed.ravel(), 1); mk = np.exp(-(np.maximum(0, np.hypot((t - .27) / 1.1, (y - 6.70) / .9) - .10) / .12) ** 2) * front * smooth01((t - .06) / .10)
    for _ in range(9): a_ = np.zeros_like(w); np.add.at(a_, ed[:, 0], w[ed[:, 1]]); np.add.at(a_, ed[:, 1], w[ed[:, 0]]); w = w + (np.where(cn[:, None] > 0, a_ / np.maximum(cn, 1)[:, None], w) - w) * (.75 * mk)[:, None]
    w += lids(0, .0052, -.0046); out['wrong'] = w
    th_ = sum(np.abs(q).max() for q in out.values()); assert np.isfinite(th_); return out
def eyeball(b, s):
    c, R = eye_geo(b, s); R *= .992; n, m = 18, 7; V, U, F = [c + [0, 0, R]], [(0, 0)], []
    for j in range(1, m + 1):
        a = (j / m) ** 1.0 * 1.30
        for i in range(n): t = i / n * 2 * np.pi; bulge = 1 + .035 * np.exp(-(a / .38) ** 4); V.append(c + R * bulge * np.array([np.sin(a) * np.cos(t), np.sin(a) * np.sin(t), np.cos(a)])); U.append((a * np.cos(t), a * np.sin(t)))
    F = [[0, 1 + i, 1 + (i + 1) % n] for i in range(n)] + [t for j in range(1, m) for i in range(n) for a, d in [(1 + (j - 1) * n, 1 + j * n)] for t in ([a + i, d + i, d + (i + 1) % n], [a + i, d + (i + 1) % n, a + (i + 1) % n])]
    return dict(v=np.array(V), f=F, w=one(len(V), 'eye' + s), eye=np.array(U))
def teeth(b):
    """a neat small row, a little too many of them"""
    th, y = canon(K); lip = b.vb[(np.abs(th) < .01) & (np.abs(y - 6.615) < .02) & (K[:, 2] > 1.3)]; c = lip.mean(0) if len(lip) else b.vb[[491, 5342]].mean(0); V, F, U = [], [], []; n = 14
    for row, (y0, y1) in enumerate(((.0095, -.0010), (-.0014, -.0100))):
        for j, yy in enumerate((y0, y1)):
            for i in range(n + 1): u = i / n * 2 - 1; a = u * 1.05; V.append(c + [np.sin(a) * .026, yy + .001 * abs(u), -.0085 - .030 * (1 - np.cos(a)) - .0012 * row]); U.append(((i / n) * .5, .25 * (row + j * .9)))
        o = row * 2 * (n + 1); F += [t for i in range(n) for t in ([o + i + n + 1, o + i + n + 2, o + i + 1], [o + i + n + 1, o + i + 1, o + i])]
    V = np.array(V); return dict(v=V, f=F, w=one(len(V), 'head'), par=np.array(U), row=np.repeat([0, 1], 2 * (n + 1)))

# ---- cloth on the head: surfaces drawn by hand, no solver ------------------------------------------------------------------------
def gridf(n, m, close=True): return [[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in range(m - 1) for i in range(n if close else n - 1)]
class Hull:
    def __init__(s, b, jacket=None):
        c = K[B['f']].mean(1); q = mh.group('body') & (c[:, 1] > 5.6) & (np.abs(c[:, 0]) < 1.25); s.f = B['f'][q]; s.b = b; s.tree = bvh(b.vb, s.f); s.kt = bvh(K, s.f); J = b.Jb; s.eye = (J['eyeL'][1] + J['eyeR'][1]) / 2; s.nk = J['neck'][1]; hd = b.vb[np.unique(s.f)]; s.top = hd[:, 1].max(); s.c = np.array([0, s.eye[1] + .012, s.eye[2] - .080]); s.jk = bvh(jacket['v'], jacket['f']) if jacket is not None else None
    def at(s, th, y, zc=ZC):
        """canonical (angle, height) -> place and direction on this head"""
        d = np.array([np.sin(th), 0, np.cos(th)]); o = s.kt.ray_cast(Vector(np.array([0, y, zc]) + 4 * d), Vector(-d)); q = s.f[o[2]]; p = np.array(o[0]); T = [q[[0, 1, 2]], q[[0, 2, 3]]]
        for t in T:
            a, b_, c_ = K[t]; M = np.stack([b_ - a, c_ - a], 1); uv = np.linalg.lstsq(M, p - a, rcond=None)[0]
            if uv.min() > -1e-3 and uv.sum() < 1.001: break
        P = s.b.vb[t]; r = P[0] + uv[0] * (P[1] - P[0]) + uv[1] * (P[2] - P[0]); n = np.cross(P[1] - P[0], P[2] - P[0]); n /= np.linalg.norm(n); return r, n if n @ (r - s.c) > 0 else -n
    def ray(s, d, tree=None, o=None): h = (tree or s.tree).ray_cast(Vector((s.c if o is None else o) + d * .5), Vector(-d)); return np.linalg.norm(np.array(h[0]) - (s.c if o is None else o)) if h[0] is not None else None
def slerp(a, b, t): w = np.arccos(np.clip(a @ b, -1, 1)); return (np.sin((1 - t) * w) * a + np.sin(t * w) * b) / np.sin(w) if w > 1e-4 else a
RIM = [(0, 7.915, 0), (.36, 7.88, 25), (.62, 7.72, 45), (.76, 7.46, 63), (.80, 7.16, 82), (.75, 6.84, 104), (.62, 6.55, 125), (.42, 6.30, 146), (.20, 6.165, 164), (0, 6.115, 180)]
VIA = [(0, 0, 1.6, -1.5), (30, .75, 1.35, -1.25), (62, 1.25, .75, -.95), (90, 1.4, .10, -.55), (118, 1.2, -.45, -.05), (145, .75, -.85, .35), (180, 0, -1.0, .72)]
def tudung(b, jacket):
    """a plain cotton square over an under-scarf: close round the face, gathered at a pin under the chin, one end thrown across to the shoulder"""
    h = Hull(b, jacket); n = 72; ph = np.linspace(-180, 180, n, endpoint=False); L = np.array(RIM); rt = np.interp(np.abs(ph), L[:, 2], L[:, 0]) * np.sign(ph + 1e-9); ry = np.interp(np.abs(ph), L[:, 2], L[:, 1])
    for _ in range(3): rt = (np.roll(rt, 1) + 2 * rt + np.roll(rt, -1)) / 4; ry = (np.roll(ry, 1) + 2 * ry + np.roll(ry, -1)) / 4
    R0, N0 = map(np.array, zip(*[h.at(a, y) for a, y in zip(rt, ry)])); N0 /= np.linalg.norm(N0, axis=1, keepdims=True); R0 = np.array([R0 + 0])[0]
    for _ in range(2): R0 = (np.roll(R0, 1, 0) + 2 * R0 + np.roll(R0, -1, 0)) / 4
    az = np.radians(180 - np.abs(ph)) * np.sign(ph + 1e-9); O = h.nk + [0, .030, .004]                                         # azimuth where each meridian lands: chin -> front, brow -> back
    m1, m2 = 14, 17; V, par = np.zeros((m1 + m2, n, 3)), np.zeros((m1 + m2, n, 3)); be0 = np.radians(8)
    def low(a, be): d = np.array([np.sin(a) * np.cos(be), -np.sin(be), np.cos(a) * np.cos(be)]); return d, max(h.ray(d, h.jk, O) or 0, h.ray(d, h.tree, O) or 0)
    for i in range(n):
        d0 = R0[i] - h.c; r0 = np.linalg.norm(d0); d0 /= r0; dM, rM = low(az[i], be0); fr = np.cos(az[i]) * .5 + .5; M = O + dM * max(rM + .012, .072 + .012 * fr); d1 = M - h.c; r1 = np.linalg.norm(d1); d1 /= r1; VI = np.array(VIA); q_ = abs(ph[i]); dm_ = d_(np.array([np.interp(q_, VI[:, 0], VI[:, 1]) * np.sign(ph[i] + 1e-9), np.interp(q_, VI[:, 0], VI[:, 2]), np.interp(q_, VI[:, 0], VI[:, 3])]))
        for j in range(m1):
            t = j / (m1 - 1); te = t ** 1.10; d = slerp(slerp(d0, dm_, te), slerp(dm_, d1, te), te)
            q = h.ray(d); lay = .0032 + .0075 * smooth01(t / .10) ; e = smooth01((t - .55) / .45); base = (q if q is not None else r0) + lay; r = base * (1 - e) + (r0 * (1 - te) + r1 * te) * e; r = max(r, (q or 0) + .004); V[j, i] = h.c + d * r; par[j, i] = [ph[i] / 180, t, 0]
        beh = np.radians(np.interp(np.degrees(abs(az[i])), [0, 25, 60, 90, 120, 150, 180], [53, 50, 35, 22, 28, 44, 50]) - 4 * np.sin(az[i])); prof = []
        for j in range(m2): t = (j + 1) / m2; be = be0 + (beh - be0) * t ** .92; d, r = low(az[i], be); prof.append((d, r + .010))
        r_ = np.array([p[1] for p in prof]); 
        for _ in range(2): r_ = np.maximum(r_, np.convolve(np.r_[r_[0], r_, r_[-1]], [.25, .5, .25], 'valid'))
        for j in range(m2): V[m1 + j, i] = O + prof[j][0] * r_[j]; par[m1 + j, i] = [ph[i] / 180, 1 + (j + 1) / m2, 0]
    for _ in range(3):                                                                                             # quiet the hull, keep the rim
        S = (np.roll(V, 1, 1) + np.roll(V, -1, 1)) / 2; S2 = V.copy(); S2[1:-1] = (V[2:] + V[:-2]) / 2; V[2:] = .4 * V[2:] + .3 * S[2:] + .3 * S2[2:]
    F = [q[::-1] for q in gridf(n, m1 + m2)]; v = V.reshape(-1, 3); N = vnorm(v, F); N = N if (N * (v - h.c)).sum() > 0 else -N; pr = par.reshape(-1, 3); a = np.repeat(az[None], m1 + m2, 0).ravel(); s = pr[:, 1]; pin = R0[n // 2 * 0]; r = np.random.default_rng(5)
    pin = h.at(0, 6.10)[0] + [0, -.012, .006]; rel = v - pin
    # hood: folds that all start at the pin. Below: swags that hang from both sides of the neck, deeper on one side
    psi = np.arctan2(rel[:, 1], np.maximum(.002, np.hypot(rel[:, 2], np.abs(rel[:, 0]) * .55))); hood = smooth01((s - .10) / .25) * smooth01((1.15 - s) / .25) * smooth01((1.05 - psi) / .5); ridge = lambda x: (1 - np.abs(np.sin(x))) ** 1.15
    A1 = hood * (.0060 * ridge(psi * 8.5 + 1.3 * np.sin(psi * 3 + np.sign(rel[:, 0]))) + .0022 * ridge(psi * 17 + 2)) * smooth01(np.linalg.norm(rel, axis=1) / .05)
    down = smooth01((s - .92) / .25); side = np.sin(a); fr = np.cos(a); dist = np.linalg.norm(rel, axis=1); sw = (dist + .045 * side + .016 * fbm(v + 3, 9)) / .0235; front = smooth01((fr + .15) / .5)
    A2 = down * front * (.0150 * ridge(sw * np.pi * .5 + .4 * side) * (.70 + .30 * np.sin(a * 2.3 + 1.0)) + .0050 * ridge(sw * np.pi * 1.1 + 1)) * smooth01((dist - .012) / .03); A3 = down * (1 - front) * (.0080 * ridge(a * 5.0 + .8 * np.sin(s * 3)) + .002 * ridge(a * 11 + s * 2)) * smooth01((s - 1.0) / .4)
    line = side * .82 * (s - 1) * 1.0 + (s - 1.42); over = down * front * smooth01(-(line) / .03) * .0045                          # the end that crosses over
    off = A1 + A2 + A3 + over; os.environ.get('DBG') and print('A', A1.max(), A2.max(), A3.max(), 'down', down.max(), 'front', front.max(), 'sw', sw.min(), sw.max(), 'n', np.abs(N).max(), 'N.front z', N[(s > 1.4) & (fr > .9)].mean(0)); v = v + N * off[:, None]; tr = h.jk; q, _, _ = near(tr, v); inn = (h.nk - v) * [1, 0, 1]; 
    nj = np.array([h.jk.find_nearest(Vector(p))[1][:] for p in v]); sd = ((v - q) * nj).sum(1); push = np.where((s > 1.05) & (sd < .0065), .0065 - sd, 0); v = v + nj * np.clip(push, 0, .02)[:, None]
    hw = smooth01((v[:, 1] - (h.nk[1] + .004)) / .095); w = np.zeros((len(v), NB)); w[:, BI['head']] = hw; w[:, BI['neck']] = (1 - hw) * smooth01((v[:, 1] - h.nk[1] + .07) / .1); w[:, BI['chest']] = 1 - w.sum(1); wj = by_near(jacket['v'], jacket['f'], jacket['w'], v); sh = smooth01((np.abs(v[:, 0]) - .060) / .06) * smooth01((h.nk[1] + .02 - v[:, 1]) / .05); w = w * (1 - sh[:, None]) + wj * sh[:, None]
    # turned hem at the free edge, soft roll at the face
    nv = len(v); hem = np.arange((m1 + m2 - 1) * n, nv); Nn = vnorm(v, F); Nn = Nn if (Nn * (v - h.c)).sum() > 0 else -Nn; inn1 = v[hem] - Nn[hem] * .0035 + (v[hem - n] - v[hem]) * .30; rim = np.arange(n); inn0 = v[rim] - Nn[rim] * .0060 + (v[rim + n] - v[rim]) * .35; v2 = np.concatenate([v, inn1, inn0]); o1, o0 = nv, nv + n
    F2 = F + [[hem[i], hem[(i + 1) % n], o1 + (i + 1) % n, o1 + i][::-1] for i in range(n)] + [[rim[i], rim[(i + 1) % n], o0 + (i + 1) % n, o0 + i] for i in range(n)]; w2 = np.concatenate([w, w[hem], w[rim]]); par2 = np.concatenate([np.c_[a, s, v[:, 0]], np.c_[a[hem], s[hem] + .05, v[hem, 0]], np.c_[a[rim], s[rim] - .05, v[rim, 0]]])
    t = dict(v=v2, f=F2, w=w2, par=par2, rim=rim, n=n)
    # under-scarf: a flat band that shows a finger's width at the brow and temples
    k = np.nonzero(np.abs(ph) <= 118)[0]; k = k[np.argsort(ph[k])]; sh_ = np.interp(np.abs(ph[k]), [0, 80, 118], [.050, .030, .0]); In, I0 = [], []
    for i, e in zip(k, sh_): p, nn = h.at(rt[i] * (1 - .055 * (e > 0) * abs(np.sin(np.radians(ph[i])))), ry[i] - e * np.cos(np.radians(ph[i]) * .72)); In.append(p + .0016 * (p - h.c) / np.linalg.norm(p - h.c)); I0.append(R0[i] + .0016 * d_(R0[i] - h.c) + (R0[i] - p) * .5)
    In, I0 = np.array(In), np.array(I0); 
    for _ in range(3): In[1:-1] = (In[2:] + 2 * In[1:-1] + In[:-2]) / 4
    edge = In - .0022 * np.array([d_(p - h.c) for p in In]); vb_ = np.concatenate([edge, In, I0]); m = len(k); fb = gridf(m, 3, False); u = dict(v=vb_, f=fb, w=one(len(vb_), 'head'), par=np.c_[np.tile(ph[k], 3), np.repeat([0, 1, 2], m), 0 * np.tile(ph[k], 3)]); nn = vnorm(vb_, fb); 
    if (nn * (vb_ - h.c)).sum() < 0: u['f'] = [q[::-1] for q in fb]
    nn = vnorm(v2, F2)
    if (nn[:nv] * (v2[:nv] - h.c)).sum() < 0: t['f'] = [q[::-1] for q in F2]
    return t, u
def d_(x): return x / (np.linalg.norm(x) + 1e-12)
def by_near(v, f, w, V): tr = bvh(v, f); q, _, i = near(tr, V); t = np.array(tri(f)); own = np.repeat(np.arange(len(f)), [len(x) - 2 for x in f]); first = np.zeros(len(f), int); first[own[::-1]] = np.arange(len(t))[::-1]; t = t[first[i]]; d = 1 / (np.linalg.norm(v[t] - V[:, None], axis=2) + 1e-6); d /= d.sum(1, keepdims=True); return (w[t] * d[..., None]).sum(1)
def cap(b):
    """an old soft cap: the front panel has given up, the bill has been bent by hand"""
    h = Hull(b); n, m = 48, 11; V, par = [], []; A = np.linspace(-np.pi, np.pi, n, endpoint=False); band = lambda a: np.interp(np.abs(a), [0, .5, 1.0, 1.5, 2.1, 3.15], [7.90, 7.83, 7.60, 7.46, 7.36, 7.30]); base, nr = map(np.array, zip(*[h.at(a, band(a)) for a in A]))
    for _ in range(4): base = (np.roll(base, 1, 0) + 2 * base + np.roll(base, -1, 0)) / 4
    c = base.mean(0); top = np.array([0, h.top + .013, c[2] - .004]); r = np.random.default_rng(3)
    for j in range(m):
        t = j / (m - 1); th = t * np.pi / 2
        for i, a in enumerate(A):
            o = base[i] - c; o1 = d_(o * [1, 0, 1]); f = np.cos(a); bulge = np.cos(th) ** (.62 + .10 * f); hgt = np.sin(th) ** (1.0 - .12 * f); p = np.array([c[0], 0, c[2]]) + o * [1, 0, 1] * bulge; p[1] = base[i][1] + (top[1] - base[i][1]) * hgt; q = p + o1 * (.0058 + .004 * np.sin(th * 2)); q[1] += .0065 * max(0, f) ** 2 * np.sin(th * 1.6)
            q += o1 * (.0030 * np.sin(a * 5 + 2 * t * 4) * np.sin(th * 2) * (1 - .5 * max(0, f))) - [0, .0045 * np.exp(-((a - 1.1) / .5) ** 2 - ((t - .55) / .2) ** 2) + .004 * np.exp(-((a + 2.2) / .6) ** 2 - ((t - .6) / .2) ** 2), 0]; V.append(q); par.append((a, t, 0))
    V = np.array(V); V = V.reshape(m, n, 3)
    for j in range(1, m - 1):                                                    # never let the skull through
        for i in range(n): d = d_(V[j, i] - h.c); q = h.ray(d); V[j, i] = h.c + d * max(np.linalg.norm(V[j, i] - h.c), (q or 0) + .004)
    V[m - 1] = V[m - 1].mean(0) + (V[m - 2] - V[m - 1].mean(0)) * .12; V = V.reshape(-1, 3); inn = base + np.array([0, .010, 0]); F = gridf(n, m); V = np.concatenate([V, inn, [V[(m - 1) * n:].mean(0) + [0, .0012, 0]]]); F += [[i, m * n + i, m * n + (i + 1) % n, (i + 1) % n] for i in range(n)] + [[(m - 1) * n + i, (m - 1) * n + (i + 1) % n, (m + 1) * n] for i in range(n)]; par += [(a, -.05, 0) for a in A] + [(0, 1, 0)]
    F = parts.outward(V, F)[1]; cr = dict(v=V, f=F, w=one(len(V), 'head'), par=np.array(par))
    q, w = 23, 6; V, par = [], []
    for lay in (0, 1):
        for j in range(w):
            for i in range(q): u = i / (q - 1) * 2 - 1; a = u * 1.02; k = (a + np.pi) / (2 * np.pi) * n; i0 = int(k) % n; bs = base[i0] * (1 - k % 1) + base[(i0 + 1) % n] * (k % 1); o1 = d_((bs - c) * [1, 0, 1]); t = j / (w - 1); ext = .072 * (1 - abs(u) ** 2.8) ** .55; p = bs + o1 * .0050 + np.array([np.sin(a) * .10, 0, 1.0]) * ext * t; p[1] += .001 + .004 * t - .0225 * abs(u) ** 1.9 * (.35 + .65 * t) - .0045 * t * t - .0026 * lay; V.append(p); par.append((u, t, lay))
    g = lambda l, j, i: l * q * w + j * q + i; F = [[g(0, j, i), g(0, j, i + 1), g(0, j + 1, i + 1), g(0, j + 1, i)][::-1] for j in range(w - 1) for i in range(q - 1)] + [[g(1, j, i), g(1, j, i + 1), g(1, j + 1, i + 1), g(1, j + 1, i)] for j in range(w - 1) for i in range(q - 1)] + [[g(0, w - 1, i), g(0, w - 1, i + 1), g(1, w - 1, i + 1), g(1, w - 1, i)][::-1] for i in range(q - 1)]
    bl = dict(v=np.array(V), f=F, w=one(len(V), 'head'), par=np.array(par)); nn = vnorm(bl['v'], F); up = nn[:q * w][:, 1].mean()
    if up < 0: bl['f'] = [x[::-1] for x in F]
    return cr, bl

# ---- hair, grown from the scalp ----------------------------------------------------------------------------------------------------
import hair, variants
def shade_of(ab, g):
    a, b = variants.get('hair', None) or [np.array(c) / 255 for c in ab]; return np.asarray(a) * (1 - g) + np.asarray(b) * g
CORE = dict(goh=.0165, rajan=.0050, sim=.0, nurul=.0)
def grow(b, who, skinF, D):
    """D: morph displacements of the body mesh. returns cards with their own morphs"""
    r = np.random.default_rng(17); H_ = hair.Cards(); f = B['f'][skinF]; t = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); vb = b.vb; hu = Hull(b); lin = lambda c: np.asarray(c, float) / 255; hyp = lambda x: x / (np.linalg.norm(x, axis=-1, keepdims=True) + 1e-9)
    def scatter(n, sel, dmin):
        a = vb[t]; ar = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1); th, y = canon(K[t].mean(1)); ar = ar * (sel(th, y, K[t].mean(1)) > 0); k = r.choice(len(t), n * 8, p=ar / ar.sum()); u = r.random((n * 8, 2)); fl = u.sum(1) > 1; u[fl] = 1 - u[fl]; w = np.c_[1 - u.sum(1), u]; P = (vb[t[k]] * w[..., None]).sum(1); C = (K[t[k]] * w[..., None]).sum(1); N = np.cross(vb[t[k, 1]] - vb[t[k, 0]], vb[t[k, 2]] - vb[t[k, 0]]); N = hyp(N); keep = []
        for i in range(len(P)):
            if sel(*[np.array([q]) for q in canon(C[i])], C[i][None])[0] > 0 and (not keep or np.min(np.linalg.norm(P[keep] - P[i], axis=1)) > dmin): keep.append(i)
            if len(keep) >= n: break
        return [(P[i], N[i], C[i], t[k[i]], w[i]) for i in keep]
    roots = []; reg = lambda q, wt: (roots.append((q, wt)), len(roots) - 1)[1]; look = lambda p, n: hyp(.75 * n + .6 * hyp(p - hu.c) + [0, .12, 0]); not_ear = lambda c: 1 - ear_of(c)
    if who == 'goh':
        for lay, (n, dm, lift) in enumerate(((230, .0095, .80), (270, .0085, 1.0))):
            for p, nn, c, q, w in scatter(n, lambda th, y, c: (hline(who, th, y) + .012 + r.uniform(-.02, .01, len(y))) * not_ear(c), dm):
                th, y = canon(c); hl = float(hline(who, th, y)); inn = smooth01(hl / .16); base = p + nn * CORE['goh'] * (.15 + .75 * inn) * lift; up = np.array([0, 1, 0]); tan = hyp(np.cross(nn, r.normal(size=3))); dn = hyp(-up + nn * (up @ nn)); d = hyp(tan * .8 + dn * (.75 - .5 * lay * inn) + nn * (.12 + .50 * lay * (.3 + .7 * inn))); L = r.uniform(.038, .054) * (.60 + .40 * inn); m = 5; path = [base]
                for i in range(m - 1): path.append(path[-1] + d * L / (m - 1)); d = hyp(d - nn * .40 + dn * .22 + r.normal(0, .07, 3))
                g = np.clip(.46 + .22 * r.normal() + .50 * np.exp(-((abs(th) - .85) / .25) ** 2), 0, 1); tint = shade_of(((66, 63, 64), (176, 172, 168)), g); col, row = [(4, 0), (5, 0), (6, 0), (4, 1), (5, 1), (4, 0), (7, 0)][r.integers(0, 7 if lay else 6)]; no = look(p, nn); W = L * r.uniform(.60, .74); H_.add(path, np.repeat(nn[None], m, 0), [W * .9, W, W, W, W * .85], (col, row), tint * (.80 + .20 * lay), reg(q, w), dark=(.62 + .1 * lay, 1.0), normal=no, flip=r.random() < .5)
        for p, nn, c, q, w in scatter(46, lambda th, y, c: hline(who, th, y) * not_ear(c) * (y > 7.3), .012):
            d = hyp(nn + r.normal(0, .5, 3)); s0 = p + nn * .012; path = [s0 + d * k * .012 + r.normal(0, .0022, 3) * k for k in range(4)]; H_.add(path, np.repeat(nn[None], 4, 0), [.016] * 4, (6, 1), shade_of(((150, 148, 146),) * 2, .9), reg(q, w), normal=look(p, nn))
    if who in ('rajan', 'sim'):
        part = .16; sel = (lambda th, y, c: (hline(who, th, y) + r.uniform(-.015, .02, len(y))) * not_ear(c)) if who == 'rajan' else (lambda th, y, c: (hline(who, th, y) + r.uniform(-.03, .02, len(y))) * not_ear(c) * (y < 7.98))
        for lay, (n, dm) in enumerate((((250, .0095), (150, .012)) if who == 'rajan' else ((190, .0080), (60, .012)))):
            for p, nn, c, q, w in scatter(n, sel, dm):
                th, y = canon(c); th = float(th); hl = float(hline(who, th, y)); inn = smooth01(hl / .14); upr = smooth01((y - 7.55) / .35); m = 5
                if who == 'rajan': sd = 1 if c[0] > part else -1; fr = smooth01((c[2] - .3) / .7); d = np.array([sd * (.55 if sd < 0 else .30) * upr, .10 * fr * upr - (1 - upr) * .85, -.95 + .30 * fr]); L = .030 + .034 * upr; lift = .0035 + .0075 * upr * inn + .0035 * lay
                else: d = np.array([0, -.9, -.55 * (1 if abs(th) < 1.4 else .1)]); L = r.uniform(.018, .030); lift = .0018 + .0025 * lay
                d = d + r.normal(0, .13 if who == 'rajan' else .24, 3); s0 = p.copy(); path, nr = [], []
                for i in range(m):
                    a_, b_, _, _ = hu.tree.find_nearest(Vector(s0)); a_, b_ = np.array(a_), np.array(b_); b_ = b_ if b_ @ (a_ - hu.c) > 0 else -b_; tt = i / (m - 1); path.append(a_ + b_ * (.0006 + lift * np.sin(min(1, tt * 1.5 + .12) * np.pi / 2) * (1 - .35 * tt))); nr.append(b_); d = hyp(d - b_ * (d @ b_)); s0 = a_ + d * L / (m - 1)
                g = np.clip(r.normal(.12 if who == 'rajan' else .7, .16) + (.55 * np.exp(-((abs(th) - 1.0) / .16) ** 2) * smooth01((7.75 - y) / .2) if who == 'rajan' else 0), 0, 1); tint = shade_of(((34, 31, 33), (132, 130, 132)), g) if who == 'rajan' else shade_of(((104, 102, 100), (190, 187, 182)), g); W = r.uniform(.013, .021) * (1.15 if who == 'rajan' else .9); ti = [(0, 0), (1, 0), (2, 0), (7, 1)][r.integers(0, 4)] if who == 'rajan' else [(2, 0), (3, 1), (3, 0), (3, 1)][r.integers(0, 4)]; H_.add(path, np.array(nr), [W * .8, W, W, W * .9, W * .6], ti, tint, reg(q, w), dark=(.55, 1.0), normal=None, flip=r.random() < .5)
        if who == 'rajan':
            for p, nn, c, q, w in scatter(14, lambda th, y, c: (np.abs(hline(who, th, y) - .05) < .08) * (y > 7.8) * 1.0, .012): d = hyp(np.array([r.normal(0, .35), -.35, .55])); path = [p + nn * .010 + d * k * .010 - np.array([0, .0022 * k * k, 0]) for k in range(4)]; H_.add(path, np.repeat(nn[None], 4, 0), [.013] * 4, (6, 1), shade_of(((60, 56, 58),) * 2, .5), reg(q, w))
    # brows, a few standing hairs over the painted ones
    for s in (-1, 1):
        if who == 'sim':
            for i in range(9 if who != 'sim' else 13):
                u = (i + .5 + r.uniform(-.3, .3)) / (9 if who != 'sim' else 13); th = s * (.140 + .37 * u); y = 7.452 + .056 * np.sin(np.pi * min(1, u * 1.15) ** 1.15) - .070 * max(0, u - .62) / .38; p, nn = hu.at(th, y); q, w = nearest_tri(p, vb, t, skinF, f); a = np.radians(76 - 80 * min(1, u * 1.6) ** .8); sx = hyp(np.cross([0, 1, 0], nn)); uu = np.cross(nn, sx); d = hyp(s * np.cos(a) * sx + np.sin(a) * uu + nn * (.12 if who != 'sim' else .42)); L = (.0056 if who != 'sim' else .0105) * r.uniform(.8, 1.2); H_.add([p + nn * .0002 - d * .0008, p + d * L * .55, p + d * L - uu * L * .22 * (who == 'sim')], np.repeat(nn[None], 3, 0), [.0046, .0052, .0044], (0, 1), BROW[who][2] * 1.05, reg(q, w), dark=(.9, 1.0))
        c, R = eye_geo(b, 'L' if s > 0 else 'R'); ld = lidmask(*canon(K)); th_, y_ = canon(K); ring = np.nonzero((ld < 1.10) & (ld > .82) & (th_ * s > .05) & (y_ > 7.292) & (K[:, 2] > .8) & np.isin(np.arange(len(K)), np.unique(f)))[0]; ring = ring[np.argsort(vb[ring, 0])]                                                      # lashes on the upper rim
        xs = np.linspace(vb[ring, 0].min(), vb[ring, 0].max(), 8); line = np.stack([np.interp(xs, vb[ring, 0], np.convolve(np.r_[vb[ring[0], k], vb[ring, k], vb[ring[-1], k]], [.25, .5, .25], 'valid')) for k in range(3)], 1)
        for i in range(7): p0, p1 = line[i], line[i + 1]; mid = (p0 + p1) / 2; o = hyp(mid - c); d = hyp(o + [s * .25 * ((i - 3) * s / 3), -.10, .15]); L = dict(nurul=.0082, goh=.0040, sim=.0038, rajan=.0056)[who]; q, w = nearest_tri(mid, vb, t, skinF, f); sd = hyp(p1 - p0); H_.add([mid + o * .0001, mid + d * L * .55 - [0, L * .10, 0], mid + d * L + [0, L * .22, 0]], np.repeat(o[None], 3, 0), [np.linalg.norm(p1 - p0) * 1.15] * 3, (2, 1), rgb(26, 20, 20), reg(q, w), side=sd, dark=(1, 1))
    if who == 'rajan':
        for i in range(64): x = r.uniform(-1, 1); th = x * .205; y = 6.775 - .040 * x * x + r.uniform(-.030, .030) * (1 - .35 * abs(x)); p, nn = hu.at(th, y); q, w = nearest_tri(p, vb, t, skinF, f); d = hyp(np.array([.60 * np.sign(x) * min(1, abs(x) * 1.6 + .1), -.85, 0]) + nn * .35 + r.normal(0, .10, 3)); L = r.uniform(.0085, .0125); g = np.clip(r.normal(.22, .2), 0, 1); H_.add([p + nn * .0003, p + d * L * .5 + nn * .0012, p + d * L - nn * .0016], np.repeat(nn[None], 3, 0), [.0068, .0080, .0066], (1, 1), shade_of(((36, 32, 33),) * 2, .2) * (1 - g) + lin((138, 134, 132)) * g, reg(q, w), dark=(.6, 1.05), flip=r.random() < .5)
    A = H_.arrays(); A['mo'] = np.zeros((len(MORPHS), len(A['v']), 3)); rq = np.array([q for q, _ in roots]); rw = np.array([w for _, w in roots])
    for k, n in enumerate(MORPHS): d = (D[n][rq] * rw[..., None]).sum(1); A['mo'][k] = d[A['root']]
    return A
def nearest_tri(p, vb, t, skinF, f):
    c = vb[t].mean(1); i = np.argsort(((c - p) ** 2).sum(1))[:12]; best = None
    for j in i:
        d = 1 / (np.linalg.norm(vb[t[j]] - p, axis=1) + 1e-5); e = np.linalg.norm(vb[t[j]] - p, axis=1).sum()
        if best is None or e < best[0]: best = (e, t[j], d / d.sum())
    return best[1], best[2]

# ---- bake, paint, pack ----------------------------------------------------------------------------------------------------------------
def frames(p, tr, bc, N):
    t = np.array(p['f']); x = p['v'][t]; uv = p['uv'].reshape(-1, 3, 2); q0, q1, s0, s1 = [k[tr] for k in (x[:, 1] - x[:, 0], x[:, 2] - x[:, 0], uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0])]; q1p = np.cross(q1, N); q0p = np.cross(N, q0); TT = q1p * s0[:, :1] + q0p * s1[:, :1]; BB = q1p * s0[:, 1:] + q0p * s1[:, 1:]; det = np.maximum((TT * TT).sum(1), (BB * BB).sum(1)); sc = np.where(det == 0, 0, 1 / np.sqrt(det + 1e-30))[:, None]; return np.stack([TT * sc, BB * sc, N], 2) + np.eye(3) * 1e-9
def relief_normal(part, pos, nrm, h, k=1.0):
    """bend the normals by a height painted in the atlas"""
    RES_ = part.shape[0]
    def diff(ax):
        f = np.roll(pos, -1, ax) - pos; b = pos - np.roll(pos, 1, ax); hf = np.roll(h, -1, ax) - h; hb = h - np.roll(h, 1, ax); lf, lb = np.linalg.norm(f, axis=2), np.linalg.norm(b, axis=2); m = part >= 0; vf = m & (np.roll(part, -1, ax) == part) & (lf < 4.5 / RES_) & (lf > 1e-7); vb_ = m & (np.roll(part, 1, ax) == part) & (lb < 4.5 / RES_) & (lb > 1e-7); n = (vf * 1. + vb_); n1 = np.maximum(n, 1); return (f * vf[..., None] + b * vb_[..., None]) / n1[..., None], (hf * vf + hb * vb_) / n1, n > 0
    dx, hx, ox = diff(1); dy, hy, oy = diff(0); r1 = np.cross(dy, nrm); r2 = np.cross(nrm, dx); det = (dx * r1).sum(2); ok = ox & oy & (np.abs(det) > 1e-16); g = (r1 * hx[..., None] + r2 * hy[..., None]) / np.where(ok, det, 1)[..., None]; L = np.linalg.norm(g, axis=2, keepdims=True); g = g * np.minimum(1, 1.4 / np.maximum(L, 1e-9)); n = nrm - k * g * ok[..., None]; return n / (np.linalg.norm(n, axis=2, keepdims=True) + 1e-12)
def occlusion(P, dist=.055, samples=64):
    sc = bpy.context.scene; sc.world.light_settings.distance = dist; sc.cycles.samples = samples; obs = [view.mesh('hi', p['v'], p['f'], view.mat('w', (.8, .8, .8))) for p in P]; out = []
    for o in obs: o.data.color_attributes.new('ao', 'BYTE_COLOR', 'CORNER')
    for o, p in zip(obs, P): active(o); bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); L = np.array([l.vertex_index for l in o.data.loops]); c = np.zeros(len(L) * 4, 'f'); o.data.color_attributes['ao'].data.foreach_get('color', c); a, n = np.zeros(len(p['v'])), np.zeros(len(p['v'])); np.add.at(a, L, c.reshape(-1, 4)[:, 0]); np.add.at(n, L, 1); out.append(a / np.maximum(n, 1))
    [bpy.data.objects.remove(o) for o in obs]; return out
def spread(img, mask, n=8):
    from scipy.ndimage import distance_transform_edt
    d, (i, j) = distance_transform_edt(~mask, return_indices=True); o = img[i, j]; return np.where((d <= n * 2)[..., None], o, img[mask].mean(0))
def lipsheet():
    im = Image.new('L', (W, H), 0); x = np.linspace(-.238, .238, 41); up = 6.614 + (.086 * (1 - (np.abs(x) / .238) ** 1.7) - .012 * np.exp(-(x / .028) ** 2)); lo = 6.612 - .080 * (1 - (np.abs(x) / .238) ** 2.2); ImageDraw.Draw(im).polygon([((a - T0) * PX, (Y1 - b) * PX) for a, b in list(zip(x, up)) + list(zip(x, lo))[::-1]], fill=255); return blur(np.asarray(im, np.float32) / 255, 9)
def main(who, RES=2048, SHIP=1024):
    t0 = time.time(); log = lambda *a: print(f'[{who} {time.time() - t0:5.1f}]', *a, flush=True); out = os.environ.get('PEOPLE_OUT', os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets')); view.reset(); b = Body2(who); D = morphs(b, who); G = pickle.load(open(f'{mh.WORK}/{who}_cloth.pkl', 'rb')); qf, qs, qm = skin_quads(b, who); P = []
    sk = triang(island_uv(cut(b, qf, kind='skin', imp=2.4))); P.append(sk)
    if len(qs): c = cut(b, qs, kind='scalp', imp=.62); n0 = vnorm(c['v'], c['f']); n0 = n0 if (n0 * (c['v'] - Hull(b).c)).sum() > 0 else -n0; hl = hline(who, *canon(c['can'])); c['v'] = c['v'] + n0 * (CORE[who] * smooth01((hl - .055) / .13))[:, None]; q = smart(dict(v=c['v'], f=c['f'], w=c['w']), 1.2); c['uv'] = q['uv']; P.append(triang(c))
    mo = cut(b, qm, kind='mouth', imp=.35); q = smart(dict(v=mo['v'], f=mo['f'], w=mo['w']), 1.2); mo['uv'] = q['uv']; P.append(triang(mo)); te = teeth(b); te['uv'] = np.array([te['par'][i] for q in te['f'] for i in q]) * .05; te.update(kind='teeth', imp=1.6); P.append(te)
    if who == 'nurul':
        for d, k, im in zip(tudung(b, G['jacket']), ('tudung', 'under'), (.92, 1.3)): q = unwrap(dict(v=d['v'], f=d['f'], w=d['w']), np.where((c_ := np.array([d['par'][x].mean(0) for x in d['f']]))[:, 1] > 0, np.where(np.array([d['v'][x].mean(0)[2] for x in d['f']]) > Hull(b).c[2] - .012, 0, 1), 0)); d['uv'] = q['uv']; d.update(kind=k, imp=im); P.append(triang(d))
    if who == 'sim':
        for d, k, im in zip(cap(b), ('cap', 'bill'), (1.0, 1.1)): q = smart(dict(v=d['v'], f=d['f'], w=d['w']), 1.25); d['uv'] = q['uv']; d.update(kind=k, imp=im); P.append(triang(d))
    log('parts', [(p['kind'], len(p['f'])) for p in P], sum(len(p['f']) for p in P)); hairs_ = grow(b, who, np.r_[qf, qs].astype(int), D); log('hair', len(hairs_['f'])); 
    pack(P, SHIP); part, tr, bc = raster(P, RES); log('packed, fill', round((part >= 0).mean(), 3)); AO = occlusion(P); pos, nrm, ao, aux, h = np.zeros((RES, RES, 3)), np.zeros((RES, RES, 3)), np.ones((RES, RES)), np.zeros((RES, RES, 3)), np.zeros((RES, RES)); C, R, GM = np.zeros((RES, RES, 3)), np.full((RES, RES), .85), np.zeros((RES, RES)); log('occlusion')
    rel = relief(who); hs = rel['h']; cs = np.clip((hs - blur(hs, 9)) / .00028, -1, .6) * .26 + np.clip((blur(hs, 5) - blur(hs, 30)) / .0009, -1, .6) * .20; lips = lipsheet(); log('drawn'); N_ = {}
    for i, p in enumerate(P):
        m = part == i; f = np.array(p['f']); g = lambda a: (a[f[tr[m]]] * (bc[m] if a.ndim == 1 else bc[m][..., None])).sum(1); n = vnorm(p['v'], p['f']); p['n'] = n; pos[m] = g(p['v']); q = g(n); nrm[m] = q / (np.linalg.norm(q, axis=1, keepdims=True) + 1e-12); ao[m] = np.clip(g(AO[i]), 0, 1); a = p.get('can', p.get('par')); aux[m] = g(a) if a.shape[1] == 3 else np.c_[g(a), 0 * g(a)[:, :1]]
        X, A = pos[m], ao[m]; k = p['kind']; hh = np.zeros(m.sum())
        if k in ('skin', 'scalp'):
            can = aux[m]; th, y = canon(can); nk_ = vnorm(p['can'], p['f']); un = smooth01((-g(nk_)[:, 1] - .45) / .3) * (y < 6.6) * (y > 5.95); hl = hline(who, th, y)
        if k == 'skin':
            ld = np.maximum(0, lidmask(th, y) - 1) * .05 + 9 * (np.abs(np.abs(th) - .3) > .4); ear = smooth01((np.abs(can[:, 0]) - .70) / .06) * (y > 6.8) * (y < 7.42); hh = sample(hs, th, y) * (1 - un) * (1 - .8 * ear); c, r, gm = colour(who, rel, th, y, X, A, sample(cs, th, y) * (1 - un) * (1 - ear), un, sample(lips, th, y), ld, ear)
            root = dict(goh=rgb(70, 66, 66), rajan=rgb(30, 27, 28), sim=rgb(150, 144, 136), nurul=rgb(24, 20, 20))[who]; root = variants.get('root', root); st = noise(X * [1, .35, 1], 900) * .5 + .5 * noise(X * [.4, 1, .4], 700); e = smooth01((hl + .035 + .05 * st + .02 * fbm(X, 60)) / .085) * (1 - ear) * (np.abs(th) < 3.2); e = e * (.92 if who != 'sim' else .55 * smooth01(.5 + st)); sh = smooth01((hl + .16) / .16) * (1 - ear) * (.34 if who != 'sim' else .10); c = c * (1 - sh)[:, None]; c = mix(c, root * (1 + .5 * st)[:, None], e if who != 'nurul' else 0 * e); r = r + .15 * e
            if who == 'nurul': rm = np.array(RIM); y_r = np.interp(np.abs(th), rm[:4, 0], rm[:4, 1]); c = c * (1 - .45 * smooth01((y - y_r + .09) / .09) * (np.abs(th) < .76))[:, None]
        elif k == 'scalp':
            if who == 'goh': s_ = 1 - np.abs(noise(X, 135)) * 2.6 + .55 * noise(X, 330); s_ = np.clip(s_, -1, 1); hh = s_ * .0016; c = mix(*variants.get('core', (rgb(44, 42, 43), rgb(134, 131, 129))), np.clip(.34 + .42 * s_ + .25 * fbm(X, 22), 0, 1))
            else: s_ = noise(np.c_[X[:, 0] * 900, X[:, 1] * 260, X[:, 2] * 40] / 900, 900); hh = s_ * .0007; c = rgb(33, 30, 32) * (1 + .55 * s_)[:, None]
            c = c * (.45 + .55 * A)[:, None]; r = np.full(len(c), .62 if who == 'rajan' else .85); gm = 0 * r
        elif k == 'mouth': c = np.tile(rgb(30, 13, 13), (len(X), 1)) * (.25 + .75 * A)[:, None]; r = np.full(len(X), .35); gm = 0 * r
        elif k == 'teeth': u = aux[m][:, 0] * 2 * 15; v_ = aux[m][:, 1]; lo_ = v_ > .24; e = np.abs(u % 1 - .5) * 2; t = np.where(lo_, (v_ - .25) / .225, 1 - v_ / .225); c = np.tile(rgb(176, 164, 138), (len(X), 1)) * (1 - .75 * smooth01((e - .72) / .25) - .0)[:, None]; c = mix(c, rgb(96, 52, 48), smooth01((np.where(lo_, t, 1 - (1 - t)) * 0 + np.where(lo_, t - .62, .38 - t) + .10 * (1 - e ** 2)) / .12)); c *= (1 - .75 * np.abs(aux[m][:, 0] * 4 - 1) ** 2)[:, None] * .72; hh = -.0009 * smooth01((e - .7) / .3); r = np.full(len(X), .28); gm = 0 * r
        elif k in ('tudung', 'under'):
            a, s = aux[m][:, 0], aux[m][:, 1]; slub = lambda f1, f2: noise(np.c_[X[:, 0] * f1 + X[:, 2] * f1 * .8, X[:, 1] * f2, X[:, 2] * f1 * .3], 1.0); w1, w2 = slub(60, 1100), slub(1000, 55); wv = .5 * w1 + .5 * w2
            if k == 'tudung':
                hh = wv * .00012 + .0009 * fbm(X, 45, 2) * smooth01((s - .3) / .3); c = np.tile(rgb(196, 186, 165), (len(X), 1)) * (1 + .085 * wv + .04 * fbm(X, 9))[:, None]; e0 = bump(s - 1.93, .010); c = mix(c, c * .70, .55 * bump(s - 1.915, .007) + .5 * bump(s - .055, .010)); hh -= .0006 * bump(s - 1.915, .012); pin_ = Hull(b).at(0, 6.10)[0] + [0, -.012, .006]; rl = X - pin_; ds = np.linalg.norm(rl, axis=1); rd = lambda q: (1 - np.abs(np.sin(q))) ** 1.3; dn = smooth01((s - 1.0) / .2) * smooth01((np.cos(a) + .25) / .5); q1 = rd((ds + .045 * np.sin(a) + .022 * fbm(X + 3, 12)) / .0190 * np.pi * .5) * smooth01(.30 + 1.3 * noise(X + 2, 15)); hd_ = smooth01((s - .08) / .15) * smooth01((1.1 - s) / .2); ps = np.arctan2(rl[:, 1], np.maximum(.002, np.hypot(rl[:, 2], np.abs(rl[:, 0]) * .55))); q2 = rd(ps * 9 + 1.6 * np.sin(ps * 3) + .8 * noise(X, 14)) * smooth01((1.0 - ps) / .5); fo = dn * q1 * .0026 + hd_ * q2 * .0030 * smooth01(ds / .06); hh += fo; c = c * (.86 + .14 * smooth01(fo / .0016 + .12 + (1 - np.maximum(dn, hd_ * smooth01((1.0 - ps) / .5)))))[:, None]; line = np.sin(a) * .82 * (s - 1) + (s - 1.42); fr = smooth01((np.cos(a) + .1) / .3) * smooth01((s - 1.03) / .1); hh -= .0016 * fr * smooth01((line + .012) / .012); c = mix(c, c * .62, fr * bump(line - .012, .020) * .8); c = mix(c, c * .78, .7 * fr * bump(line + .055, .007)); c = mix(c, rgb(150, 138, 122), .22 * smooth01(.3 + fbm(X + 5, 14)) * smooth01((s - 1.5) / .4))
            else: hh = wv * .00006; c = np.tile(rgb(116, 104, 96), (len(X), 1)) * (1 + .08 * wv)[:, None]; c = mix(c, c * .6, .7 * bump(s - .32, .05))
            c = c * (.30 + .70 * A ** 1.15)[:, None] * (1 + (1 - A)[:, None] * np.array([-.06, 0, .07])); r = np.full(len(c), .92); gm = 0 * r
        elif k in ('cap', 'bill'):
            a, s, lay = aux[m].T; wv = noise(X, 900) * .6 + noise(X * [1, 3, 1], 420) * .4; c = np.tile(rgb(76, 84, 98), (len(X), 1)) * (1 + .10 * wv)[:, None]; c = mix(c, rgb(122, 126, 130), np.clip(.30 * smooth01(fbm(X, 13) + .1) + (.30 * smooth01((s - .5) / .4) if k == 'cap' else .25 * smooth01((s - .75) / .2)), 0, .6)); hh = wv * .00009
            if k == 'cap': sm = np.abs((a / (np.pi / 3)) % 1 - .5) * np.pi / 3 * .095 * np.cos(np.clip(s, 0, 1) * 1.45); c = mix(c, c * .52, .85 * bump(sm, .0009)); c = mix(c, c * 1.18, .5 * (bump(sm - .0034, .0006)) * (np.sin(X[:, 1] * 2600) > -.2)); hh -= .0011 * bump(sm, .0013); hh += .0012 * fbm(X, 34, 2); c = mix(c, c * .66, .6 * bump(s - .10, .012)); c = mix(c, rgb(168, 162, 148), .30 * bump(s - .13 - .03 * noise(X, 40), .035)); hh -= .0005 * bump(s - .10, .014)
            else: row = np.abs(((s * .072) / .0085) % 1 - .5) * .0085; c = mix(c, c * .70, .7 * bump(row, .0007)); hh -= .00035 * bump(row, .0011); c = mix(c, c * .55, lay); c = mix(c, rgb(150, 150, 146), .5 * smooth01((s - .955) / .03))
            c = c * (.32 + .68 * A)[:, None]; r = np.full(len(c), .93); gm = 0 * r
        C[m] = c; R[m] = r; GM[m] = gm; h[m] = hh
    n2 = relief_normal(part, pos, nrm, h, 1.25); tn = np.zeros((RES, RES, 3)) + [0, 0, 1.]
    for i, p in enumerate(P): m = part == i; M = frames(p, tr[m], bc[m], nrm[m]); w = np.linalg.solve(M, n2[m][..., None])[..., 0]; w[:, 2] = np.maximum(w[:, 2], .15); w[:, :2] = np.clip(w[:, :2], -2, 2); tn[m] = w / np.linalg.norm(w, axis=1, keepdims=True)
    log('painted'); mask = part >= 0; full = RES >= 2048; src = f'{mh.WORK}/heads/{who}'; os.makedirs(src, exist_ok=True); img = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8')[::-1]); aoL = np.clip(ao, 0, 1)
    ic, im_, ir = img(spread(np.clip(C, 0, 1), mask, 10)), img(spread(tn, mask, 10) * .5 + .5), img(spread(np.dstack([aoL, R, GM]), mask, 10)); full and (ic.save(f'{src}/albedo_2048.png'), im_.save(f'{src}/normal_2048.png'), ir.save(f'{src}/ao_rough_grey_2048.png')); s_ = lambda i, z: i.resize((z, z), Image.LANCZOS)
    s_(ic, SHIP).filter(ImageFilter.UnsharpMask(1, 60, 0)).save(f'{out}/people_{variants.name(who)}_h.webp', quality=88, method=6); s_(im_, SHIP).save(f'{out}/people_{variants.name(who)}_hn.webp', quality=86, method=6); s_(ir, SHIP // 2).save(f'{out}/people_{variants.name(who)}_hr.webp', quality=84, method=6)
    if not os.path.exists(f'{out}/people_hair.webp') or who == 'goh': hair.atlas(f'{out}/people_hair.webp')
    export(b, who, P, hairs_, D, out, src, log, full)
def export(b, who, P, hr, D, out, src, log, full):
    eyes = [eyeball(b, s) for s in 'LR']; Lm = [D[n] for n in MORPHS]; V, N, U, Wt, E, F, M = [], [], [], [], [], [], []; o = 0; tm = lambda p: np.array([d[p['ids']] for d in Lm]) if 'ids' in p else None
    f_ = B['f'][mh.group('body')]; lipid = np.nonzero((np.abs(canon(K)[0]) < .25) & (np.abs(K[:, 1] - 6.60) < .02) & (K[:, 2] > 1.2))[0]
    def body_delta(v, ids): i = np.array([ids[np.argmin(((b.vb[ids] - x) ** 2).sum(1))] for x in v]); return np.array([d[i] for d in Lm])
    for p in P:
        f = np.array(p['f']); uv = p['uv'].reshape(-1, 3, 2); md = tm(p)
        if md is None: md = np.zeros((len(MORPHS), len(p['v']), 3))
        if p['kind'] in ('tudung', 'under'):
            sk = np.unique(np.concatenate([q['ids'] for q in P if q['kind'] == 'skin'])); d2 = np.sqrt(((p['v'][:, None] - b.vb[sk][None]) ** 2).sum(2)); j = d2.argmin(1); md = np.array([d[sk[j]] for d in Lm]) * np.exp(-(d2.min(1) / .030) ** 2)[None, :, None]; md[0] = 0
        if p['kind'] == 'teeth': chin = lipid[K[lipid, 1] < 6.61]; low = p['row'] == 1; j = D['open'][chin].mean(0), D['wrong'][chin].mean(0); md[3][low] = j[0] * .8; md[4][low] = j[1] * .8; md[4] += (p['v'] - p['v'].mean(0)) * [.55, 0, 0]
        key = {}; fi = np.zeros_like(f); flag = dict(skin=0, scalp=40, mouth=20, teeth=20).get(p['kind'], 80)
        for a in range(len(f)):
            for c in range(3):
                kk = (f[a, c], round(float(uv[a, c, 0]), 5), round(float(uv[a, c, 1]), 5))
                if kk not in key: key[kk] = len(key) + o; i = f[a, c]; V.append(p['v'][i]); N.append(p['n'][i]); U.append(uv[a, c]); Wt.append(p['w'][i]); E.append((0, 0, 0, flag)); M.append(md[:, i])
                fi[a, c] = key[kk]
        F.append(fi); o += len(key)
    for e in eyes:
        n = vnorm(e['v'], e['f']); s = 1 if (n * (e['v'] - e['v'].mean(0))).sum() > 0 else -1; f = np.array(e['f']); f = f if s > 0 else f[:, ::-1]; V += list(e['v']); N += list(n * s); U += [(0, 0)] * len(n); Wt += list(e['w']); E += [(u[0] / 1.5 * 127, u[1] / 1.5 * 127, 127, 0) for u in e['eye']]; M += [np.zeros((len(MORPHS), 3))] * len(n); F.append(f + o); o += len(n)
    V, N, U, Wt, E, F, M = np.array(V), np.array(N), np.array(U), np.array(Wt), np.array(E), np.concatenate(F), np.array(M); idx = np.argsort(-Wt, 1)[:, :4]; ww = np.take_along_axis(Wt, idx, 1); ww /= ww.sum(1, keepdims=True); wq = np.round(ww * 255).astype(int); wq[:, 0] += 255 - wq.sum(1); q4 = lambda n: np.c_[(n * 127).round(), 0 * n[:, :1]].astype('i1'); HM = hr['mo'].transpose(1, 0, 2); ms = float(max(np.abs(M).max(), np.abs(HM).max())); lo, hi = np.minimum(V.min(0), hr['v'].min(0)), np.maximum(V.max(0), hr['v'].max(0)); pq = lambda v: ((v - lo) / (hi - lo) * 65535).round().astype('<u2'); mm = np.nonzero(np.abs(M).max((1, 2)) > 2e-5)[0]; hm = np.nonzero(np.abs(HM).max((1, 2)) > 2e-5)[0]; mq = lambda m: (m.transpose(1, 0, 2) / ms * 32767).round().astype('<i2')
    face_ = [('position', pq(V)), ('normal', q4(N)), ('uv', (np.clip(U, 0, 1) * 65535).round().astype('<u2')), ('eye', np.round(E).astype('i1')), ('skinIndex', idx.astype('u1')), ('skinWeight', wq.astype('u1')), ('index', F.astype('<u2').ravel()), ('morphIndex', mm.astype('<u2')), ('morph', mq(M[mm]))]; ha = [('position', pq(hr['v'])), ('normal', q4(hr['n'])), ('uv', (np.clip(hr['uv'], 0, 1) * 65535).round().astype('<u2')), ('color', np.c_[(np.clip(hr['c'], 0, 1) * 255).round(), 255 + 0 * hr['c'][:, :1]].astype('u1')), ('index', hr['f'].astype('<u2').ravel()), ('morphIndex', hm.astype('<u2')), ('morph', mq(HM[hm]))]
    J = b.Jb; hd = dict(who=who, lo=lo.tolist(), hi=hi.tolist(), morphs=MORPHS, morphScale=ms, eyeR=float(eye_geo(b, 'L')[1]), bones=[[n, -1 if J[n][0] is None else BI[J[n][0]], *np.round(J[n][1], 5).tolist()] for n in mh.BONES], head=BI['head'], face=dict(verts=len(V), tris=len(F), arrays=[]), hair=dict(verts=len(hr['v']), tris=len(hr['f']), arrays=[])); buf = b''
    for part, L in (('face', face_), ('hair', ha)):
        for n, a in L: buf += b'\0' * (-len(buf) % 4); hd[part]['arrays'].append([n, a.dtype.str[1:], len(buf), int(a.size)]); buf += a.tobytes()
    j = json.dumps(hd, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 4) % 4); open(f'{out}/people_{variants.name(who)}_h.bin', 'wb').write(struct.pack('<I', len(j)) + j + buf); log('face', len(V), len(F), 'hair', len(hr['v']), len(hr['f']), 'bin', (len(buf) + len(j)) // 1024, 'K')
    np.savez_compressed(f'{src}/head.npz', v=V, n=N, uv=U, f=F, eye=E, morph=M.transpose(1, 0, 2), morphs=MORPHS, hair_v=hr['v'], hair_n=hr['n'], hair_uv=hr['uv'], hair_c=hr['c'], hair_f=hr['f'], hair_morph=hr['mo'], eyeL=J['eyeL'][1], eyeR=J['eyeR'][1], eye_radius=eye_geo(b, 'L')[1], head_joint=J['head'][1], neck_joint=J['neck'][1]); full and blend(who, src, V, F, U, M, E, hr, out); log('sources', src)
def blend(who, src, V, F, U, M, E, hr, out):
    """a .blend anybody can open: face with shape keys, hair cards, packed pictures"""
    view.reset(); o = view.mesh('face_' + who, V, F.tolist()); u = o.data.uv_layers.new(name='uv'); u.data.foreach_set('uv', U[F].astype('f').ravel()); o.shape_key_add(name='rest')
    for k, n in enumerate(MORPHS): s = o.shape_key_add(name=n); s.data.foreach_set('co', view.B(V + M[:, k]).astype('f').ravel())
    im = lambda p, cs: (lambda i: (setattr(i.colorspace_settings, 'name', cs), i)[1])(bpy.data.images.load(p)); m = bpy.data.materials.new('skin'); m.use_nodes = True; T = m.node_tree; bs = T.nodes['Principled BSDF']
    a = T.nodes.new('ShaderNodeTexImage'); a.image = im(f'{src}/albedo_2048.png', 'sRGB'); T.links.new(a.outputs[0], bs.inputs['Base Color']); r = T.nodes.new('ShaderNodeTexImage'); r.image = im(f'{src}/ao_rough_grey_2048.png', 'Non-Color'); sp = T.nodes.new('ShaderNodeSeparateColor'); T.links.new(r.outputs[0], sp.inputs[0]); T.links.new(sp.outputs[1], bs.inputs['Roughness']); n = T.nodes.new('ShaderNodeTexImage'); n.image = im(f'{src}/normal_2048.png', 'Non-Color'); nm = T.nodes.new('ShaderNodeNormalMap'); nm.uv_map = 'uv'; T.links.new(n.outputs[0], nm.inputs['Color']); T.links.new(nm.outputs[0], bs.inputs['Normal'])
    bs.inputs['Subsurface Weight'].default_value = .12; bs.inputs['Subsurface Scale'].default_value = .004; o.data.materials.append(m); e = bpy.data.materials.new('eye'); e.use_nodes = True; T = e.node_tree; at = T.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'eye'; ramp = T.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position = .44; ramp.color_ramp.elements[0].color = (.012, .007, .005, 1); ramp.color_ramp.elements[1].position = .50; ramp.color_ramp.elements[1].color = (.42, .37, .32, 1); T.links.new(at.outputs['Fac'], ramp.inputs[0]); bs = T.nodes['Principled BSDF']; T.links.new(ramp.outputs[0], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .06; o.data.materials.append(e)
    r_ = np.hypot(E[:, 0], E[:, 1]) / 127 * 1.5; at_ = o.data.attributes.new('eye', 'FLOAT', 'POINT'); at_.data.foreach_set('value', r_.astype('f')); ise = E[F[:, 0], 2] > 0; o.data.polygons.foreach_set('material_index', ise.astype(int))
    h = view.mesh('hair_' + who, hr['v'], hr['f'].tolist()); u = h.data.uv_layers.new(name='uv'); u.data.foreach_set('uv', hr['uv'][hr['f']].astype('f').ravel()); ca = h.data.color_attributes.new('tint', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.c_[hr['c'] ** 2.2, np.ones(len(hr['c']))].astype('f').ravel()); h.shape_key_add(name='rest')
    for k, n in enumerate(MORPHS): s = h.shape_key_add(name=n); s.data.foreach_set('co', view.B(hr['v'] + hr['mo'][k]).astype('f').ravel())
    m = bpy.data.materials.new('hair'); m.use_nodes = True; T = m.node_tree; bs = T.nodes['Principled BSDF']; a = T.nodes.new('ShaderNodeTexImage'); a.image = im(f'{out}/people_hair.webp', 'sRGB'); c = T.nodes.new('ShaderNodeAttribute'); c.attribute_name = 'tint'; x = T.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; T.links.new(a.outputs[0], x.inputs[6]); T.links.new(c.outputs[0], x.inputs[7]); T.links.new(x.outputs[2], bs.inputs['Base Color']); T.links.new(a.outputs[1], bs.inputs['Alpha']); bs.inputs['Roughness'].default_value = .55; h.data.materials.append(m)
    bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=f'{src}/head.blend', compress=True)
def rehair(who):
    """grow the hair again and leave the face alone"""
    view.reset(); b = Body2(who); D = morphs(b, who); qf, qs, qm = skin_quads(b, who); hr = grow(b, who, np.r_[qf, qs].astype(int), D); out = os.environ.get('PEOPLE_OUT', os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets')); fn = f'{out}/people_{variants.name(who)}_h.bin'; raw = open(fn, 'rb').read(); n = struct.unpack('<I', raw[:4])[0]; hd = json.loads(raw[4:4 + n]); T = dict(u2='<u2', i2='<i2', u1='u1', i1='i1'); A = [(k, np.frombuffer(raw, T[t], c, 4 + n + o)) for k, t, o, c in hd['face']['arrays']]
    lo0, hi0 = np.array(hd['lo']), np.array(hd['hi']); V = dict(A)['position'].reshape(-1, 3) / 65535 * (hi0 - lo0) + lo0; HM = hr['mo'].transpose(1, 0, 2); ms0 = hd['morphScale']; ms = max(ms0, float(np.abs(HM).max())); lo, hi = np.minimum(V.min(0), hr['v'].min(0)), np.maximum(V.max(0), hr['v'].max(0)); pq = lambda v: ((v - lo) / (hi - lo) * 65535).round().astype('<u2'); q4 = lambda n: np.c_[(n * 127).round(), 0 * n[:, :1]].astype('i1'); hm = np.nonzero(np.abs(HM).max((1, 2)) > 2e-5)[0]
    A = [(k, pq(V) if k == 'position' else (a * (ms0 / ms)).round().astype('<i2') if k == 'morph' else a) for k, a in A]; ha = [('position', pq(hr['v'])), ('normal', q4(hr['n'])), ('uv', (np.clip(hr['uv'], 0, 1) * 65535).round().astype('<u2')), ('color', np.c_[(np.clip(hr['c'], 0, 1) * 255).round(), 255 + 0 * hr['c'][:, :1]].astype('u1')), ('index', hr['f'].astype('<u2').ravel()), ('morphIndex', hm.astype('<u2')), ('morph', (HM[hm].transpose(1, 0, 2) / ms * 32767).round().astype('<i2'))]; hd.update(lo=lo.tolist(), hi=hi.tolist(), morphScale=ms); hd['hair'].update(verts=len(hr['v']), tris=len(hr['f'])); buf = b''
    for part, L in (('face', A), ('hair', ha)):
        hd[part]['arrays'] = []
        for k, a in L: buf += b'\0' * (-len(buf) % 4); hd[part]['arrays'].append([k, a.dtype.str[1:], len(buf), int(a.size)]); buf += a.tobytes()
    j = json.dumps(hd, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 4) % 4); open(fn, 'wb').write(struct.pack('<I', len(j)) + j + buf); print(who, 'hair', len(hr['f']), 'face', hd['face']['tris'], (len(buf) + len(j)) // 1024, 'K')
if __name__ == '__main__': (rehair if len(sys.argv) > 2 else lambda w: main(w, RES=int(os.environ.get('RES', 2048))))(sys.argv[1]) if len(sys.argv) > 2 else main(sys.argv[1], RES=int(os.environ.get('RES', 2048)))
