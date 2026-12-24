"""The second cast: the same four neighbours, looked at for longer. Only the head, neck and hands differ from cast.py, so every garment still fits."""
import numpy as np, mh, cast
L = lambda **k: k
SPEC = {
 'goh': dict(neck=.016, macro=dict(male=0.0, age=72, race=dict(asian=1.0), muscle=.40, weight=.46, height=.35, prop=.45, cup=.45, firm=.3), detail={
   'eyes/~eye-trans': .30, 'eyes/~eye-scale': .42, 'eyes/~eye-height2': .20, 'eyes/~eye-height1': .15, 'eyes/~eye-corner2': -.45, 'eyes/~eye-bag': .22, 'eyes/~eye-eyefold': -.45, 'eyes/r-eye-height3': -.3,
   'mouth/mouth-angles': -.10, 'mouth/mouth-scale-horiz': .28, 'mouth/mouth-upperlip-height': -.35, 'mouth/mouth-lowerlip-height': -.15, 'mouth/mouth-laugh-lines': .5, 'head/head-fat': -.35, 'cheek/~cheek-volume': -.30, 'cheek/~cheek-bones': .55, 'cheek/~cheek-inner': -.3, 'chin/chin-width': -.25, 'chin/chin-prominent': .15, 'nose/nose-scale-horiz': .12, 'nose/nose-hump': .15,
   'asym/asym-eye-3-l': .5, 'asym/asym-brown-1-r': .7, 'asym/asym-jaw-1-l': .6, 'asym/asym-mouth-1-r': .55, 'asym/asym-nose-2-l': .45, 'asym/asym-cheek-1-r': .5}),
 'rajan': dict(neck=.020, macro=dict(male=1.0, age=54, race=dict(caucasian=.62, african=.22, asian=.16), muscle=.50, weight=.40, height=.6, prop=.6), detail={
   'eyes/~eye-trans': .34, 'eyes/~eye-scale': .45, 'eyes/~eye-height2': .05, 'eyes/~eye-bag': .65, 'eyes/~eye-eyefold': -.50, 'eyes/~eye-corner2': -.40, 'eyes/l-eye-height2': -.15,
   'mouth/mouth-angles': -.12, 'mouth/mouth-scale-horiz': .15, 'nose/nose-scale-horiz': .22, 'nose/nose-hump': .45, 'nose/nose-scale-vert': .25, 'nose/nose-point': -.25, 'head/head-fat': -.55, 'head/head-scale-vert': .25, 'cheek/~cheek-volume': -.65, 'cheek/~cheek-bones': .5, 'cheek/~cheek-inner': -.4, 'chin/chin-height': .25, 'chin/chin-bones': .3, 'forehead/forehead-temple': -.4,
   'asym/asym-eye-4-r': .55, 'asym/asym-brown-2-l': .6, 'asym/asym-jaw-2-r': .5, 'asym/asym-mouth-2-l': .5, 'asym/asym-nose-1-r': .6, 'asym/asym-cheek-2-l': .4}),
 'sim': dict(neck=.018, macro=dict(male=1.0, age=88, race=dict(asian=1.0), muscle=.34, weight=.12, height=.4, prop=.5), detail={
   'eyes/~eye-trans': .32, 'eyes/~eye-scale': .40, 'eyes/~eye-height2': .20, 'eyes/~eye-height1': .10, 'eyes/~eye-bag': .6, 'eyes/~eye-eyefold': -.6, 'eyes/~eye-corner2': -.6, 'eyes/~eye-push1': -.2,
   'mouth/mouth-angles': .05, 'mouth/mouth-scale-horiz': .30, 'mouth/mouth-upperlip-height': -.6, 'mouth/mouth-lowerlip-height': -.35, 'mouth/mouth-trans-back': 0, 'head/head-fat': -.9, 'cheek/~cheek-volume': -.95, 'cheek/~cheek-bones': .75, 'cheek/~cheek-inner': -.7, 'ears/~ear-scale': .65, 'ears/~ear-lobe': .7, 'ears/~ear-wing': .45, 'chin/chin-prominent': .3, 'chin/chin-height': .15, 'forehead/forehead-temple': -.7, 'nose/nose-scale-vert': .2, 'nose/nose-volume': .15,
   'asym/asym-eye-5-l': .5, 'asym/asym-brown-1-l': .6, 'asym/asym-jaw-3-l': .6, 'asym/asym-mouth-1-l': .7, 'asym/asym-nose-3-r': .5, 'asym/asym-cheek-1-l': .5, 'asym/asym-temple-1-r': .5}),
 'nurul': dict(neck=.017, macro=dict(male=0.0, age=33, race=dict(asian=.72, caucasian=.14, african=.14), muscle=.45, weight=.34, height=.45, prop=.6, cup=.45, firm=.6), detail={
   'eyes/~eye-trans': .36, 'eyes/~eye-scale': .55, 'eyes/~eye-height2': .15, 'eyes/~eye-bag': .35, 'eyes/~eye-eyefold': -.25, 'eyes/~eye-corner2': -.25,
   'mouth/mouth-angles': -.05, 'mouth/mouth-scale-horiz': .05, 'nose/nose-scale-horiz': -.10, 'nose/nose-scale-vert': .15, 'head/head-fat': -.45, 'head/head-oval': .5, 'cheek/~cheek-volume': -.45, 'cheek/~cheek-bones': .5, 'cheek/~cheek-inner': -.25, 'chin/chin-width': -.3, 'chin/chin-height': .15,
   'asym/asym-eye-2-r': .4, 'asym/asym-brown-1-l': .45, 'asym/asym-jaw-1-r': .4, 'asym/asym-mouth-1-l': .4, 'asym/asym-nose-1-l': .35}),
}
import variants
variants.patch(SPEC, 'head')
PAIR = [('incr', 'decr'), ('out', 'in'), ('up', 'down'), ('forward', 'backward'), ('convex', 'concave')]
def detail(d):
    import os; out = {}
    for k, w in d.items():
        for q in ([k.replace('~', 'l-'), k.replace('~', 'r-')] if '~' in k else [k]):
            if w == 0: continue
            if os.path.exists(f'{mh.MH}/targets/{q}.target'): out[q] = out.get(q, 0) + w; continue
            for a, b in PAIR:
                n = f'{q}-{a if w > 0 else b}'
                if os.path.exists(f'{mh.MH}/targets/{n}.target'): out[n] = out.get(n, 0) + abs(w); break
            else: raise KeyError(q)
    return out
