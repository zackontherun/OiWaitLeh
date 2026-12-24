"""The woman in white, whole: posed, dressed, haired. figure(pose name) builds her at the origin, feet at y = 0, facing +z."""
from lib import *
SPEC = dict(height=1.70, macro=dict(male=0.0, age=31, race=dict(asian=1.0), muscle=.40, weight=.10, height=.6, prop=.7, cup=.35, firm=.6), detail={'head/head-scale-vert': .25, 'cheek/~cheek-volume': -.6, 'neck/neck-scale-vert': .8, 'measure/measure-shoulder-dist': -.4, 'eyes/~eye-scale': .5})
def nails(v, P, Rw, S, side, L=.034, w=.0042):
    V, F = [], []
    for k in range(1, 6):
        b = f'finger{k}-3.{side}'; h, t = mh.joint(v, b), mh.joint(v, b, 'tail'); d = nrmz(t - h) @ Rw[b].T; a = P[b] + (t - h) @ (Rw[b]).T * S.get(b, 1) * .86; up = nrmz(np.cross(d, [0, 0, 1.]) + 1e-6); n = np.cross(d, up); o = len(V)
        for j in range(6):
            u = j / 5; ww = w * (1 - u ** 2.2 * .92); c = a + d * L * u + n * (.004 * u * u)
            for q in (-1, 0, 1): V.append(c + up * ww * q + n * (.0016 if q == 0 else 0))
        for j in range(5): F += [[o + j * 3, o + j * 3 + 1, o + j * 3 + 4, o + j * 3 + 3], [o + j * 3 + 1, o + j * 3 + 2, o + j * 3 + 5, o + j * 3 + 4]]
    return np.array(V), np.array(F)
def dress(v, W, seed=5, hem=.07, top=None):
    arm = np.zeros(len(v))
    for n, w in W.items():
        if any(k in n for k in ('arm', 'wrist', 'finger', 'metac', 'head', 'jaw', 'eye', 'tongue', 'oris', 'neck', 'shoulder', 'levator', 'temporal', 'risorius', 'oculi', 'special')): arm[[i for i, _ in w]] += [x for _, x in w]
    ids = np.unique(mh.base()['f'][mh.group('body')]); ids = ids[arm[ids] < .45]; q = v[ids]; TH = np.linspace(0, 2 * np.pi, 160, endpoint=False); U = np.stack([np.sin(TH), np.cos(TH)], 1); top = min(top or 9, q[:, 1].max() - .045); q = q[q[:, 1] < top + .03]; Y = np.concatenate([np.linspace(top, top - .10, 9), np.linspace(top - .12, hem, 60)]); R, C = [], []
    prev = None
    for i, y in enumerate(Y):
        s = q[np.argsort(np.abs(q[:, 1] - max(y, .74)))[:max(60, int((np.abs(q[:, 1] - max(y, .74)) < .022).sum()))]][:, [0, 2]]; c = np.array([s[:, 0].min() + s[:, 0].max(), s[:, 1].min() + s[:, 1].max()]) / 2; h = ((s - c) @ U.T).max(0) + .008
        ker = np.hanning(33); ker /= ker.sum(); hs = np.convolve(np.concatenate([h[-16:], h, h[:16]]), ker, 'valid'); w_ = smooth(top - .06 - y, 0, .08); h = np.maximum(h * (1 - w_) + (hs + .004) * w_, 0)          # cotton hangs across hollows
        if prev is not None and y < top - .10: h = np.maximum(h, prev * 1.0); c = c * .15 + C[-1] * .85
        prev = h; R.append(h); C.append(c)
    R, C = np.array(R), np.array(C); PH = np.random.default_rng(seed).uniform(0, 6.28, 4); V = []
    for i, y in enumerate(Y):
        dn = smooth(top - .30 - y, 0, 1.1); fold = sum(a * np.sin(TH * k + ph + 1.1 * np.sin(y * f + ph * 2)) for a, k, ph, f in zip((.5, .62, .42, .25), (5, 9, 14, 23), PH, (1.1, 1.6, 2.3, 3.1)))
        rr = R[i] * (1 - .04 * dn) + dn * (.026 * fold + .004) + .0035 * fold * (1 - dn); V.append(np.stack([C[i][0] + U[:, 0] * rr, np.full(160, y) + (.018 * dn * np.sin(TH * 7 + 2) + .01 * np.sin(TH * 17)) * (y < hem + .3) * smooth(hem + .3 - y, 0, .3), C[i][1] + U[:, 1] * rr], 1))
    V = np.concatenate(V); i = np.arange(len(V)).reshape(-1, 160); F = np.stack([i[:-1], np.roll(i, -1, 1)[:-1], np.roll(i, -1, 1)[1:], i[1:]], -1).reshape(-1, 4); return V, F
