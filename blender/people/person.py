"""person.py who [res] : parts -> low mesh -> atlas -> assets/people_<who>.{bin,webp,_n.webp,_r.webp}"""
from assemble import *
import paint; from paint import rgb, mix, fbm, noise, bump
from PIL import Image
who = sys.argv[1]; RES = int(sys.argv[2]) if len(sys.argv) > 2 else 1024; OUT = os.environ.get('PEOPLE_OUT', os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets')); t0 = time.time()
def log(*a): print(f'[{who} {time.time() - t0:5.1f}]', *a, flush=True)
view.reset(); import heads; b = heads.Body2(who); b.nb = vnorm(b.vb, B['f'][mh.group('body')]); h = parts.Head(b); J = b.Jb
src = f'{mh.WORK}/{who}_cloth2.pkl'; src = src if os.path.exists(src) else f'{mh.WORK}/{who}_cloth.pkl'; G = pickle.load(open(src, 'rb')); log('cloth from', src)
P = []
def add(kind, lo, hi, imp=1.0, **k): lo.update(kind=kind, imp=imp, **k); lo['hi'] = hi; P.append(lo)
def subdiv(v, f, n=1, crease=False): return dict(zip(('v', 'f'), parts.mods(v, f, ('SUBSURF', dict(levels=n)))))
def drop_uv(p): p.pop('uv', None); return p
by_near = heads.by_near
T = {'goh': dict(top='blouse', bot='trousers', sleeve=.215, tt=2700, bt=1300), 'rajan': dict(top='shirt', bot='trousers', sleeve=.245, tt=2700, bt=1400), 'sim': dict(top='polo', bot='bermudas', sleeve=.19, tt=2600, bt=900), 'nurul': dict(top='jacket', bot='pants', sleeve=.475, tt=3000, bt=1300)}[who]

def fit_neck(g, room=.011):
    """bring a neckline in to the neck it belongs to"""
    A, L, c = parts.neck_loop(g, b, 72); ring = h.v[np.unique(h.f)]; ring = ring[np.abs(ring[:, 1] - nk_[1] - .050) < .022]; ra, rr = np.arctan2(ring[:, 0], ring[:, 2] - c[1]), np.hypot(ring[:, 0], ring[:, 2] - c[1]); R = np.array([rr[np.abs((ra - a + np.pi) % (2 * np.pi) - np.pi) < .35].max(initial=.045) for a in A]) + room; R = np.minimum(R, np.hypot(L[:, 0], L[:, 2] - c[1])); T = np.stack([np.sin(A) * R, L[:, 1] + .012 * (1 - .8 * np.cos(A).clip(0)), c[1] + np.cos(A) * R], 1); f = np.minimum(1, np.exp(-np.maximum(0, np.abs(A) - 9))); D = (T - L); D[:, [0, 2]] *= .85
    v = g['v']; a = np.arctan2(v[:, 0], v[:, 2] - c[1]); pk = lambda X: np.stack([np.interp(a, np.r_[A, np.pi], np.r_[X[:, k], X[0, k]]) for k in range(3)], 1); d = np.linalg.norm(v - pk(L), axis=1) * (1 + 0 * a); w = np.exp(-(d / .045) ** 2) * (np.linalg.norm(v - nk_, axis=1) < .2); g['v'] = v + pk(D) * w[:, None]
def calm(g, base=2, rough=10):
    """take the solver's jitter out of the cloth and leave the folds"""
    v, f = g['v'], np.array(tri(g['f'])); E = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); n = len(v); cnt = np.zeros(n); np.add.at(cnt, E.ravel(), 1)
    def avg(x): s = np.zeros_like(x); np.add.at(s, E[:, 0], x[E[:, 1]]); np.add.at(s, E[:, 1], x[E[:, 0]]); return np.where(cnt[:, None] > 0, s / np.maximum(cnt, 1)[:, None], x)
    N = vnorm(v, g['f']); r = 1 - np.clip((N * (lambda a: a / (np.linalg.norm(a, axis=1, keepdims=True) + 1e-9))(avg(N))).sum(1), 0, 1); r = np.clip((r - .02) / .10, 0, 1)
    for _ in range(4): r = np.maximum(r * .9, avg(r[:, None])[:, 0])
    ed = np.zeros(n, bool); c = {}
    for q in g['f']:
        for a, b_ in zip(q, q[1:] + q[:1]): e = (min(a, b_), max(a, b_)); c[e] = c.get(e, 0) + 1
    for e, k in c.items():
        if k == 1: ed[list(e)] = True
    for i in range(base + rough): w = np.where(i < base, .5, .5 * r); w = np.where(ed, 0, w); v = v + (avg(v) - v) * w[:, None]
    g['v'] = v
