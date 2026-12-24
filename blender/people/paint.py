"""Colour, painted in texture space from what the bake knows: where every texel sits, its occlusion and its creases."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from cloth import smooth01
def rgb(*c): return np.array(c, float) / 255
_r = np.random.default_rng(3); _T = _r.random((64, 64, 64))
def noise(P, f):
    q = P * f; i = np.floor(q).astype(int); u = q - i; u = u * u * (3 - 2 * u); o = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1): o = o + _T[(i[..., 0] + dx) % 64, (i[..., 1] + dy) % 64, (i[..., 2] + dz) % 64] * np.abs(1 - dx - u[..., 0]) * np.abs(1 - dy - u[..., 1]) * np.abs(1 - dz - u[..., 2])
    return o * 2 - 1
def fbm(P, f, n=3): return sum(noise(P + 7.3 * k, f * 2 ** k) / 2 ** k for k in range(n)) / 1.6
def mix(a, b, t): t = np.asarray(t)[..., None]; return a * (1 - t) + b * t
def bump(x, w): return np.exp(-(x / w) ** 2)
class Canvas:
    """front view of the face, 0.125 mm a pixel, strokes in three layers"""
    S = 8000
    def __init__(s, h): s.o = h.eye + [-.10, .09, 0]; s.im = Image.new('L', (1600, 1600), 0); s.d = ImageDraw.Draw(s.im)
    def xy(s, x, y): return ((x - s.o[0]) * s.S, (s.o[1] - y) * s.S)
    def stroke(s, p, w, v): s.d.line([s.xy(*q) for q in p], fill=int(v * 255), width=max(1, int(w * s.S)))
    def poly(s, p, v): s.d.polygon([s.xy(*q) for q in p], fill=int(v * 255))
    def at(s, P, blur=2):
        a = np.asarray(s.im.filter(ImageFilter.GaussianBlur(blur)), float) / 255; x = np.clip((P[..., 0] - s.o[0]) * s.S, 0, 1599).astype(int); y = np.clip((s.o[1] - P[..., 1]) * s.S, 0, 1599).astype(int); return a[y, x]
SKIN = dict(goh=dict(base=rgb(196, 180, 162), red=rgb(182, 140, 124), dark=rgb(150, 106, 82), lip=rgb(168, 98, 88), brow=rgb(66, 54, 48), bw=.80, lash=.7, spots=.5),
            rajan=dict(base=rgb(134, 107, 90), red=rgb(122, 82, 70), dark=rgb(78, 48, 34), lip=rgb(112, 68, 58), brow=rgb(20, 16, 14), bw=1.0, lash=.8, spots=.0),
            sim=dict(base=rgb(186, 158, 136), red=rgb(166, 116, 98), dark=rgb(148, 104, 80), lip=rgb(152, 98, 84), brow=rgb(140, 132, 122), bw=.75, lash=.45, spots=.9),
            nurul=dict(base=rgb(192, 167, 148), red=rgb(174, 126, 114), dark=rgb(140, 94, 70), lip=rgb(172, 90, 86), brow=rgb(30, 22, 20), bw=1.15, lash=1.0, spots=.0))
def skin(who, h, H, m, r=np.random.default_rng(8)):
    S = SKIN[who]; P, N, ao, cav = H['pos'][m], H['nrm'][m], H['ao'][m], H['cav'][m]; e, k = h.eye, h.k; x, y, z = P[:, 0], P[:, 1] - e[1], P[:, 2] - e[2]; ax = np.abs(x); c = np.tile(S['base'], (len(P), 1)); face = (P[:, 1] > h.mouth[1] - .06) * smooth01((N[:, 2] + .1) / .4); my = h.mouth[1] - e[1]
    c = mix(c, S['red'], face * np.clip(.55 * bump(np.hypot((ax - .038 * k) / 1.15, y + .034 * k), .020) + .45 * bump(np.hypot(x, y + .040 * k), .013) + .20 * bump(np.hypot(ax - .02, y - .055), .03), 0, .7)); ears = smooth01((ax - .068 * k) / .008) * (y > -.06) * (y < .03) * (P[:, 1] > h.mouth[1] - .02); c = mix(c, S['red'], .4 * ears)
    ix = h.b.Jb['eyeL'][1][0]; c = mix(c, S['dark'], face * .24 * bump(np.hypot((ax - ix) / 1.5, y - .002), .0125)); c = mix(c, S['dark'], face * .12 * bump(np.hypot((ax - ix) / 1.3, y + .017), .007))
    hands = P[:, 1] < h.neck[1] - .15; c = mix(c, S['red'], .22 * hands * smooth01(.5 + noise(P, 60))); vn_ = np.abs(noise(P * [1, .45, 1], 95) + .3 * noise(P, 210)); c = mix(c, S['dark'] * [.72, .82, .95], hands * .15 * smooth01((.07 - vn_) / .07)); c = mix(c, S['dark'], hands * .12 * smooth01((noise(P + 9, 420) - .35) / .3))
    c *= (1 + .05 * fbm(P, 38) + .035 * noise(P, 260))[:, None]
    if S['spots']: s = smooth01((noise(P + 3, 95) - .62) / .15) * smooth01(.5 + 1.5 * noise(P, 22)); c = mix(c, S['dark'], .35 * S['spots'] * s)
    if who in ('rajan', 'sim'):
        beard = face * smooth01((-.030 * k - y) / .016) * smooth01((ax * .30 - y - .036 * k) / .02) * (P[:, 1] > h.neck[1] + .04); beard = np.clip(beard + face * bump(np.hypot(x / 2.2, y - my - .014), .008), 0, 1) * (1 - .8 * bump(np.hypot(x / 2.0, y - my), .007)); c = mix(c, S['dark'] * (.62 if who == 'rajan' else .95), (.42 if who == 'rajan' else .20) * beard * (.8 + .4 * noise(P, 700)))
    C = Canvas(h); up = dict(goh=.0225, rajan=.0205, sim=.0225, nurul=.0225)[who] * k        # brows, hair by hair
    for s in (-1, 1):
        for i in range(int(150 * S['bw'])):
            u = r.random(); bx = ix - .019 * k + u * .044 * k; by = e[1] + up + (.0050 * np.sin(np.pi * min(1, u * 1.25) ** 1.2) - .0045 * max(0, u - .6) / .4) * k; th = (.0040 if who in ('rajan', 'sim') else .0026) * (1 - u ** 2.5 * .8) * k; q0 = np.array([s * bx, by + r.uniform(-1, 1) * th]); L = r.uniform(.004, .0075); a = np.radians(r.normal(62 - 75 * u ** .7, 9)); C.stroke([q0, q0 + L * np.array([s * np.cos(a), np.sin(a) * .8])], {'nurul': .0006, 'rajan': .0006}.get(who, .0005), r.uniform(.55, .95))
    b = C.at(P, 4) * face; c = mix(c, S['brow'], np.clip(b * 1.35, 0, .90))
    for s in (-1, 1):                                                                              # lash line hugs the eyeball
        d = np.linalg.norm(P - h.b.Jb['eyeL' if s > 0 else 'eyeR'][1], axis=1) - h.er; up_ = smooth01((y + .001) / .004); c = mix(c, rgb(30, 22, 20), S['lash'] * np.clip(bump(d, .0019) * (.35 + .65 * up_) , 0, 1) * (N[:, 2] > -.6) * (y > -.02) * (y < .02))
    w = .0245 * k; q = x / w; line = my + .0002 - .0012 * np.abs(q) ** 2; lipm = (np.abs(q) < 1) * np.where(y > line, smooth01((line + .0072 * k * np.maximum(0, 1 - q * q) ** .7 * (1 - .22 * bump(q, .16)) - y) / .0016), smooth01((y - (line - .0088 * k * np.maximum(0, 1 - q * q) ** .6)) / .0022)) * (z > -.02); c = mix(c, S['lip'], .66 * lipm * face); c = mix(c, S['lip'] * .42, .85 * bump(y - line, .0011) * (np.abs(q) < 1.02) * face)
    if who in ('goh', 'sim'):                                                                      # a life of faces: soft creases, nothing cruel
        nl = (1 if who == 'goh' else .8) * bump(ax - (.018 + .012 * smooth01((-.036 * k - y) / .03)) * k, .0016) * smooth01((-.034 * k - y) / .006) * smooth01((y - my + .004) / .008); fr = sum(bump(y - a * k - .003 * np.cos(x * 40), .0009) for a in (.040, .048, .056)) * smooth01((.034 - ax) / .012); cr = sum(bump((y + .002) - t * (ax - ix - .016 * k), .0010) for t in (-.55, 0, .5)) * smooth01((ax - ix - .017 * k) / .003) * smooth01((ix + .032 * k - ax) / .006); c = mix(c, S['dark'], face * np.clip(.20 * nl + (.12 if who == 'goh' else .22) * fr + .20 * cr, 0, .5))
    ao = np.where(hands, .45 + .55 * ao, ao); nose = bump(np.hypot(x, y + .046 * k), .012); ao = np.clip(ao, 0, 1) ** (.8 - .25 * face); c *= (ao * .58 + .42)[:, None]; c *= np.clip(1 - cav * .045, .90, 1.08)[:, None]; return c, np.full(len(c), .72) - .10 * face * bump(np.hypot(x / 1.2, y + .02), .05)
def eyes(who, pu, H, m):
    """iris, soft white in the shade of the lid, one small light"""
    U = H['aux'][m][:, :2]; r = np.hypot(U[:, 0], U[:, 1]); a = np.arctan2(U[:, 1], U[:, 0]); w = rgb(206, 194, 182) if who != 'rajan' else rgb(196, 180, 164); w = w if who not in ('goh', 'sim') else rgb(196, 184, 170); c = np.tile(w, (len(U), 1)); c = mix(c, rgb(176, 128, 112), .45 * smooth01((np.abs(U[:, 0]) - .55) / .5)); R = .43
    iris = rgb(62, 40, 28) if who != 'sim' else rgb(74, 54, 42); ic = np.tile(iris, (len(U), 1)) * (1 + .22 * np.sin(a * 17 + 3 * np.sin(a * 5)) * smooth01((r - .15) / .2))[:, None]; ic = mix(ic, iris * .35, smooth01((r - .33) / .09)); ic = mix(ic, rgb(10, 8, 8), smooth01((.185 - r) / .04)); c = mix(c, ic, smooth01((R - r) / .05)); c *= (1 - .55 * smooth01((U[:, 1] - .05) / .40))[:, None]; g = bump(np.hypot(U[:, 0] + .13, U[:, 1] - .15), .085); c = mix(c, rgb(236, 238, 236), .85 * g); return c, np.full(len(c), .35)
def cloth(H, m, base, hi=None, weave=.03, fold=1.0, seed=0):
    P, ao, cav = H['pos'][m], H['ao'][m], H['cav'][m]; c = np.tile(base, (len(P), 1)) * (1 + .045 * fbm(P + seed, 14) + weave * noise(P + seed, 420))[:, None]; shade(c, ao, cav, fold); return c
def shade(c, ao, cav, fold=1.0): c *= (np.clip(ao, 0, 1) ** 1.05 * .74 + .26)[:, None]; c *= np.clip(1 - fold * np.clip(cav, -12, 12) * .020, .74, 1.18)[:, None]; return c
import variants
if variants.V: _s = variants.V['skin']; _w = variants.V['of']; SKIN[_w] = {**SKIN[_w], 'base': _s['base'], 'red': _s['warm'], 'dark': _s['deep'], 'lip': _s['lip'], 'brow': variants.V['brow']['col'], 'spots': variants.V['age']['spots']}
