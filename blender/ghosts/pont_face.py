"""She is in the lift. (a) full face through hair. usage: pont_face.py scale spp frames..."""
from heads import *
SPEC = dict(height=1.70, macro=dict(male=0.0, age=33, race=dict(asian=1.0), muscle=.42, weight=.06, height=.6, prop=.7, cup=.35, firm=.6),
    detail={'head/head-scale-vert': .35, 'cheek/~cheek-volume': -1., 'cheek/~cheek-bones': .5, 'cheek/~cheek-inner': -.8, 'neck/neck-scale-vert': .6, 'eyes/~eye-scale': .75, 'eyes/~eye-height2': .4, 'eyes/~eye-bag': .6, 'nose/nose-scale-horiz': -.25, 'mouth/mouth-scale-horiz': .25})
K = np.linspace
#        distance  pitch yaw tilt  jaw  wide  eyes  part  gaze   look-at (x, y from between the eyes)  exposure
F = [dict(d=1.02, p=34, y=0, t=0, jaw=0, wide=0, eye=.2, part=0., at=(0, -.12), e=.9),
     dict(d=.80, p=20, y=4, t=5, jaw=.1, wide=0, eye=.8, part=.22, at=(0, -.09), e=1.),
     dict(d=.56, p=16, y=3, t=9, jaw=.35, wide=.3, eye=1.0, part=.55, at=(0, -.06), e=1.),
     dict(d=.43, p=7, y=0, t=7, jaw=1.0, wide=.6, eye=1.1, part=.75, at=(0, -.052), e=1.),
     dict(d=.345, p=3, y=-2, t=2, jaw=1.8, wide=.9, eye=1.2, part=.85, at=(0, -.055), e=1.),
     dict(d=.29, p=1, y=-3, t=-4, jaw=2.15, wide=1., eye=1.2, part=.85, at=(.002, -.052), e=1.),
     dict(d=.165, p=0, y=-3, t=-4, jaw=1.4, wide=.6, eye=1.25, part=.8, at=(.031, -.004), e=1., tight=1),
     dict(d=.150, p=0, y=-3, t=-4, jaw=1.4, wide=.6, eye=1.0, part=.8, at=(.031, -.002), e=1., tight=1, pin=1)]