def loops(f):
    c = {}
    for q in f:
        for a, b_ in zip(q, q[1:] + q[:1]): e = (min(a, b_), max(a, b_)); c[e] = c.get(e, 0) + 1
    nb = {}
    for (a, b_), k in c.items():
        if k == 1: nb.setdefault(a, []).append(b_); nb.setdefault(b_, []).append(a)
    seen, out = set(), []
    for s0 in nb:
        if s0 in seen: continue
        L = [s0]; seen.add(s0)
        while True:
            n = [x for x in nb[L[-1]] if x not in seen]
            if not n: break
            L.append(n[0]); seen.add(n[0])
        if len(L) > 8: out.append(L)
    return out
def trim(g, L):
    """shorten a sleeve to L metres from the shoulder"""
    for s in 'LR':
        A, E = b.J['arm' + s][1], b.J['fore' + s][1]; ax = (E - A) / np.linalg.norm(E - A); Ab, Eb = J['arm' + s][1], J['fore' + s][1]; axb = (Eb - Ab) / np.linalg.norm(Eb - Ab); f = np.array(tri(g['f'])); arm_ = g['w'][:, [BI[x + s] for x in ('arm', 'fore', 'twist', 'hand')]].sum(1) > .5; al = np.where(arm_, (g['v0'] - A) @ ax, -1); keep = al[f].min(1) < L; f = f[keep]; over = al > L; mv = np.maximum(0, al - L); g['v'] = g['v'] - mv[:, None] * axb; g['v0'] = g['v0'] - mv[:, None] * ax; i, inv = np.unique(f, return_inverse=True); g['f'] = inv.reshape(-1, 3).tolist()
        for k in ('v', 'v0', 'w'): g[k] = g[k][i]
