if 'P' not in globals():
    from assemble import *; import paint; from paint import rgb, mix, fbm, noise, bump
    from PIL import Image
    OUT = os.environ.get('PEOPLE_OUT', os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets')); P, H = pickle.load(open(f'{mh.WORK}/things_baked.pkl', 'rb'))
RES = H['part'].shape[0]; C = np.zeros((RES, RES, 3)); R_ = np.full((RES, RES), .8); s01 = paint.smooth01
for i, p in enumerate(P):
    m = H['part'] == i; k = p['kind']; pos, ao, cav, tone, v0, N = H['pos'][m], H['ao'][m], H['cav'][m], H['tone'][m], H['aux'][m], H['nrm'][m]
    if not m.any(): continue
    x, y, z = pos.T; r = np.full(len(pos), .8); F = lambda *a: np.tile(rgb(*a), (len(pos), 1))
    if k == 'frame': c = F(150, 154, 158) * (1 + .1 * fbm(pos, 30))[:, None]; c = mix(c, rgb(112, 84, 62), .5 * s01((fbm(pos, 45) - .35) / .2)); r[:] = .45; c = mix(c, rgb(60, 60, 64), (np.abs(z + .085) < .09) * (y > .02) * (y < .036) * (np.abs(x) < .125))
    elif k == 'grip': c = F(40, 40, 44)
    elif k in ('bag_goh', 'lid'):
        c = F(38, 52, 92) if k == 'bag_goh' else F(33, 46, 84); c *= (1 + .06 * fbm(pos, 18) + .05 * noise(pos, 430))[:, None]
        if k == 'bag_goh': f_ = v0[:, 2] < -.2; bx = np.maximum(np.abs(v0[:, 0]) - .105, np.abs(v0[:, 1] - .20) - .10); c = mix(c, c * .6, f_ * bump(bx, .0016)); c = mix(c, c * 1.14, .7 * f_ * (bx < -.002)); c = mix(c, rgb(150, 156, 170), .7 * f_ * (np.abs(v0[:, 0]) < .105) * bump(v0[:, 1] - .282, .0018)); c = mix(c, rgb(70, 86, 128), .8 * bump(np.abs(v0[:, 0]) - .1515, .0030))
        else: c = mix(c, rgb(150, 156, 170), .55 * bump(np.abs(x) - .158, .0020)); c = mix(c, rgb(150, 156, 170), .55 * bump(y - y.min() - .010, .0018))
        r[:] = .82
    elif k == 'bag_sim':          # tartan, woven both ways
        c = F(206, 168, 62); u = np.where(np.abs(N[:, 0]) > .7, v0[:, 2] + .3, v0[:, 0]); w = np.where(np.abs(N[:, 1]) > .8, v0[:, 2], v0[:, 1]); st = lambda a, o, wd: s01((wd - np.abs((a / .098 + o) % 1 - .5)) / .02)
        for a in (u, w): c = mix(c, rgb(44, 66, 58), .60 * st(a, 0, .13)); c = mix(c, rgb(236, 224, 190), .62 * st(a, .5, .035)); c = mix(c, rgb(52, 46, 44), .55 * st(a, .27, .018))
        c *= (1 + .04 * fbm(pos, 18) + .05 * noise(pos, 430))[:, None]
    elif k == 'stripe': an = np.arctan2(v0[:, 0], v0[:, 2]); q = (an / (2 * np.pi) * 11) % 1; c = mix(F(232, 234, 236), rgb(44, 96, 176), s01((.25 - np.abs(q - .5)) / .03)); r[:] = .42
    elif k == 'leaf': c = mix(F(44, 88, 46), rgb(96, 134, 62), np.clip(.45 + .28 * tone + .5 * fbm(pos, 16), 0, 1)); c = mix(c, rgb(150, 172, 104), .55 * s01((noise(pos, 70) - .25) / .2) * s01(.4 + tone)); r[:] = .5; ao = .45 + .55 * ao
    elif k == 'stem': c = F(96, 118, 62)
    elif k == 'black': rr = np.hypot(y, z); c = mix(F(150, 150, 152), rgb(30, 30, 33), s01((rr - .070) / .003)); c = mix(c, rgb(70, 70, 74), rr < .02); c = mix(c, rgb(96, 90, 82), .35 * s01((rr - .090) / .004) * s01(.5 + fbm(pos, 40))); r[:] = .7
    elif k == 'red': rr = np.hypot(y, z); c = F(206, 26, 30); c = mix(c, rgb(150, 14, 20), s01((rr - .072) / .003) * .55); c = mix(c, rgb(236, 220, 214), (rr < .0085) * 1.0); r[:] = .48
    elif k == 'parcel':
        from PIL import ImageDraw, ImageFont, ImageFilter
        FD = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'; pr = Image.new('L', (500, 520), 0); d_ = ImageDraw.Draw(pr); d_.rectangle([14, 14, 486, 506], outline=255, width=13); d_.text((250, 90), 'FRAGILE', font=ImageFont.truetype(FD, 104), fill=255, anchor='mm'); d_.polygon([(70, 180), (190, 180), (166, 312), (142, 330), (138, 430), (178, 456), (82, 456), (122, 430), (118, 330), (94, 312)], fill=255); d_.line([(150, 176), (120, 230), (146, 262), (128, 300)], fill=0, width=9)
        for q in (310, 420): d_.polygon([(q, 176), (q + 52, 256), (q + 20, 256), (q + 20, 430), (q - 20, 430), (q - 20, 256), (q - 52, 256)], fill=255)
        d_.line([(256, 456), (474, 456)], fill=255, width=16); pr = np.asarray(pr.filter(ImageFilter.GaussianBlur(1.6)), float) / 255
        HH, WW = 1.30, .125; flute = np.sin(x * 1000) * (np.abs(N[:, 2]) > .7) + np.sin(z * 1000) * (np.abs(N[:, 0]) > .7); c = F(158, 120, 82) * (1 + .06 * fbm(pos, 6) + .040 * flute + .035 * noise(pos, 260))[:, None]; c = mix(c, rgb(112, 82, 56), .5 * s01((fbm(pos + 3, 5) - .05) / .3) * s01((.75 - y) / .5)); c = mix(c, rgb(96, 72, 52), .55 * s01((.10 + .05 * fbm(pos, 12) - y) / .05)); f_ = np.abs(N[:, 2]) > .7; fr_ = np.sign(N[:, 2]) * x
        c = mix(c, rgb(186, 152, 104), .80 * f_ * (np.abs(x) < .027)); c = mix(c, c * .72, f_ * bump(np.abs(x) - .027, .0013))
        for yy in (.30, .96): c = mix(c, rgb(186, 152, 104), .75 * (np.abs(y - yy) < .026)); c = mix(c, c * .72, .8 * bump(np.abs(y - yy) - .026, .0013))
        u_, v_ = (fr_ + .108) / .215, (.86 - y) / .225; ins = f_ * (u_ > 0) * (u_ < 1) * (v_ > 0) * (v_ < 1); k_ = pr[(np.clip(v_, 0, 1) * 519).astype(int), (np.clip(u_, 0, 1) * 499).astype(int)]; c = mix(c, rgb(74, 40, 34), ins * k_ * (.78 + .3 * noise(pos, 120)))
        e_ = np.minimum(WW - np.abs(x), .0625 - np.abs(z)); c = mix(c, rgb(196, 164, 122), .5 * s01(1 - np.minimum(np.abs(WW - np.abs(x)) + np.abs(.0625 - np.abs(z)), .02) / .009) * s01(.4 + noise(pos, 50)))
        top = HH - y; cx = WW - x; tp = np.zeros(len(pos))                                       # one corner went, and somebody mended it: three strips of white tape round it
        for a_, o_, w_ in ((.0, .060, .030), (.55, .100, .027), (-.60, .098, .027)): dd = top * np.cos(a_) + cx * np.sin(a_) * (1 if a_ >= 0 else 1) - (o_ - .032); st_ = (np.abs(dd) < w_) * (cx < .175 - .3 * top) * (top < .215); c = mix(c, rgb(232, 232, 226) * (1 - .06 * noise(pos, 90))[:, None], .97 * st_); c = mix(c, c * .66, .9 * st_ * bump(np.abs(dd) - w_, .0016)); tp = np.maximum(tp, st_)
        crush = s01((.045 - top) / .03) * s01((.05 - cx) / .03); c = mix(c, rgb(206, 204, 196), .5 * crush); r[:] = .86 - .3 * tp
    elif k == 'supper': c = F(236, 236, 232); c = mix(c, rgb(214, 196, 168), .45 * s01((-.17 - v0[:, 1]) / .07) * s01(.6 + fbm(pos, 12))); r[:] = .40; ao = .3 + .7 * ao
    elif k == 'drink': t = (-.085 - v0[:, 1]) / .150; c = F(214, 218, 214); c = mix(c, rgb(176, 128, 90), s01((t - .30) / .03)); c = mix(c, rgb(208, 176, 142), .55 * s01((noise(pos, 75) - .1) / .15) * s01((t - .28) / .02) * s01((.62 - t) / .1)); r[:] = .22
    elif k == 'string': c = F(196, 178, 120)
    elif k == 'straw': c = mix(F(236, 238, 236), rgb(58, 140, 112), ((x * 90 + y * 60) % 1 < .5) * 1.0)
    paint.shade(c, ao, cav, .8); C[m] = c; R_[m] = r
mask = H['part'] >= 0; put = lambda a, n, q=86: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8')[::-1]).save(f'{OUT}/{n}', quality=q, method=6)
put(spread(np.clip(C, 0, 1), mask, 8), 'people_things.webp', 88); put(spread(H['tn'], mask, 6) * .5 + .5, 'people_things_n.webp'); r3 = spread(np.repeat(R_[..., None], 3, 2), mask, 6); Image.fromarray((np.clip(r3, 0, 1) * 255).astype('uint8')[::-1]).resize((RES // 2, RES // 2), Image.LANCZOS).save(f'{OUT}/people_things_r.webp', quality=80, method=6)
G_ = {}
for p in P: G_.setdefault(p['grp'], []).append(p)
buf = b''; hd = dict(groups=[]); 
for g, L in G_.items():
    V, N_, U, F, o = [], [], [], [], 0
    for p in L:
        n = vnorm(p['v'], p['f']); f = np.array(p['f']); uv = p['uv'].reshape(-1, 3, 2); key = {}; fi = np.zeros_like(f)
        # split hard edges: corners whose face leans away from the smooth normal get their own
        x = p['v'][f]; fn = np.cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0]); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
        for a in range(len(f)):
            for c in range(3):
                kk = (f[a, c], round(float(uv[a, c, 0]), 5), round(float(uv[a, c, 1]), 5))
                if kk not in key: key[kk] = len(key) + o; V.append(p['v'][f[a, c]]); N_.append(n[f[a, c]]); U.append(uv[a, c])
                fi[a, c] = key[kk]
        F.append(fi); o += len(key)
    V, N_, U, F = np.array(V), np.array(N_), np.array(U), np.concatenate(F); lo, hi = V.min(0), V.max(0); e = dict(name=g, verts=len(V), tris=len(F), lo=lo.tolist(), hi=hi.tolist(), arrays=[])
    for n, a in (('position', ((V - lo) / (hi - lo + 1e-9) * 65535).round().astype('<u2')), ('normal', (N_ * 127).round().astype('i1')), ('uv', (np.clip(U, 0, 1) * 65535).round().astype('<u2')), ('index', F.astype('<u2').ravel())): buf += b'\0' * (-len(buf) % 4); e['arrays'].append([n, a.dtype.str[1:], len(buf), int(a.size)]); buf += a.tobytes()
    hd['groups'].append(e)
j = json.dumps(hd, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 4) % 4); open(f'{OUT}/people_things.bin', 'wb').write(struct.pack('<I', len(j)) + j + buf); print({e['name']: e['tris'] for e in hd['groups']}, (len(buf) + len(j)) // 1024, 'K')