def ex(jaw, wide, eye): return {'mouth-open': min(jaw, 1.) * .55, 'mouth-corner-puller': .12 * wide, 'mouth-pursing': .0, 'eye-left-opened-up': eye, 'eye-right-opened-up': eye}
def build(f, scale=1., spp=48, hairs=16000):
    reset((int(450 * scale), int(800 * scale)), spp); jaw = f['jaw']
    h = Head(SPEC, ex(jaw, f['wide'], f['eye']), rots={'jaw': eul(13. * jaw, 0, 0), 'neck01': eul(f['p'] * .4, f['y'] * .4, f['t'] * .4), 'head': eul(f['p'] * .6, f['y'] * .6, f['t'] * .6)}); cam = h.mid + np.array([0, .01, 1.]) * f['d'] * nrmz(np.array([0, .01, 1.])).sum() * 0 + np.array([.0, .012, f['d']])
    sk = skin('skin', (.60, .57, .53), (.115, .098, .105), (.36, .12, .10), (.20, .25, .33), wet=.75, sss=.30, rad=(.007, .004, .003)); h.body(sk, 3 if f['d'] < .5 else 2, dark=.92, red=.95, lip=.85, vein=1.)
    pin = f.get('pin', 0); em = eye('peye', iris=(.085, .080, .070), white=(.36, .32, .28), pupil=.05 if pin else .15, irisr=.45, bloody=1., milk=.10, limb=(.008, .008, .008)); h.eyes(em, target=cam + [0, -.004, 0])
    if jaw > .05: [bpy.data.objects.remove(o) for o in h.teeth(teethmat(col=(.44, .37, .26), root=(.13, .07, .045)), flat('gum', (.10, .02, .022), .25, .3, coat=.9), h=.0100, rag=.16, seed=4, w=.0205, depth=.036, z=-.0075, y=.0035) if o.name.startswith(('teeth0', 'gum0'))]
    lm = hairmat('lash', rough=.4)
    for s in 'LR': lashes(h.to(h.vx) if 0 else h.to(h.vx), s, 1.15, lm, 4, seed=1) if f['d'] < .7 else None
    # hair: from a centre part; the front locks swing aside as she comes up
    ro, no, l = h.scalp(hairs, 3); r = np.random.default_rng(12); back = smooth(-l[:, 2], -.01, .05); side = np.where(l[:, 0] > -.004, 1., -1.); part = f['part']; fr = l[:, 2] > .0; keep = r.random(len(l)); cover = fr & (keep > part * .86)
    d = np.stack([side * .75 * (1 - back) + l[:, 0] * 7 * back, np.full(len(l), .18), np.where(l[:, 2] > 0, .34, -.2) - .7 * back], 1); k = cover; d[k] = np.stack([l[k, 0] * 6 + r.normal(0, .10, k.sum()) + .02, np.full(k.sum(), .15), np.full(k.sum(), 1.)], 1)
    c, ell = h.skull(); nk = h.P['neck01']; ell = ell + [(nk + [0, -.085, -.012], np.array([.19, .105, .105])), (nk + [0, -.30, 0], np.array([.16, .24, .13])), (h.to(h.mid0 + [0, -.045, .012]), np.array([.024, .03, .032]))]
    P = strands(ro, nrmz(d) @ h.R.T, .75, ell, steps=64, stiff=.80, clumps=230, clump=.93, cpow=.9, frizz=.0022, seed=5); curves('hair', P, .000085 if f['d'] < .5 else .00012, hairmat(rough=.20, coat=.3))
    f_ = r.random(len(ro)) < .010; q = P[f_].copy(); w = K(0, 1, 64)[None, :, None]; q += np.sin(w * r.uniform(4, 14, (f_.sum(), 1, 1)) + r.uniform(0, 6, (f_.sum(), 1, 3))) * .010 * w; curves('stray', q, .00006, hairmat('h2'))          # loose ones
    # damp white cotton at the shoulders
    fb = FB[(h.v0[FB][:, :, 1].mean(1) < h.mid0[1] - .205) & (h.v0[FB][:, :, 1].mean(1) > h.mid0[1] - .5) & (np.abs(h.v0[FB][:, :, 0]).mean(1) < .3)]; n = np.zeros_like(h.v); t = h.v[fb]; no_ = np.cross(t[:, 1] - t[:, 0], t[:, 3] - t[:, 0]); [np.add.at(n, fb[:, k], no_) for k in range(4)]; mesh('dress', h.v + nrmz(n) * (.008 + .003 * snoise(h.v0, 14)[:, None]), fb, cloth('dress', (.42, .42, .39)), 2, dict(rest=h.v0))
    # the cabin's own lamp, above and a little toward us; a breath of its bounce from the floor; the red figure behind our shoulder
    m = h.mid; light('AREA', m + [.10, .56, .46], m + [0, -.03, 0], 4.2 * f['e'], .42, (.74, .93, 1.0), .22); light('AREA', m + [-.45, -.35, .55], m, .28, .5, (.60, .85, 1.)); light('AREA', m + [.5, .25, -.45], m, 1.5, .25, (.70, .92, 1.)); light('AREA', m + [.10, .5, 1.2], m, .5, .12, (1, .10, .05))
    a = f['at']; camera(cam, m + [a[0], a[1], 0], 38 if not f.get('tight') else 40, focus=max(.05, np.linalg.norm(cam - (h.eye['L'] if f.get('tight') else m)) - (h.er if f.get('tight') else .0)), fstop=8 if f['d'] > .5 else 11 if not f.get('tight') else 9)
if __name__ == '__main__':
    sc, spp = float(sys.argv[1]), int(sys.argv[2])
    for i in map(int, sys.argv[3:]): build(F[i], sc, spp); png(shoot(f'{WORK}/pa_{i}'), f'{WORK}/pa_{i}.png'); print('frame', i, flush=True)
