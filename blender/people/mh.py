"""MakeHuman CC0 base mesh + shape targets -> plain numpy. Metres, y up, facing +z."""
import json, os, functools, numpy as np
MH = os.environ.get('MH', '/home/user/htl/src_assets/mh')
WORK = os.environ.get('PEOPLE_WORK', '/home/user/htl/people_work'); os.makedirs(WORK, exist_ok=True)

@functools.lru_cache(None)
def base():
    V, T, F, FT, G, names, g = [], [], [], [], [], [], -1
    for l in open(f'{MH}/3dobjs/base.obj'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': V.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': T.append([float(x) for x in p[1:3]])
        elif p[0] == 'g':
            if p[1] not in names: names.append(p[1])
            g = names.index(p[1])
        elif p[0] == 'f':
            q = [x.split('/') for x in p[1:]]
            F.append([int(x[0]) - 1 for x in q]); FT.append([int(x[1]) - 1 for x in q]); G.append(g)
    assert all(len(f) == 4 for f in F)
    return dict(v=np.array(V), vt=np.array(T), f=np.array(F), ft=np.array(FT), g=np.array(G), names=names)

@functools.lru_cache(None)
def target(rel):
    I, D = [], []
    for l in open(f'{MH}/targets/{rel}.target'):
        if l[0] == '#' or not l.strip(): continue
        p = l.split(); I.append(int(p[0])); D.append([float(x) for x in p[1:4]])
    return np.array(I, int), np.array(D).reshape(-1, 3)

def _tri(x): return dict(max=max(0, 2 * x - 1), min=max(0, 1 - 2 * x), average=1 - abs(2 * x - 1))
def macro(male, age, race, muscle=.5, weight=.5, height=.5, prop=.5, cup=.5, firm=.5):
    old = max(0, min(1, (age - 25) / 65)); A = dict(young=1 - old, old=old); S = dict(male=male, female=1 - male)
    M, W, C, Fm = _tri(muscle), _tri(weight), _tri(cup), _tri(firm); out = {}
    def add(k, w):
        if w > 1e-4: out[k] = out.get(k, 0) + w
    for s, ws in S.items():
        for a, wa in A.items():
            for r, wr in race.items(): add(f'macrodetails/{r}-{s}-{a}', ws * wa * wr)
            for m, wm in M.items():
                for w, ww in W.items():
                    b = ws * wa * wm * ww; k = f'{s}-{a}-{m}muscle-{w}weight'
                    add(f'macrodetails/universal-{k}', b)
                    add(f'macrodetails/height/{k}-maxheight', b * max(0, 2 * height - 1)); add(f'macrodetails/height/{k}-minheight', b * max(0, 1 - 2 * height))
                    add(f'macrodetails/proportions/{k}-idealproportions', b * max(0, 2 * prop - 1)); add(f'macrodetails/proportions/{k}-uncommonproportions', b * max(0, 1 - 2 * prop))
                    if s == 'female':
                        for c, wc in C.items():
                            for f, wf in Fm.items():
                                if (c, f) != ('average', 'average'): add(f'breast/{k}-{c}cup-{f}firmness', b * wc * wf)
    return out

def detail(d):
    """'nose/nose-scale-horiz': .4 -> incr/decr etc by sign; '*/' keys starting with ~ apply to both l- and r-"""
    pairs = [('incr', 'decr'), ('out', 'in'), ('up', 'down'), ('forward', 'backward'), ('convex', 'concave'), ('', '')]
    out = {}
    for k, w in d.items():
        ks = [k.replace('~', 'l-'), k.replace('~', 'r-')] if '~' in k else [k]
        for q in ks:
            if os.path.exists(f'{MH}/targets/{q}.target'): out[q] = w; continue
            for a, b in pairs:
                n = f'{q}-{a if w > 0 else b}'
                if os.path.exists(f'{MH}/targets/{n}.target'): out[n] = abs(w); break
            else: raise KeyError(q)
    return out

def build(spec):
    B = base(); v = B['v'].copy()
    for k, w in {**macro(**spec['macro']), **detail(spec.get('detail', {}))}.items():
        i, d = target(k)
        if len(i): v[i] += d * w
    body = np.unique(B['f'][B['g'] == B['names'].index('body')])
    lo, hi = v[body, 1].min(), v[body, 1].max()
    s = spec['height'] / (hi - lo)
    v[:, 1] -= lo; v *= s
    return v, s

def expr(rel, w, s):
    """expression target as displacement in metres"""
    d = np.zeros_like(base()['v']); i, x = target(rel); d[i] = x * w * s; return d

def group(*names):
    B = base(); ids = [B['names'].index(n) for n in names]; return np.isin(B['g'], ids)

@functools.lru_cache(None)
def rig():
    r = json.load(open(f'{MH}/rigs/default.mhskel')); w = json.load(open(f'{MH}/rigs/default_weights.mhw'))['weights']; return r, w

def joint(v, name, end='head'):
    r, _ = rig(); return v[r['joints'][r['bones'][name][end]]].mean(0)

# reduced skeleton: ours -> (parent, MakeHuman bone that gives the head joint, MakeHuman bones whose weights it takes)
def _s(x): return [x.replace('.L', '.' + s) for s in 'LR']
RIG = [('hips', None, 'spine05', ['root', 'spine05', 'pelvis.L', 'pelvis.R']), ('spine', 'hips', 'spine04', ['spine04', 'spine03']), ('chest', 'spine', 'spine02', ['spine02', 'spine01', 'breast.L', 'breast.R']),
       ('neck', 'chest', 'neck01', ['neck01', 'neck02']), ('head', 'neck', 'head', None)]
for s in 'LR':
    f = lambda *n: [x + '.' + s for x in n]
    RIG += [(f'clav{s}', 'chest', f'clavicle.{s}', f('clavicle', 'shoulder01')), (f'arm{s}', f'clav{s}', f'upperarm01.{s}', f('upperarm01', 'upperarm02')), (f'fore{s}', f'arm{s}', f'lowerarm01.{s}', f('lowerarm01')), (f'twist{s}', f'fore{s}', f'lowerarm02.{s}', f('lowerarm02')),
            (f'hand{s}', f'twist{s}', f'wrist.{s}', f('wrist', 'metacarpal1', 'metacarpal2', 'metacarpal3', 'metacarpal4')),
            (f'idxa{s}', f'hand{s}', f'finger2-1.{s}', f('finger2-1')), (f'idxb{s}', f'idxa{s}', f'finger2-2.{s}', f('finger2-2', 'finger2-3')),
            (f'fina{s}', f'hand{s}', f'finger4-1.{s}', f('finger3-1', 'finger4-1', 'finger5-1')), (f'finb{s}', f'fina{s}', f'finger4-2.{s}', f('finger3-2', 'finger4-2', 'finger5-2', 'finger3-3', 'finger4-3', 'finger5-3')),
            (f'thua{s}', f'hand{s}', f'finger1-1.{s}', f('finger1-1')), (f'thub{s}', f'thua{s}', f'finger1-2.{s}', f('finger1-2', 'finger1-3')),
            (f'thigh{s}', 'hips', f'upperleg01.{s}', f('upperleg01', 'upperleg02')), (f'shin{s}', f'thigh{s}', f'lowerleg01.{s}', f('lowerleg01', 'lowerleg02')), (f'foot{s}', f'shin{s}', f'foot.{s}', f('foot')), (f'toe{s}', f'foot{s}', f'toe2-1.{s}', [f'toe{i}-{j}.{s}' for i in range(1, 6) for j in (1, 2, 3)]),
            (f'eye{s}', 'head', f'eye.{s}', f('eye'))]
BONES = [b[0] for b in RIG]
def skeleton(v): return {n: (p, joint(v, h)) for n, p, h, _ in RIG}
@functools.lru_cache(None)
def weights():
    _, w = rig(); W = np.zeros((len(base()['v']), len(BONES))); used = set()
    for i, (n, p, h, src) in enumerate(RIG):
        for b in src or []:
            if b in w:
                used.add(b)
                for k, x in w[b]: W[k, i] += x
    H = BONES.index('head')
    for b in w:
        if b not in used:
            for k, x in w[b]: W[k, H] += x
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9); return W
