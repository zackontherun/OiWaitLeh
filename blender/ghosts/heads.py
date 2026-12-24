"""Heads for the close shots."""
from lib import *
MB = mh.base(); G = lambda *n: np.unique(MB['f'][mh.group(*n)]); FB = MB['f'][mh.group('body')]
def tooth_row(c, w, depth, n=14, h=.0095, up=1, seed=0, gap=.06, long=0., rag=.12):
    """a row of real, slightly uneven teeth on a parabola; c = middle of the row at the gum line, up = 1 for the upper jaw"""
    r = np.random.default_rng(seed); V, F = [], []; sz = np.array([1.0, .82, .92, .82, .80, 1.05, 1.05, 1., .95, .9, .85, .8, .8][:n // 2 + 1]); sz = np.concatenate([sz[:n // 2][::-1], sz[:n // 2]]); sz = sz / sz.sum(); x = np.concatenate([[0], np.cumsum(sz)]); u = (x[1:] + x[:-1]) - 1
    gx, gy = np.meshgrid(np.linspace(-1, 1, 7), np.linspace(0, 1, 6)); 
    for i in range(n):
        a = u[i] * 1.45; px = np.sin(a) * w; pz = -depth * (1 - np.cos(a)); d = np.array([np.cos(a) * w, 0, -depth * np.sin(a)]); d = d / np.linalg.norm(d); nn = np.array([-d[2], 0, d[0]]); tw = sz[i] * w * 1.45 * (1 - gap); hh = h * (1 + rag * r.normal()) * (1.12 if abs(u[i]) < .16 else 1) + long * (abs(abs(u[i]) - .37) < .06); o = len(V); tilt = r.normal(0, .05)
        prof = np.sqrt(np.clip(1 - np.abs(gx) ** 3.4, 0, 1)); edge = np.clip(1 - gy ** 5 * (.35 + .5 * np.abs(gx) ** 3), 0, 1); q = np.array([px, 0, pz]) + c + d * (gx * tw * (1 - .16 * (1 - gy)))[..., None] + nn * ((prof * .0030 + .0012 * np.sin(gy * 2.6)) * edge)[..., None]; q[..., 1] += -up * gy * hh * (1 - .06 * np.abs(gx) ** 3) ; q[..., 0] += tilt * gy * hh
        V += q.reshape(-1, 3).tolist(); k = np.arange(42).reshape(6, 7) + o; F += np.stack([k[:-1, :-1], k[:-1, 1:], k[1:, 1:], k[1:, :-1]], -1).reshape(-1, 4).tolist()
    return np.array(V), np.array(F)
def teethmat(name='teeth', col=(.60, .54, .42), root=(.30, .20, .12)):
    m = N(name); p = m.at('rest', True); g = m.at('g'); c = m.mix(m.map(m.noise(220, p, 3, stretch=(1, .25, 1)), .35, .7), col, tuple(x * .72 for x in col)); c = m.mix(m.map(g, .45, .0), c, root); return m.end(m.n('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': .22, 'Subsurface Weight': .25, 'Subsurface Radius': (.003, .002, .0015), 'Subsurface Scale': 1., 'Coat Weight': .8, 'Coat Roughness': .05}))
def lashes(v, side, k=1., mat=None, n=5, seed=0, droop=0.):
    """drawn along MakeHuman's lash strips"""
    r = np.random.default_rng(seed); e = mh.joint(v, 'eye.' + side); L = 'l' if side == 'L' else 'r'; P = []
    for q in (1, 2):
        for f in MB['f'][mh.group(f'helper-{L}-eyelashes-{q}')]:
            a = v[f]; o = np.argsort(np.linalg.norm(a - e, axis=1)); r0, r1, t0, t1 = a[o[0]], a[o[1]], a[o[2]], a[o[3]]
            if np.linalg.norm(r0 - t0) + np.linalg.norm(r1 - t1) > np.linalg.norm(r0 - t1) + np.linalg.norm(r1 - t0): t0, t1 = t1, t0
            for _ in range(n):
                u = r.random(); A = r0 + (r1 - r0) * u; C = t0 + (t1 - t0) * np.clip(u + r.normal(0, .3), -.2, 1.2); C = A + (C - A) * k * r.uniform(.6, 1.15); up = 1 if A[1] > e[1] else -1; t = np.linspace(0, 1, 8)[:, None]; P.append(A + (C - A) * t + np.array([0, up, 0]) * (.0016 * t ** 2 - .0016 * np.sin(t * 3.14)) * k - np.array([0, droop, 0]) * t ** 2)
    return curves('lash' + side, np.array(P), .00006, mat or hairmat('lash'), .3)
class Head:
    """rest shape -> sculpted -> expression -> posed; keeps masks on the rest shape so the skin's pattern stays put"""
    def __init__(s, spec, ex={}, sculpt=None, rots={}, race='asian', eyeR=1.):
        v0, sc = mh.build(spec); s.sc = sc; s.race = race
        if sculpt: v0 = sculpt(v0)
        s.v0 = v0; v = v0.copy()
        for k, w in ex.items(): v += mh.expr(f'expression/units/{race}/{k}', w, sc)
        s.vx = v; s.v, s.P, s.Rw = pose(v, rots); s.eye0 = {q: mh.joint(v0, 'eye.' + q) for q in 'LR'}; s.eye = {q: s.P['eye.' + q] for q in 'LR'}; g = G('helper-l-eye'); s.er = np.linalg.norm(v0[g] - s.eye0['L'], axis=1).max() * eyeR; s.mid0 = (s.eye0['L'] + s.eye0['R']) / 2; s.mid = (s.eye['L'] + s.eye['R']) / 2; s.R = s.Rw['head']; s.mouth0 = v0[[491, 5342]].mean(0); s.jaw = (v - v0)[G('helper-lower-teeth')].mean(0); s.upt = v0[G('helper-upper-teeth')]; s.lot = v0[G('helper-lower-teeth')]
    def to(s, p): return s.P['head'] + (np.asarray(p, float) - mh.joint(s.v0, 'head')) @ s.R.T               # a point fixed to the skull, rest -> posed
    def toj(s, p): return s.P['jaw'] + (np.asarray(p, float) - mh.joint(s.v0, 'jaw')) @ s.Rw['jaw'].T        # ... to the jaw
    def masks(s, dark=.8, red=.7, lip=1., vein=.8, w=.026):
        v = s.v0; m = dict(m_dark=np.zeros(len(v)), m_red=np.zeros(len(v)))
        for q in 'LR': d = v - s.eye0[q]; m['m_dark'] = np.maximum(m['m_dark'], dark * bump(np.linalg.norm(d * [.62, .95, .4] + [0, .004, 0], axis=1), .0185)); m['m_red'] = np.maximum(m['m_red'], red * bump(np.maximum(0, np.linalg.norm(d, axis=1) - s.er), .0032))
        d = v - s.mouth0; m['m_lip'] = lip * smooth(1 - np.abs(d[:, 0]) / w, 0, .4) * bump(d[:, 1], .0085) * (d[:, 2] > -.02); m['m_red'] = np.maximum(m['m_red'], .5 * bump(np.linalg.norm((v - s.mid0 - [0, -.045, .02]) * [1, 1, .5], axis=1), .012)); m['m_vein'] = vein * (.35 + .65 * smooth(np.abs(v[:, 0]) - .02, 0, .04)); m['rest'] = v; return m
    def body(s, mat, sub=2, ylow=-.34, **k): f = FB[(s.v0[FB][:, :, 1].mean(1) > s.mid0[1] + ylow) & (np.abs(s.v0[FB][:, :, 0]).mean(1) < .26)]; s.f = f; return mesh('head', s.v, f, mat, sub, s.masks(**k))
    def eyes(s, mat, gaze=(0, 0, 1), target=None, R=.985, push=0.):
        o = []
        for q in 'LR': g = nrmz(np.asarray(target, float) - s.eye[q]) if target is not None else np.asarray(gaze, float); o.append(ball(s.eye[q] + g * push, s.er * R, g, 64, 56, name='eye' + q, mat=mat if not isinstance(mat, dict) else mat[q]))
        return o
    def teeth(s, mat=None, gum=None, w=.024, depth=.030, z=.0, y=0., h=.0095, seed=1, long=0., rag=.1, n=14, tongue=True, lowy=0.):
        mat = mat or teethmat(); c = s.upt.mean(0); u = np.array([0, s.upt[:, 1].max() - .001 + y, s.upt[:, 2].max() - .001 + z]); l = np.array([0, s.lot[:, 1].min() + .001 + lowy, s.lot[:, 2].max() - .002 + z]) + s.jaw; o = []
        for k, (a, up, hh, ww) in enumerate(((u, 1, h, w), (l, -1, h * .88, w * .92))):
            V, F = tooth_row(a, ww, depth, n, hh, up, seed + k, long=long if up > 0 else 0, rag=rag); V = (s.to(V) if up > 0 else s.toj(V)); g = np.tile(np.repeat(np.linspace(0, 1, 6), 7), n); o.append(mesh('teeth' + str(k), V, F, mat, 1, dict(rest=V, g=g)))
            t = np.linspace(-1.5, 1.5, 40); ring = np.stack([np.stack([np.sin(t) * (ww + .001 * j), np.full(40, up * (.0065 - .0085 * (j < 3) * 0 - .0028 * j)) + .0012 * np.cos(t * 14 * .69 * 2) * (j > 1), -depth * (1 - np.cos(t)) + .0010 * [2, 3.4, 3.6, 2.2, .4][j]], 1) for j in range(5)]); i = np.arange(200).reshape(5, 40); F = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); V = (s.to if up > 0 else s.toj)(ring.reshape(-1, 3) + a); o.append(mesh('gum' + str(k), V, F, gum or flat('gum', (.20, .055, .05), .3, .3, coat=.8), 1))
        if tongue: f = MB['f'][mh.group('helper-tongue')]; tv = s.v0 + s.jaw * [1, .92, 1]; o.append(mesh('tongue', s.toj(tv), f, flat('tongue', (.17, .045, .045), .35, .3, coat=.6), 2))
        return o
    def skull(s): c = s.to(s.mid0 + [0, .028, -.088]); return c, [(c, np.array([.082, .106, .099])), (s.to(s.mid0 + [0, -.038, -.036]), np.array([.058, .085, .070]))]
    def scalp(s, n, seed=1, line=None):
        c0 = s.mid0 + [0, .028, -.088]; l0 = lambda x: (x - s.P['head']) @ s.R + mh.joint(s.v0, 'head') - c0; Z, Y = line or ([-.10, -.03, .02, .05, .075, .10], [-.075, -.045, -.01, .035, .062, .075])
        ro, no = scalp(s.v, FB, n, lambda cn, nn: (lambda l: (l[:, 1] > np.interp(l[:, 2], Z, Y)) & (np.abs(l[:, 0]) < .1) & (np.linalg.norm(l, axis=1) < .16))(l0(cn)), seed); return ro, no, l0(ro)