def sleeve(P, s, seed=2):
    A, E, H = P[f'upperarm01.{s}'], P[f'lowerarm01.{s}'], P[f'wrist.{s}']; t = np.linspace(0, 1, 30); TH = np.linspace(0, 2 * np.pi, 48, endpoint=False); r = np.random.default_rng(seed); V = []
    path = lambda u: np.where(u < .5, 1, 0)[..., None] * (A + (E - A) * (u / .5)[..., None]) + np.where(u >= .5, 1, 0)[..., None] * (E + (H - E) * .72 * ((u - .5) / .5)[..., None]); c = path(t); c = np.array([c[max(0, i - 2):i + 3].mean(0) for i in range(30)]); d = nrmz(np.gradient(c, axis=0)); ph = r.uniform(0, 6.28, 3)
    for i in range(30):
        x = nrmz(np.cross(d[i], [0, 0, 1.])); y = np.cross(x, d[i]); rr = .050 + .030 * t[i] ** 1.4 + .007 * t[i] * np.sin(TH * 5 + ph[0] + 2 * t[i]) + .005 * np.sin(TH * 9 + ph[1]) * t[i] + .004 * np.sin(t[i] * 26 + TH * 2 + ph[2]); p = c[i] + (np.cos(TH) * rr)[:, None] * x + (np.sin(TH) * rr)[:, None] * y; p[:, 1] -= .035 * t[i] ** 2 * (1 - d[i][1] ** 2); V.append(p)
    V = np.concatenate(V); i = np.arange(len(V)).reshape(-1, 48); return V, np.stack([i[:-1], i[1:], np.roll(i, -1, 1)[1:], np.roll(i, -1, 1)[:-1]], -1).reshape(-1, 4)