def clean_hems(g, reach=.05):
    v = g['v']; D = np.zeros_like(v); W_ = np.zeros(len(v))
    for L in loops(g['f']):
        P0 = v[L]; n = len(L)
        if np.linalg.norm(P0[0] - P0[-1]) > .05: continue
        P1 = P0.copy(); 
        for _ in range(int(n * .9)): P1 = (np.roll(P1, 1, 0) + 2 * P1 + np.roll(P1, -1, 0)) / 4
        F_ = np.fft.rfft(P0, axis=0); F_[4:] = 0; P2 = np.fft.irfft(F_, n, axis=0); P1 = .35 * P1 + .65 * P2; d = P1 - P0; dist = np.sqrt(((v[:, None, :] - P0[None, ::max(1, n // 90)]) ** 2).sum(2)); j = dist.argmin(1) * max(1, n // 90); m = np.exp(-(dist.min(1) / (reach * .5)) ** 2); better = m > W_; D[better] = (d[np.minimum(j, n - 1)] * m[:, None])[better]; W_ = np.maximum(W_, m); D[L] = d
    g['v'] = v + D
nk_ = J['neck'][1]; T['sleeve'] < .25 and who == 'rajan' and trim(G['shirt'], T['sleeve']); [calm(g) for g in G.values()]; [clean_hems(g) for g in G.values()]; fit_neck(G[{'goh': 'blouse', 'rajan': 'shirt', 'sim': 'polo', 'nurul': 'jacket'}[who]])
def soften(g, n=14, thigh=1.0):
    """cloth bends in wide curves, not at the joint"""
    f = np.array(tri(g['f'])); E = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); W = g['w'].copy(); c = np.zeros(len(W)); np.add.at(c, E.ravel(), 1)
    if thigh < 1: 
        for s in 'LR': t = W[:, BI['thigh' + s]] * (1 - thigh); W[:, BI['thigh' + s]] -= t; W[:, BI['hips']] += t
    for _ in range(n): S = np.zeros_like(W); np.add.at(S, E[:, 0], W[E[:, 1]]); np.add.at(S, E[:, 1], W[E[:, 0]]); W = np.where(c[:, None] > 0, .4 * W + .6 * S / np.maximum(c, 1)[:, None], W)
    g['w'] = W / W.sum(1, keepdims=True)
# skin
nk = J['neck'][1]; hd = parts.skin_part(b, 'head', nk[1] - .045); hv = b.vb
def face_keep(v): d = np.hypot(v[:, 0] / .05, (v[:, 1] - h.eye[1] + .025) / .062); return 1 - .97 * smooth01((1.25 - d) / .5) * (v[:, 2] > h.eye[2] - .05)
arm = parts.skin_part(b, 'arm', T['sleeve'] - .05); lo = decimate(dict(v=arm['v'], f=arm['f'], w=arm['w'], uv=arm['uv']), 1900); add('skin', lo, subdiv(arm['v'], arm['f'], 1), 1.0)
if who == 'sim': lg = parts.skin_part(b, 'leg', J['shinL'][1][1] + .05); lo = decimate(dict(v=lg['v'], f=lg['f'], w=lg['w'], uv=lg['uv']), 1700); add('skin', lo, subdiv(lg['v'], lg['f'], 1), .8)
log('skin')
if who == 'nurul':
    td_, _ = heads.tudung(b, G['jacket']); tv, tf_ = td_['v'], [list(map(int, q)) for q in td_['f']]
    if tv is not None: g = G['jacket']; q, _, _ = near(bvh(tv, tf_), g['v']); d = np.linalg.norm(q - g['v'], axis=1); low_ = tv[:, 1].min(); jn = vnorm(g['v'], g['f']); m = smooth01((.030 - d) / .012) * smooth01((g['v'][:, 1] - low_ - .035) / .04); ce = {}; [ce.__setitem__((min(a, b_), max(a, b_)), ce.get((min(a, b_), max(a, b_)), 0) + 1) for q_ in tf_ for a, b_ in zip(q_, list(q_[1:]) + [q_[0]])]; hm = tv[sorted({k for e, n_ in ce.items() if n_ == 1 for k in e})]; hm = hm[hm[:, 1] < nk[1] + .02]; dh = np.array([np.sqrt(((hm - x) ** 2).sum(1).min()) for x in g['v']]); m = smooth01((.045 - d) / .015) * smooth01((dh - .010) / .025); m = smooth01((.026 - d) / .016) * smooth01((dh - .004) / .05) * smooth01((g['v'][:, 1] - low_ + .02) / .05); g['v'] = g['v'] - jn * (m * .006)[:, None]
# clothes. The hem of a shirt goes where the trousers under it go, and the trousers stay a little inside
soften(G[T['bot']], 14, 1.0); hem_ = G[T['top']]['v'][:, 1].min(); g = G[T['bot']]; jn = vnorm(g['v'], g['f']); g['v'] = g['v'] - jn * (.013 * smooth01((g['v'][:, 1] - hem_ - .004) / .03))[:, None]
for name, kind, tris in ((T['top'], 'top', T['tt']), (T['bot'], 'bot', T['bt'])):
    g = G[name]; ids = cloth_ids(g, b, kind)
    if T['sleeve'] < .25:
        for s in 'LR': g['w'][:, BI['arm' + s]] += g['w'][:, BI['fore' + s]] + g['w'][:, BI['twist' + s]] + g['w'][:, BI['hand' + s]]; g['w'][:, [BI['fore' + s], BI['twist' + s], BI['hand' + s]]] = 0
    if kind == 'top': soften(g, 14, 1.0); bt = G[T['bot']]; wl = by_near(bt['v'], bt['f'], bt['w'], g['v']); lk = smooth01((J['thighL'][1][1] + .075 - g['v'][:, 1]) / .08) * (g['w'][:, [BI[x + s] for x in ('arm', 'fore', 'twist', 'hand') for s in 'LR']].sum(1) < .05); g['w'] = g['w'] * (1 - lk[:, None]) + wl * lk[:, None]; soften(g, 2, 1.0)
    p = unwrap(dict(v=g['v'], f=g['f'], w=g['w']), ids); ed_ = np.array([i for L in loops(g['f']) for i in L]); kp = np.ones(len(g['v'])); de = np.sqrt(((g['v'][:, None] - g['v'][ed_][None, ::3]) ** 2).sum(2)).min(1); kp = np.where(de < .012, .12, 1.); lo = decimate(p, tris, keep=kp); near_neck = lambda q: np.linalg.norm(q - nk) > .17; lo = lip(lo, .014, .004, near_neck if kind == 'top' else None)
    hh = subdiv(g['v'], g['f'], 1 if len(g['v']) < 9000 else 1); hh['aux'] = parts.mods(g['v0'], g['f'], ('SUBSURF', dict(levels=1)))[0]; add(name, lo, hh, .92)
top = G[T['top']]
def whole(name, d, imp=1.0, tris=None, tone=None, hi=None, ang=1.15):
    p = smart(dict(v=d['v'], f=d['f'], w=d['w']), ang); lo = decimate(p, tris) if tris else ob_to(ob_from(p)); add(name, lo, hi or dict(v=d['v'], f=d['f'], tone=tone), imp); return lo
def tight(L, k): return L
if who == 'goh': whole('collar', parts.collar(top, b, stand=.004, fall=.028, point=.010, gap=.018, out=.020), .9)
if who == 'rajan': whole('collar', parts.collar(top, b), .9)
if who == 'sim': whole('collar', parts.collar(top, b, stand=.010, fall=.026, point=.020, gap=.16), .9)
# a paper tag with a printed number, held by a pin
def tag(cx, cy, w=.066, hh=.040, tilt=.05):
    tr = bvh(top['v'], top['f']); n, m = 7, 5; C_ = tr.ray_cast(Vector((cx, cy, .6)), Vector((0, 0, -1))); c0 = np.array(C_[0]); nn = np.array(C_[1]); nn = nn if nn[2] > 0 else -nn; nn = nn * [1, .35, 1]; nn /= np.linalg.norm(nn); ux = np.cross([0, 1, 0], nn); ux /= np.linalg.norm(ux); uy = np.cross(nn, ux); ux, uy = ux * np.cos(tilt) + uy * np.sin(tilt), uy * np.cos(tilt) - ux * np.sin(tilt); V, par = [], []; Z = 0
    for j in range(m):
        for i in range(n):
            u, v = i / (n - 1) - .5, j / (m - 1); p = c0 + ux * u * w - uy * v * hh; o = tr.ray_cast(Vector(p + nn * .1), Vector(-nn)); d = .1 - o[3] if o[0] is not None else 0; V.append([p, d, u, v]); 
    d = max(x[1] for x in V if x[3] < .3) + .0035
    P_ = np.array([x[0] + nn * (max(d, x[1] + .003) + .0045 * x[3] ** 2 + .0030 * abs(x[2] * 2) ** 3 * x[3]) for x in V]); par = np.array([[x[2] + .5, x[3], 0] for x in V]); f = [[j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i][::-1] for j in range(m - 1) for i in range(n - 1)]; k = len(P_); P2 = P_ - nn * .0008; f = f + [[k + x for x in q[::-1]] for q in f]; V2 = np.concatenate([P_, P2]); w_ = by_near(top['v'], top['f'], top['w'], np.repeat(c0[None], 1, 0)); return dict(v=V2, f=f, w=np.repeat(w_, len(V2), 0), par=np.r_[par, par * [1, 1, 0] + [0, 0, 1]])
shY = J['armL'][1][1]; tg = tag(**dict(goh=dict(cx=.072, cy=shY - .085), rajan=dict(cx=-.078, cy=shY - .095, tilt=-.04), sim=dict(cx=.074, cy=shY - .085, tilt=-.07), nurul=dict(cx=.082, cy=shY - .215))[who]); lo_t = ob_to(ob_from(smart(dict(v=tg['v'], f=tg['f'], w=tg['w']), 1.2))); add('tag', lo_t, dict(v=tg['v'], f=tg['f'], aux=tg['par']), 3.0)
# shoes
for s in 'LR':
    if who == 'sim':
        so = parts.shoe(b, s, grow=.007, top=.004, sole=.022, m=12); whole('sole', so, .5, ang=1.3); fz = parts.foot_pts(b, s); z0, z1 = fz[:, 2].min(), fz[:, 2].max(); sx = 1 if s == 'L' else -1
        for a, c_ in ((.60, .73), (.30, .42)): pz = parts.patch(b, lambda c, n, a=a, c_=c_: (c[:, 0] * sx > 0) & (c[:, 1] < .12) & (c[:, 2] > z0 + (z1 - z0) * a) & (c[:, 2] < z0 + (z1 - z0) * c_) & (n[:, 1] > -.35) & (c[:, 1] > .012), .0045); whole('strap', pz, .7, tris=110)
    else: q = parts.shoe(b, s, **dict(goh=dict(grow=.004, top=.070, sole=.016), rajan=dict(grow=.008, top=.088, sole=.026), nurul=dict(grow=.006, top=.080, sole=.026))[who]); whole('shoe', q, .8, ang=1.3)
log('parts', [(p['kind'], len(p['f'])) for p in P], 'tris', sum(len(p['f']) for p in P))
# occlusion is baked with the arms lifted away, or everybody carries the shadow of their own elbows
import pose
Rj = {}
for s, x in (('L', 1), ('R', -1)):
    for n in ('arm', 'fore', 'twist', 'hand', 'idxa', 'idxb', 'fina', 'finb', 'thua', 'thub'): Rj[n + s] = pose.axis([0, 0, 1], x * 30)
    for n in ('thigh', 'shin', 'foot', 'toe'): Rj[n + s] = pose.axis([0, 0, 1], x * 5)
Wj, Pj = pose.fk(J, Rj)
for p in P: hv_ = np.asarray(p['hi']['v']); p['hi']['ao_v'] = pose.skin(hv_, J, Wj, Pj, by_near(p['v'], p['f'], p['w'], hv_))
pack(P, RES); log('packed'); H = bake(P, RES); log('baked', 'fill', round((H['part'] >= 0).mean(), 3))
pickle.dump((P, H), open(f'{mh.WORK}/{who}_baked.pkl', 'wb'))
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'finish.py')).read())