def apply(tg):
    v = mh.base()['v'].copy()
    for k, w in tg.items():
        i, d = mh.target(k)
        if len(i): v[i] += d * w
    return v
def build(who):
    """old body, new head. The head is morphed in the old body's frame and joined in the neck, then lifted; the fingers are drawn out."""
    old, s = mh.build(cast.CAST[who]); S = SPEC[who]; a = cast.CAST[who]; raw = apply({**mh.macro(**a['macro']), **mh.detail(a['detail'])}); new = apply({**mh.macro(**S['macro']), **detail(S['detail'])})
    W = mh.weights(); BI = {b: i for i, b in enumerate(mh.BONES)}; wh = W[:, BI['head']] + W[:, BI['eyeL']] + W[:, BI['eyeR']]; wn = W[:, BI['neck']]; up = np.zeros(len(raw))
    B = mh.base(); hel = ~np.isin(np.arange(len(raw)), np.unique(B['f'][mh.group('body')]))
    y0, y1 = B['v'][:, 1] - 5.95, .45; k = np.clip(y0 / y1, 0, 1); k = k * k * (3 - 2 * k); k = np.where(np.abs(B['v'][:, 0]) > 1.3, 0, k)          # canonical height: 0 at the collar, 1 above the throat
    c0, c1 = mh.joint(raw, 'head'), mh.joint(new, 'head'); D = (new - c1 + c0) - raw; D[:, 1] -= 0; v = raw + D * k[:, None]; lo = raw[np.unique(B['f'][mh.group('body')]), 1].min(); v = v.copy(); v[:, 1] -= lo; v *= s
    y = B['v'][:, 1]; n = np.clip((y - 5.75) / .75, 0, 1); n = np.where(np.abs(B['v'][:, 0]) > 1.3, 0, n * n * (3 - 2 * n)); v[:, 1] += S['neck'] * n; v[:, 2] += S['neck'] * .25 * n; return v, s
def long_fingers(v, k=.20):
    _, W = mh.rig(); out = v.copy()
    for s in 'LR':
        for f in range(1, 6):
            a = mh.joint(v, f'finger{f}-1.{s}'); m = (mh.joint(v, f'finger{f}-2.{s}'), mh.joint(v, f'finger{f}-3.{s}')); t = mh.joint(v, f'finger{f}-3.{s}', 'tail'); w = np.zeros(len(v))
            for j in (1, 2, 3):
                for i, x in W.get(f'finger{f}-{j}.{s}', []): w[i] += x
            names = [mh.rig()[0]['joints'][mh.rig()[0]['bones'][f'finger{f}-{j}.{s}'][e]] for j in (1, 2, 3) for e in ('head', 'tail')]; [w.__setitem__(np.array(n), 1) for n in names]
            u = (t - a) / np.linalg.norm(t - a); al = np.maximum(0, (v - a) @ u); out += (np.minimum(w, 1) * al * (k if f > 1 else k * .6))[:, None] * u
            r = (v - a) - ((v - a) @ u)[:, None] * u; out -= r * (np.minimum(w, 1) * .08 * np.clip(al / np.linalg.norm(t - a), 0, 1))[:, None]
    return out