# head pitch, yaw, tilt; arm swing out, forward; elbow; finger spread; where the hair goes
POSES = {
 'back':  dict(face=180, head=(24, 0, 0), arm=(-41, 0), elbow=4, hair='down'),
 'backturn': dict(face=196, head=(12, 34, 6), arm=(-42, 4), elbow=8, hair='down'),
 'side':  dict(face=98, head=(26, 0, -4), arm=(-42, -14), elbow=-8, hair='front'),
 'front': dict(face=0, head=(30, 0, 0), arm=(-41, 0), elbow=6, hair='front'),
 'one':   dict(face=0, head=(16, 5, 7), arm=(-40, 6), elbow=14, hair='one'),
 'reach': dict(face=6, head=(20, -4, -12), arm=(-40, 4), elbow=10, hair='one', reachR=1),
 'sill':  dict(face=0, head=(6, 2, 24), arm=(-38, 8), elbow=18, hair='open'),
}
def figure(name, hairs=9000, hem=.09):
    q = POSES[name]; v0, sc = mh.build(SPEC); ex = lambda k, w: mh.expr('expression/units/asian/' + k, w, sc); v0 = v0 + ex('eye-left-opened-up', .8) + ex('eye-right-opened-up', .8)
    if q['hair'] == 'open': v0 = v0 + ex('mouth-corner-puller', 1.7) + ex('mouth-part-later', 1.) + ex('mouth-open', .45)
    rots, st = {}, {}; p, y, z = q['head']; rots['neck01'] = eul(p * .45, y * .3, z * .3); rots['head'] = eul(p * .55, y * .7, z * .7)
    for s, k in (('L', 1), ('R', -1)):
        a, fw = q['arm']; rots[f'upperarm01.{s}'] = eul(-fw, 0, a * k); rots[f'lowerarm01.{s}'] = eul(-q['elbow'], 0, -6 * k); st[f'upperarm01.{s}'] = 1.10; st[f'lowerarm01.{s}'] = 1.22; st[f'lowerarm02.{s}'] = 1.22
        for f in range(1, 6):
            for j in (1, 2, 3): st[f'finger{f}-{j}.{s}'] = 1.9 if f > 1 else 1.5; rots[f'finger{f}-{j}.{s}'] = eul(0, 0, 0) @ rot((0, 0, 1), (5 if j > 1 else (f - 3) * 3) * k * -1)
        rots[f'upperleg01.{s}'] = eul(0, 0, -2.5 * k); rots[f'foot.{s}'] = eul(28, 0, 0)
    if q.get('reachR'): rots['upperarm01.R'] = eul(-62, 0, 30); rots['lowerarm01.R'] = eul(-22, 0, 4); rots['wrist.R'] = eul(10, 0, 0)
    v, P, Rw = pose(v0, rots, st); b = mh.base(); f = b['f'][mh.group('body')]; rest = v0.copy(); eyes = {s: P['eye.' + s] for s in 'LR'}; mid = (P['eye.L'] + P['eye.R']) / 2; one_ = np.zeros(len(v)); dk = one_.copy()
    for s in 'LR': d = np.linalg.norm((v0 - mh.joint(v0, 'eye.' + s)) * [.8, 1, .6], axis=1); dk = np.maximum(dk, (.97 if q['hair'] == 'open' else .85) * bump(d, .030 if q['hair'] == 'open' else .024))
    fing = np.zeros(len(v)); [fing.__setitem__([i for i, _ in _W2[n]], 1) for n in _W2 if 'finger' in n]; dk = np.maximum(dk, .35 * fing)
    sk = skin('pskin', (.62, .60, .56), (.20, .19, .20), (.42, .26, .24), (.30, .36, .42), wet=.35); mo = v0[[491, 5342]].mean(0); lp = bump(v0[:, 1] - mo[1], .010) * smooth(1 - np.abs(v0[:, 0]) / .032, 0, .4) * (v0[:, 2] > mo[2] - .03); ob = [mesh('body', v, f, sk, 1, dict(rest=rest, m_red=one_, m_dark=np.maximum(dk, .9 * lp if q['hair'] == 'open' else 0), m_lip=one_, m_vein=one_ + .7))]
    em = eye('peye', iris=(.05, .045, .04), white=(.66, .64, .60), pupil=.16, bloody=.4); er = .0118 * 1.0
    g = np.unique(b['f'][mh.group('helper-l-eye')]); er = np.linalg.norm(v0[g] - mh.joint(v0, 'eye.L'), axis=1).max(); hd = Rw['head']
    for s in 'LR': ob.append(ball(P['eye.' + s], er * .985, (0, 0, 1), name='eye' + s, mat=em))
    dm = cloth('dress', (.78, .77, .72), wet_y=.62); V, F = dress(v, _W2, top=P['neck01'][1] + .012); lift = 0; ob.append(mesh('dress', V, F, dm, 1, dict(rest=V)))
    for s in 'LR': V, F = sleeve(P, s, 3 if s == 'L' else 4); ob.append(mesh('sleeve' + s, V, F, dm, 1, dict(rest=V)))
    nm = flat('nail', (.34, .30, .24), .35)
    for s in 'LR': V, F = nails(v0, P, Rw, st, s); ob.append(mesh('nails' + s, V, F, nm, 1))
    # hair
    hv = v; top = P['head']; c = mid + hd @ np.array([0, .028, -.088]); inv = hd.T; loc = lambda x: (x - c) @ hd
    ell = [(c, np.array([.083, .108, .100])), (P['neck01'] + [0, -.075, -.012], np.array([.185, .100, .085])), (P['neck01'] + [0, -.015, -.03], np.array([.10, .10, .078])), (P['spine02'] + [0, .02, .0], np.array([.165, .24, .140])), (P['root'] + [0, .05, 0], np.array([.18, .30, .135])), (P['root'] + [0, -.45, 0], np.array([.20, .55, .16]))]
    face_ = loc(mid)
    def test(cn, no): l = loc(cn); return (l[:, 1] > np.interp(l[:, 2], [-.10, -.03, .02, .05, .075, .10], [-.075, -.045, -.01, .035, .062, .075])) & (np.abs(l[:, 0]) < .1) & (np.linalg.norm(cn - c, axis=1) < .16)
    ff = f[(v[f].mean(1)[:, 1] > P['neck01'][1])]; ro, no = scalp(v, ff, hairs, test); l = loc(ro); az = np.arctan2(l[:, 0], l[:, 2]); part = np.where(l[:, 0] > (.012 if q['hair'] == 'one' else 0), 1, -1.)
    back_ = smooth(-l[:, 2], -.01, .05); d = np.stack([part * .75 * (1 - back_) + l[:, 0] * 7 * back_, np.full(len(l), .18), np.where(l[:, 2] > 0, .30, -.2) - .7 * back_], 1); mode = q['hair']; frontal = l[:, 2] > .005; r = np.random.default_rng(9)
    if mode == 'front': k = frontal; d[k] = np.stack([l[k, 0] * 5 + r.normal(0, .12, k.sum()), np.full(k.sum(), .15), np.full(k.sum(), 1.)], 1)
    if mode == 'one': k = frontal & ((l[:, 0] < .02) | (r.random(len(l)) < .18)); d[k] = np.stack([l[k, 0] * 6 - .05 + r.normal(0, .12, k.sum()), np.full(k.sum(), .15), np.full(k.sum(), 1.)], 1)
    if mode == 'open': d[frontal, 0] = part[frontal] * 1.5; d[frontal, 2] = .12; k = frontal & (r.random(len(l)) < .022); d[k] = np.stack([l[k, 0] * 9 + r.normal(0, .15, k.sum()), np.full(k.sum(), .12), np.full(k.sum(), 1.)], 1)
    d = nrmz(d) @ hd.T; faceE = [(mid + hd @ np.array([0, -.035, -.03]), np.array([.066, .095, .075]))] ; ln = np.where(frontal & (np.abs(d[:, 2]) > np.abs(d[:, 0])), 1.02 if mode != 'front' else 1.12, 1.70); H = strands(ro, d, ln, ell + faceE, steps=90, stiff=.80, clumps=240, clump=.80, frizz=.004, floor=.0)
    xc = c[0]; sq = smooth(np.linspace(0, 1, 90), .10, .45)[None, :] * (.42 if mode in ('down',) or q['face'] > 90 else .16); H[..., 0] = xc + (H[..., 0] - xc) * (1 - sq)
    ob.append(curves('hair', H, .00034, hairmat())); return dict(P=P, mid=mid, objs=ob, face=q['face'])
