"""Everything that lies on the skin: folds, pores, veins, brows, stubble, dry lips. Drawn on an unrolled canonical head (angle, height), so one hand draws four faces."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
try: from scipy.ndimage import gaussian_filter as blur, map_coordinates
except ImportError: raise
from cloth import smooth01
from paint import rgb, mix, noise, fbm, bump
ZC, T0, T1, Y0, Y1, PX = .35, -1.75, 1.75, 5.5, 8.5, 1000          # a pixel is about a tenth of a millimetre
W, H = int((T1 - T0) * PX), int((Y1 - Y0) * PX)
def canon(K): return np.arctan2(K[..., 0], K[..., 2] - ZC), K[..., 1]
def spline(P, n=60):
    P = np.array(P, float); P = np.concatenate([[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]); o = []
    for i in range(1, len(P) - 2):
        t = np.linspace(0, 1, n // (len(P) - 3) + 1)[:, None]; a, b, c, d = P[i - 1:i + 3]; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.concatenate(o)
class Sheet:
    def __init__(s): s.im = Image.new('F', (W, H), 0); s.d = ImageDraw.Draw(s.im)
    def xy(s, p): return ((p[0] - T0) * PX, (Y1 - p[1]) * PX)
    def line(s, pts, w, v, taper=(.25, .35), add=False):
        """a stroke that swells and fades. w in pixels"""
        p = np.asarray(pts); n = len(p); t = np.linspace(0, 1, n); e = np.minimum(1, t / max(taper[0], 1e-3)) * np.minimum(1, (1 - t) / max(taper[1], 1e-3)); e = e ** .8
        for i in range(n - 1): s.d.line([s.xy(p[i]), s.xy(p[i + 1])], fill=float(v * e[i]), width=max(1, int(round(w * (.35 + .65 * e[i])))))
    def arr(s, b=0): a = np.asarray(s.im, np.float32); return blur(a, b) if b else a
def sample(a, th, y): return map_coordinates(a, [np.clip((Y1 - y) * PX, 0, H - 1).ravel(), np.clip((th - T0) * PX, 0, W - 1).ravel()], order=1, mode='nearest').reshape(th.shape)
def wob(r, P, a): P = np.array(P, float); return P + r.normal(0, a, P.shape)

AGE = dict(goh=dict(nl=.75, mar=.75, fore=.75, crow=1.0, glab=.45, bag=.55, neck=1.0, fine=.9, lipv=.8, pores=.7, spots=.9, vein=.5), rajan=dict(nl=.8, mar=.5, fore=.9, crow=.8, glab=.9, bag=.9, neck=.7, fine=.55, lipv=.55, pores=1.1, spots=.25, vein=.6),
           sim=dict(nl=1.0, mar=1.0, fore=1.15, crow=1.25, glab=.9, bag=1.1, neck=1.3, fine=1.25, lipv=1.0, pores=.8, spots=1.2, vein=1.1), nurul=dict(nl=.22, mar=.15, fore=.10, crow=.18, glab=.12, bag=.55, neck=.35, fine=.22, lipv=.6, pores=.6, spots=.12, vein=.6))
import variants
variants.patch(AGE, 'age')
def folds(who):
    """returns (deep, fine) : metres of relief on the unrolled head, valleys negative"""
    A = AGE[who]; r = np.random.default_rng(variants.get('seed', {'goh': 1, 'rajan': 2, 'sim': 3, 'nurul': 4}[who])); D, M, F = Sheet(), Sheet(), Sheet()
    for s in (-1, 1):
        k = lambda P, j=.004: spline([(s * a, b) for a, b in wob(r, P, j)])
        asy = 1 + s * r.uniform(-.18, .18)
        D.line(k([(.165, 6.95), (.235, 6.84), (.292, 6.70), (.318, 6.56), (.310, 6.44)], .009), 44, .34 * A['nl'] * asy, (.35, .6))                                     # nose to mouth
        M.line(k([(.262, 6.60), (.285, 6.52), (.280, 6.42), (.262, 6.33)], .009), 18, .34 * A['mar'] * asy, (.35, .6))
        for q in range(2): M.line(k([(.335 + .035 * q, 6.72 - .05 * q), (.365 + .03 * q, 6.58), (.352 + .03 * q, 6.44)]), 7, .35 * A['mar'] * A['fine'], (.4, .5))
        D.line(k([(.175, 7.225), (.235, 7.155), (.320, 7.115), (.410, 7.145), (.470, 7.205)]), 15, .75 * A['bag'], (.15, .4)); M.line(k([(.185, 7.195), (.260, 7.100), (.360, 7.050), (.455, 7.085)]), 9, .5 * A['bag'], (.2, .5))      # tired eyes, two shelves
        for q in range(9): x0 = r.uniform(.20, .34); y0 = r.uniform(7.12, 7.21); F.line(k([(x0, y0), (x0 + .06, y0 - .018 + r.normal(0, .006)), (x0 + .13, y0 + .012)], .003), 3, .55 * A['fine'], (.4, .5))
        for q in range(7 if A['crow'] > .5 else 4): a = -.62 + q * .22 + r.normal(0, .06); L = r.uniform(.12, .24); p0 = np.array([.462 + .012 * abs(a), 7.295 + a * .055]); M.line(k([p0, p0 + L * .5 * np.array([np.cos(a), np.sin(a)]), p0 + L * np.array([np.cos(a * 1.15), np.sin(a * 1.15) - .10])], .003), r.uniform(5, 9), .62 * A['crow'] * r.uniform(.6, 1), (.12, .7))
        for q in range(2): D.line(k([(.045 + .03 * q, 7.36), (.060 + .022 * q, 7.44), (.056 + .03 * q, 7.55)]), 11, .45 * A['glab'] * (1 - .35 * q) * asy, (.3, .5))
        M.line(k([(.03, 7.300), (.09, 7.315), (.135, 7.345)]), 7, .5 * A['glab'], (.4, .5))
        for q in range(3): M.line(k([(.215 + .05 * q, 7.375 + .012 * q), (.30, 7.408 + .014 * q), (.40, 7.395 + .010 * q), (.465, 7.350)], .003), 5 if q else 8, (.75 - .2 * q) * max(.35, A['crow'] * .8), (.25, .35))                    # upper lid, folded on itself
        for q in range(8): x0 = r.uniform(.42, .80); y0 = r.uniform(6.55, 7.05); a = r.normal(-1.1, .25); L = r.uniform(.10, .22); F.line(k([(x0, y0), (x0 + L * .5 * np.cos(a), y0 + L * .5 * np.sin(a)), (x0 + L * np.cos(a + .2), y0 + L * np.sin(a + .2))], .006), 3, .4 * A['fine'] * (A['fine'] > .5), (.4, .5))
        for q in range(5): x0 = r.uniform(.25, .9); M.line(k([(x0, 6.12), (x0 * .92, 5.95), (x0 * .80, 5.78)], .02), 30, .16 * A['neck'], (.5, .5))                                                                               # cords
        M.line(k([(1.16, 7.25), (1.14, 7.10), (1.16, 6.92)]), 9, .6 * A['fine'], (.3, .3))
    for q, y in enumerate((7.63, 7.72, 7.81, 7.90, 7.985)):
        for part in range(2): x = np.linspace(-.46 if part == 0 else -.02, .04 if part == 0 else .47, 7) + r.normal(0, .012); D.line(spline(np.c_[x, y + .022 * np.cos(x * 5.2) + r.normal(0, .010, 7) - .018 * part]), r.uniform(8, 15), A['fore'] * r.uniform(.16, .46) * (1 - .10 * q), (.5, .5))
    for y in (6.00, 5.88, 5.77): x = np.linspace(-1.0, 1.0, 9); M.line(spline(np.c_[x, y - .05 * np.cos(x * 1.4) + r.normal(0, .008, 9)]), 10, .42 * r.uniform(.6, 1.1) * A['neck'], (.45, .45))
    for q in range(26): x = r.uniform(-.8, .8); y = r.uniform(5.72, 6.12); F.line(spline(wob(r, [(x, y), (x + .06, y + .01), (x + .13, y)], .008)), 3, .5 * A['neck'], (.4, .4))
    x = np.linspace(-.13, .13, 7); M.line(spline(np.c_[x, 6.455 + .03 * np.cos(x * 11) + r.normal(0, .003, 7)]), 9, .55 * max(.4, A['mar']), (.35, .35))                                                                      # under the lip
    for q in range(13):                                                                                                                                                                                                # lines a mouth keeps
        x = -.20 + .40 * (q + r.uniform(-.2, .2)) / 12; F.line(spline(wob(r, [(x * 1.00, 6.665 - .05 * abs(x) / .2), (x * 1.05, 6.715 - .03 * abs(x) / .2), (x * 1.10, 6.765)], .003)), 4, .55 * A['lipv'] * A['fine'] * r.uniform(.4, 1), (.1, .7))
    deep = -(blur(np.asarray(D.im), 9) * 1.5 - .75 * blur(np.asarray(D.im), 30)) * .0016; mid = -(blur(np.asarray(M.im), 3) * 1.6 - .7 * blur(np.asarray(M.im), 11)) * .00075; fine = -(blur(np.asarray(F.im), 1.4) * 1.6 - .5 * blur(np.asarray(F.im), 5)) * .00034
    lip = Sheet()                                                                                                                                                                                                       # dry lips
    for q in range(70): x = r.uniform(-.225, .225); up = r.random() < .42; y = 6.625 if up else 6.605; e = 1 - (abs(x) / .235) ** 2; L = (.070 if up else -.062) * e * r.uniform(.6, 1.05); lip.line(spline(wob(r, [(x, y), (x * 1.03, y + L * .5), (x * 1.05, y + L)], .0025)), r.uniform(2, 5), r.uniform(.4, 1), (.1, .4))
    lipg = -blur(np.asarray(lip.im), 1.6) * .00030
    return (deep + mid + fine + lipg).astype(np.float32), blur(np.asarray(D.im), 9), blur(np.asarray(M.im), 5), lipg
def pores(who):
    """a skin texture that changes from place to place"""
    A = AGE[who]; r = np.random.default_rng(9); n = r.normal(size=(H, W)).astype(np.float32); a = blur(n, 1.5) * 6.5; b = blur(n[::-1], 3.2) * 13; c = blur(n[:, ::-1], 8) * 30; pit = -np.maximum(0, a - .85) * 1.0; T, Y = np.meshgrid(np.linspace(T0, T1, W), np.linspace(Y1, Y0, H)); t = np.abs(T)
    nose = bump(t, .16) * smooth01((Y - 6.80) / .06) * smooth01((7.25 - Y) / .2); cheek = bump(np.hypot(t - .33, (Y - 6.95) * .9), .20); fore = bump(np.hypot(T * .7, Y - 7.72), .30); k = .35 + 1.0 * nose + .8 * cheek + .45 * fore + .4 * bump(np.hypot(T, Y - 6.35), .16)
    return ((pit * .000060 * k + b * .0000085 + c * .000014 * (.6 + A['fine'])) * A['pores']).astype(np.float32)
def veins(who, seed=0):
    A = AGE[who]; r = np.random.default_rng(20 + len(who)); S = Sheet()
    def grow(p, a, L, w, v, depth=0):
        pts = [np.array(p, float)]
        for i in range(int(L / .012)): a += r.normal(0, .24); pts.append(pts[-1] + .012 * np.array([np.cos(a), np.sin(a)]))
        S.line(np.array(pts), w, v, (.05, .6))
        if depth < 3:
            for _ in range(r.integers(1, 4)): q = pts[r.integers(2, max(3, len(pts)))] if len(pts) > 2 else pts[0]; grow(q, a + r.choice([-1, 1]) * r.uniform(.5, 1.0), L * r.uniform(.4, .7), max(2, w * .65), v * .75, depth + 1)
    for s in (-1, 1):
        for q in range(4): grow((s * r.uniform(.62, .78), r.uniform(7.40, 7.65)), np.pi / 2 - s * r.uniform(.1, .9), r.uniform(.25, .45), 9, 1)
        for q in range(5): grow((s * r.uniform(.22, .42), 7.20), -np.pi / 2 + s * r.uniform(-.2, .9), r.uniform(.10, .20), 5, .7)
        for q in range(2): grow((s * r.uniform(.45, .7), 6.35), -np.pi / 2, .5, 9, .8)
        for q in range(3): grow((s * r.uniform(.05, .3), 7.6), np.pi / 2 + r.normal(0, .4), .35, 7, .6)
    return blur(np.asarray(S.im), 3.0) * A['vein']
BROW = dict(goh=(190, .0, rgb(70, 62, 60), .85, .028), rajan=(300, .25, rgb(24, 20, 20), .95, .040), sim=(150, .1, rgb(158, 152, 146), .8, .036), nurul=(300, .0, rgb(34, 27, 26), .95, .025))
if variants.V: _b = variants.V['brow']; BROW[variants.V['of']] = (_b['n'], .1, _b['col'], .9, _b['wide'])
def hairs(who):
    """brows, stubble, down: (ink, height)"""
    r = np.random.default_rng(31); n, join, _, dark, wide = BROW[who]; S = Sheet(); under = Sheet()
    for s in (-1, 1):
        lift = r.uniform(-.010, .012)
        for i in range(n):
            u = r.beta(1.15, 1.35); cx = .125 + .40 * u; cy = 7.462 + lift + .060 * np.sin(np.pi * min(1, u * 1.15) ** 1.15) - .070 * max(0, u - .62) / .38; hw = wide * (1 - .75 * u ** 2.2) * (.75 + .25 * min(1, u * 5)); p = np.array([cx, cy + r.uniform(-1, 1) * hw]); a = np.radians(r.normal(74 - 78 * min(1, u * 1.6) ** .8, 13)); L = r.uniform(.045, .085) * (1.15 if who == 'sim' else 1); c = r.normal(0, .3)
            q = np.array([p, p + L * .5 * np.array([np.cos(a), np.sin(a)]), p + L * np.array([np.cos(a - .28 + c), np.sin(a - .28 + c)])]); q[:, 0] *= s; S.line(spline(q, 8), r.uniform(2, 4), r.uniform(.35, .9) * dark, (.05, .75))
            if i % 2 == 0: under.line(spline(q, 4), 30, .20 * dark, (.3, .3))
    if who in ('rajan', 'sim'):
        for i in range(int((5200 if who == 'rajan' else 2400) * variants.get('stubble', 1))):
            t = r.uniform(-.95, .95); y = r.uniform(6.05, 6.98); jaw = 6.17 + .42 * abs(t) ** 1.5; top = 6.60 + .55 * max(0, abs(t) - .22) - .10 * bump(abs(t) - .30, .06); inside = smooth01((y - jaw + .10) / .12) * smooth01((top - y) / .10); mo = bump(t, .20) * bump(y - 6.76, .045); lips = bump(t, .20) * bump(y - 6.62, .060); d = max(inside, mo) * (1 - lips)
            if r.random() > d: continue
            a = -np.pi / 2 + .5 * np.sign(t) * abs(t) + r.normal(0, .35); L = r.uniform(.008, .020); S.line([(t, y), (t + L * np.cos(a), y + L * np.sin(a))], 3, r.uniform(.35, .8) * (.75 if who == 'rajan' else .55), (.01, .6))
    a = blur(np.asarray(S.im), .9); return a, blur(np.asarray(under.im), 14)
SKIN = dict(goh=dict(base=rgb(196, 180, 162), warm=rgb(178, 136, 120), cold=rgb(122, 118, 122), deep=rgb(98, 68, 58), lip=rgb(150, 104, 98), white=rgb(208, 192, 172)),
            rajan=dict(base=rgb(134, 107, 90), warm=rgb(120, 80, 68), cold=rgb(74, 66, 70), deep=rgb(48, 30, 26), lip=rgb(98, 66, 62), white=rgb(150, 118, 96)),
            sim=dict(base=rgb(186, 158, 136), warm=rgb(164, 116, 98), cold=rgb(110, 100, 102), deep=rgb(84, 56, 46), lip=rgb(140, 100, 90), white=rgb(200, 172, 146)),
            nurul=dict(base=rgb(192, 167, 148), warm=rgb(172, 124, 112), cold=rgb(112, 104, 114), deep=rgb(86, 56, 50), lip=rgb(146, 92, 90), white=rgb(200, 172, 150)))
variants.patch(SKIN, 'skin')
def relief(who): f, deep, mid, lipg = folds(who); ink, under = hairs(who); h = f + pores(who); h += ink * .00012; return dict(h=h, deep=deep, mid=mid, lip=lipg, ink=ink, under=under, vein=veins(who))
def colour(who, C, th, y, P, ao, cav, under_chin, lipmask, liddist, earmask):
    """albedo, roughness and the mask that greys a face when it stops pretending"""
    S = SKIN[who]; A = AGE[who]; t = np.abs(th); on = 1 - under_chin; g = lambda k: sample(C[k], th, y) * on; n = len(th); c = np.tile(S['base'], (n, 1)); big = fbm(P, 24, 3); mott = fbm(P + 2, 90, 3); fine = noise(P, 420)
    c = mix(c, S['white'], .5 * bump(np.hypot(th * .8, y - 7.70), .30)); c = mix(c, S['warm'], np.clip(.42 * bump(np.hypot((t - .36) / 1.2, y - 6.96), .15) + .55 * bump(np.hypot(th, (y - 6.90) * .9), .13) + .34 * bump(np.hypot(th, y - 6.32), .14) + .55 * earmask + .20 * big, 0, .75)); c = mix(c, S['cold'], np.clip(.16 + .34 * bump(np.hypot((t - .30) / 1.35, y - 7.21), .095) + .30 * bump(np.hypot((t - .18), y - 7.30), .055) + .22 * smooth01((t - .45) / .4) + .18 * smooth01((6.62 - y) / .3) + .12 * mott, 0, .60))
    c = mix(c, S['cold'] * [.72, .86, .96], np.clip(g('vein') * .42, 0, .45)); c = mix(c, S['warm'] * [.98, .80, .76], np.clip(.30 * smooth01(1 - liddist / .035) * (1 - .4 * (who == 'rajan')), 0, .6))                                        # raw rims
    c *= (1 - .30 * bump(np.hypot((t - .315) / 1.25, y - 7.185), .080) - .22 * bump(np.hypot((t - .185) / .8, y - 7.325), .055) - .12 * bump(np.hypot((t - .30) / 1.5, y - 7.37), .045))[:, None] * np.array([1.0, 1.0, 1.0])          # nobody here has slept
    c *= (1 + .045 * mott + .035 * fine + .05 * big)[:, None]
    if A['spots'] > .1:
        Q = P @ np.array([[.70, .53, -.48], [-.62, .79, -.03], [.36, .31, .88]]); sp = smooth01((noise(Q + 3, 118) + .35 * noise(Q + 5, 330) - .60) / .22) * smooth01(.25 + 1.4 * noise(Q + 1, 21)); sm = smooth01((noise(Q + 6, 290) + .2 * noise(Q, 700) - .62) / .14) * smooth01(.2 + noise(Q + 4, 30)); c = mix(c, S['deep'] * 1.18, np.clip(.24 * A['spots'] * sp + .30 * A['spots'] * sm, 0, .6))
    c = mix(c, S['deep'], np.clip(g('deep') * .20 + g('mid') * .26, 0, .5)); l = lipmask * on; c = mix(c, S['lip'], .80 * l); c = mix(c, S['white'] * .95, .40 * l * smooth01((noise(P + 8, 330) - .15) / .4)); c = mix(c, S['deep'] * .75, np.clip(l * -g('lip') / .00030 * .34, 0, .7)); seam = bump(y - 6.614, .0075) * smooth01((.245 - t) / .02) * on; c = mix(c, rgb(26, 14, 14), .92 * seam)
    ink = np.clip(g('ink'), 0, 1); c = mix(c, BROW[who][2] * .8 + S['deep'] * .2, np.clip(g('under'), 0, .55)); c = mix(c, BROW[who][2], np.clip(ink * 1.25, 0, .93)); nos = bump(np.hypot((t - .070) / 1.1, y - 6.865), .030) * smooth01((.75 - ao) / .3)
    c = mix(c, rgb(24, 12, 10), .8 * nos); a = np.clip(ao, 0, 1) ** .9; c = c * (.34 + .66 * a)[:, None] * (1 + (1 - a)[:, None] * np.array([-.10, -.02, .06])); c *= np.clip(1 + cav, .55, 1.16)[:, None]
    r = .54 + .08 * mott - .16 * bump(t, .13) * smooth01((y - 6.82) / .1) - .10 * bump(np.hypot(th * .7, y - 7.72), .3) + .10 * l - .10 * smooth01(1 - liddist / .022) + .12 * ink; grey = np.clip(g('vein') * .9 + g('deep') * .8 + g('mid') * .7 + .8 * smooth01(1 - liddist / .09), 0, 1); return np.clip(c, 0, 1), np.clip(r, .18, .95), grey
