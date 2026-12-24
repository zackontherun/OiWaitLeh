"""The tall one, seen the wrong way up. usage: tall_face.py scale spp frames...   |   card (for the doorway)"""
from heads import *
SPEC = dict(height=1.80, macro=dict(male=.72, age=60, race=dict(asian=.6, caucasian=.2, african=.2), muscle=.30, weight=.02, height=.9, prop=.4), detail={'head/head-fat': -1., 'cheek/~cheek-volume': -.95, 'cheek/~cheek-inner': -.7, 'eyes/~eye-scale': 1., 'eyes/~eye-height2': .55, 'nose/nose-scale-horiz': -.5, 'mouth/mouth-scale-horiz': -.35, 'ears/~ear-scale': -.6, 'head/head-age': -.4})
def long(v):                                                # stretched like something seen in a spoon, and hollow
    v = v.copy(); y0 = v[[491, 5342]].mean(0)[1]; e = (mh.joint(v, 'eye.L') + mh.joint(v, 'eye.R')) / 2; y = v[:, 1] - e[1]; up = np.maximum(y - .012, 0); dn = np.minimum(y + .012, 0)
    v[:, 1] = e[1] + np.clip(y, -.012, .012) + up * 1.30 + dn * 1.62; hd = smooth(y, -.16, -.10); v[:, 0] *= 1 - .13 * hd * smooth(-y, 0., .10); return v
F = [dict(d=1.25, up=.42, e=1.), dict(d=.98, up=.24, e=1.), dict(d=.76, up=.08, e=1.), dict(d=.60, up=.02, e=1.), dict(d=.50, up=.0, e=1., lid=0, mouth=.0), dict(d=.44, up=.0, e=1., mouth=.25), dict(d=.24, up=0, e=1., tight=1), dict(d=.215, up=0, e=1., tight=1, blink=1)]
def build(f, scale=1., spp=48, hairs=7000, res=(450, 800), card=False):
    reset((int(res[0] * scale), int(res[1] * scale)), spp, film=card); mo = f.get('mouth', 0); bl = f.get('blink', 0)
    h = Head(SPEC, {'mouth-open': mo, 'eye-left-opened-up': .9 - bl, 'eye-right-opened-up': .9 - bl, 'eye-left-closure': bl * .72, 'eye-right-closure': bl * .72, 'mouth-corner-puller': .10}, sculpt=long, rots={'neck01': eul(-10, 0, 0), 'neck02': eul(-8, 0, 0), 'neck03': eul(-8, 0, 0), 'head': eul(22, 3, 0)}); m = h.mid; look_ = m + np.array([0, -.045, 0]); cam = m + np.array([0, -.03, f['d']])
    sk = skin('bark', (.38, .37, .34), (.12, .115, .105), (.24, .20, .18), (.22, .24, .25), wet=.12, dry=.8, sss=.18, rad=(.004, .003, .0025), pores=.5); h.body(sk, 3, ylow=-.42, dark=.75, red=.15, lip=.35, vein=.9)
    em = eye('teye', black=1.); h.eyes(em, target=cam); 
    if mo: h.teeth(teethmat(col=(.30, .26, .20)), flat('gum', (.05, .02, .02), .4, .2), w=.018, h=.012, z=-.012)
    ro, no, l = h.scalp(hairs, 7, line=([-.12, -.03, .02, .05, .08, .12], [-.10, -.03, .015, .075, .098, .115])); up = np.array([0, 1., 0]); r = np.random.default_rng(3)          # he hangs: hair falls toward his own crown
    c = h.to(h.mid0 + [0, .045, -.088]); ell = [(c, np.array([.078, .140, .100]))]; fl = lambda p: p * [1, -1, 1]; P = strands(fl(ro), fl(nrmz(no * .8 + up * .4)), 1.0, [(fl(a), b) for a, b in ell], steps=56, stiff=.75, clumps=130, clump=.92, cpow=.8, frizz=.003, seed=2); P[..., 1] *= -1; curves('hair', P, .00011, hairmat(rough=.35))
    k = .0 if card else 1
    # the lamp is above us, so it lights him from under the brow
    L = lambda x, y, z: m + np.array([x, -y, z])
    if card: return h, cam
    light('AREA', L(.12, .55, .42), m, 3.2 * f['e'], .40, (.74, .93, 1.), .2); light('AREA', L(-.5, -.1, .5), m, .35, .5, (.6, .85, 1.)); light('AREA', L(.45, -.35, -.5), m, 1.8, .25, (.7, .92, 1.)); light('AREA', L(-.1, .3, 1.3), m, .4, .12, (1, .1, .05))
    t = f.get('tight'); at = h.eye['L'] + [-.012, -.012, 0] if t else look_ + [0, f['up'], 0]; cm = (np.array([at[0], at[1], m[2] + f['d']]) if t else cam + [0, f['up'], 0]); camera(cm, at, 38, roll=180, focus=f['d'] - .012 if t else f['d'] - .04, fstop=8 if t else 9)
if __name__ == '__main__':
    sc, spp = float(sys.argv[1]), int(sys.argv[2])
    for i in map(int, sys.argv[3:]): build(F[i], sc, spp); png(shoot(f'{WORK}/pt_{i}'), f'{WORK}/pt_{i}.png'); print('frame', i, flush=True)