_W2 = mh.rig()[1]
if __name__ == '__main__':
    from PIL import Image
    ims = []
    for n in [x for x in sys.argv[1:] if x[0] != '-']:
        reset((300, 640), 24); d = figure(n, 5000)
        if '-z' in sys.argv: light('POINT', (.1, 2.5, 1.6), (0, 0, 0), 60, .15); light('POINT', (-.5, 2.0, 1.8), (0, 0, 0), 10, .15); camera(d['mid'] + [0, 0, 3], d['mid'] + [0, -.05, 0], 9.); im = shoot(WORK + '/z_' + n); p = f'{WORK}/z_{n}.png'; png(im * 1.5, p); ims.append(Image.open(p).convert('RGB')); continue
        a = math.radians(d['face']); cam = np.array([math.sin(-a) * 6.5, 1.42, math.cos(-a) * 6.5]); q = lambda x, z: (math.cos(a) * x - math.sin(a) * z, math.sin(a) * x * 1 + math.cos(a) * z)
        X = lambda x, y, z: np.array([math.cos(a) * x + math.sin(-a) * z, y, math.sin(a) * x + math.cos(a) * z]); light('POINT', X(.1, 2.5, 1.6), (0, 0, 0), 60, .15); light('POINT', X(.4, 2.4, -2.), (0, 0, 0), 50, .15); camera(X(0, 1.1, 6.5), (0, .92, 0), 17.); im = shoot(WORK + '/fig_' + n); p = f'{WORK}/fig_{n}.png'; png(im * 1.0, p); ims.append(Image.open(p).convert('RGB'))
    W = Image.new('RGB', (300 * len(ims), 640)); [W.paste(i, (300 * k, 0)) for k, i in enumerate(ims)]; W.save(WORK + '/fig.png')
