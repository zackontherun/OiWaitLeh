# colours by neighbour, then files. Run by person.py, or alone: finish.py who (repaints the last bake)
if 'P' not in globals():
    from assemble import *; import paint, variants; from paint import rgb, mix, fbm, noise, bump
    from PIL import Image
    who = sys.argv[1]; OUT = os.environ.get('PEOPLE_OUT', os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets')); view.reset(); import heads; b = heads.Body2(who); h = parts.Head(b); J = b.Jb; nk = J['neck'][1]; P, H = pickle.load(open(f'{mh.WORK}/{who}_baked.pkl', 'rb')); log = print
RES = H['part'].shape[0]; C = np.zeros((RES, RES, 3)); R = np.full((RES, RES), .85); hipy = J['thighL'][1][1]; chest = J['chest'][1]; tn = H['tn'].copy()
import variants; col = variants.col
def line(d, w): return bump(d, w)
for i, p in enumerate(P):
    m = H['part'] == i
    if not m.any(): continue
    k = p['kind']; pos, ao, cav, tone, v0, N = H['pos'][m], H['ao'][m], H['cav'][m], H['tone'][m], H['aux'][m], H['nrm'][m]; x, y, z = pos.T; front = N[:, 2] > 0; torso = np.abs(v0[:, 0]) < J['armL'][1][0] + .01
    if k in ('blouse', 'shirt', 'polo', 'jacket'): ao = .48 + .52 * ao; H['ao'][m] = ao          # arms move; what they shaded at rest must not stay
    if k == 'skin': c, r = paint.skin(who, h, H, m)
    elif k == 'eye': c, r = paint.eyes(who, None, H, m)
    elif k == 'hair':
        if who == 'goh': a = np.clip(.45 + .17 * tone + .28 * fbm(pos, 22), 0, 1); ha, hb = variants.get('hair', (rgb(62, 58, 57), rgb(160, 155, 150))); c = mix(ha, hb, a ** 1.5); c = mix(c, hb * .95, .35 * paint.smooth01((bump(np.abs(x) - .065, .022)) * (z > h.c[2] - .02)))
        else: c = np.tile(rgb(30, 26, 25), (len(pos), 1)) * (1 + .35 * tone)[:, None]
        paint.shade(c, ao, cav * .6, 1); r = np.full(len(c), .80 if who != 'rajan' else .60)
    elif k == 'blouse':
        c = np.tile(col('blouse', rgb(74, 126, 124)), (len(pos), 1)); u = np.where(torso, v0[:, 0], np.hypot(v0[:, 0], v0[:, 1])) ; w = np.where(torso, v0[:, 1], v0[:, 2]); s = .046        # a small scattered leaf print
        gx, gy = np.floor(u / s), np.floor(w / s + .5 * (np.floor(u / s) % 2)); fx = (u / s - gx - .5) * s; fy = (w / s + .5 * (gx % 2) - gy - .5) * s; hs = np.sin(gx * 12.99 + gy * 78.2) * 43758.5; an = (hs - np.floor(hs)) * 6.28
        for j in range(3): aa = an + j * 2.1; px, py = fx - .0062 * np.cos(aa), fy - .0062 * np.sin(aa); lx, ly = px * np.cos(aa) + py * np.sin(aa), -px * np.sin(aa) + py * np.cos(aa); c = mix(c, col('leafa', rgb(160, 190, 178)) if j < 2 else col('leafb', rgb(44, 88, 92)), .75 * paint.smooth01((1 - np.hypot(lx / .0062, ly / .0026)) / .35))
        c *= (1 + .03 * fbm(pos, 14) + .025 * noise(pos, 420))[:, None]; pl = torso * (v0[:, 2] > b.J['chest'][1][2]); c = mix(c, c * .62, pl * line(v0[:, 0] - .016, .0011)); c = mix(c, c * 1.12, .5 * pl * line(v0[:, 0] - .0185, .0014)); 
        for by in np.arange(nk[1] - .075, hipy - .02, -.078): c = mix(c, col('button', rgb(214, 208, 190)), pl * paint.smooth01((.0062 - np.hypot(v0[:, 0], v0[:, 1] - by)) / .0014)); c = mix(c, c * .6, .7 * pl * line(np.hypot(v0[:, 0], v0[:, 1] - by) - .0070, .0011))
        paint.shade(c, ao, cav); r = np.full(len(c), .86)
    elif k == 'shirt':
        base = col('shirt', rgb(116, 134, 148)); c = paint.cloth(H, m, base, seed=2); sh = J['armL'][1][1]; wet = paint.smooth01((y - (sh - .085) + .06 * fbm(pos * [1, .35, 1], 11) + .012 * noise(pos, 60)) / .085); wet = np.maximum(wet, .7 * paint.smooth01((noise(pos + 5, 85) - .66) / .1) * paint.smooth01((y - sh + .17) / .12)); c = mix(c, c * rgb(150, 160, 170) * 1.02, wet); r = .88 - .36 * wet
        pl = torso * (v0[:, 2] > b.J['chest'][1][2]); vx, vy = v0[:, 0], v0[:, 1]; c = mix(c, c * .66, pl * (line(vx - .018, .0012) + .5 * line(vx + .014, .0008)))
        for by in np.arange(nk[1] - .06, hipy - .05, -.088): c = mix(c, col('shirtb', rgb(66, 74, 84)), pl * paint.smooth01((.0056 - np.hypot(vx, vy - by)) / .0014))
        px, py = vx - .082, vy - (sh - .125); box = np.maximum(np.abs(px) - .052, np.abs(py) - .058); c = mix(c, c * .64, pl * line(box, .0014)); c = mix(c, c * 1.09, pl * .6 * (box < -.002)); c = mix(c, c * .66, pl * (np.abs(px) < .052) * line(py - .040, .0013)); c = mix(c, rgb(34, 44, 88), pl * (np.abs(px + .022) < .0035) * (py > .044) * (py < .080))
    elif k == 'polo':
        c = paint.cloth(H, m, col('polo', rgb(222, 218, 206)), seed=4, weave=.02); pl = torso * (v0[:, 2] > b.J['chest'][1][2]); vx, vy = v0[:, 0], v0[:, 1]; low = nk[1] - .155; pm = pl * (vy > low); c = mix(c, c * .80, pm * line(np.abs(vx) - .0155, .0012)); c = mix(c, c * .8, pl * (np.abs(vx) < .0155) * line(vy - low, .0014))
        for by in (nk[1] - .075, nk[1] - .12): c = mix(c, col('polob', rgb(150, 146, 136)), pl * paint.smooth01((.0055 - np.hypot(vx, vy - by)) / .0014))
        c = mix(c, col('polod', rgb(196, 186, 160)), .25 * paint.smooth01(.2 + fbm(pos, 6))); r = np.full(len(c), .88)
    elif k == 'jacket':
        c = paint.cloth(H, m, col('jacket', rgb(206, 148, 48)), seed=6, weave=.012, fold=1.25); pl = torso * (v0[:, 2] > b.J['chest'][1][2]); vx, vy = v0[:, 0], v0[:, 1]; c = mix(c, c * .55, pl * line(vx - .0, .0022)); c = mix(c, c * .74, pl * line(np.abs(vx) - .026, .0011))
        yk = J['armL'][1][1] - .075; c = mix(c, c * .74, torso * line(vy - yk, .0013))
        for s in (-1, 1): px, py = s * vx - .098, vy - (hipy + .055); c = mix(c, c * .62, pl * (np.abs(px) < .050) * line(py - .22 * px, .0018)); c = mix(c, c * 1.10, pl * .6 * (np.abs(px) < .050) * line(py - .22 * px + .008, .0065))
        dr = paint.smooth01((noise(pos + 9, 170) - .66) / .08) * paint.smooth01((y - hipy - .1) / .25); c = mix(c, c * .84, .6 * dr); r = .55 + .10 * fbm(pos, 25) - .15 * dr
    elif k in ('trousers', 'bermudas', 'pants'):
        base = dict(goh=rgb(58, 58, 68), rajan=rgb(62, 62, 66), sim=rgb(150, 132, 100), nurul=rgb(48, 54, 74))[who]; base = col(k, base); c = paint.cloth(H, m, base, seed=8, weave=.05 if who == 'nurul' else .03, fold=1.2); ax = np.abs(v0[:, 0]); side = line(v0[:, 2] - (b.J['shinL'][1][2] + b.J['thighL'][1][2]) / 2, .0013) * (np.abs(N[:, 0]) > .5); c = mix(c, c * .70, side)
        if who == 'sim': f_ = v0[:, 2] > .03; c = mix(c, c * .7, f_ * line((v0[:, 1] - hipy - .02) + 1.1 * (ax - .13), .0014) * (ax > .09))
        lo_ = v0[:, 1].min(); c = mix(c, c * .78, line(v0[:, 1] - lo_ - .022, .0012)); r = np.full(len(c), .9)
    elif k == 'collar': c = paint.cloth(H, m, dict(goh=rgb(78, 132, 129), rajan=rgb(98, 114, 128), sim=rgb(220, 216, 204))[who] if not variants.V else col('collar', None), seed=1); r = np.full(len(c), .87)
    elif k == 'tudung': c = paint.cloth(H, m, col('tudung', rgb(226, 212, 186)), seed=3, weave=.02, fold=1.3); r = np.full(len(c), .9)
    elif k == 'cap': c = paint.cloth(H, m, col('cap', rgb(84, 92, 106)), seed=5, weave=.05); an = np.arctan2(x, z - h.c[2]); sm = np.abs((an / (np.pi / 3) + .5) % 1 - .5) * np.pi / 3 * np.hypot(x, z - h.c[2]); c = mix(c, c * .72, line(sm, .0011) * (y > h.eye[1] + .05)); c = mix(c, col('capd', rgb(126, 128, 130)), .35 * paint.smooth01(fbm(pos, 12))); r = np.full(len(c), .92)
    elif k == 'shoe':
        zt = (z - z.min()) / (z.max() - z.min()); sole = paint.smooth01((.012 - y) / .003)
        if who == 'goh': up = col('shoe', rgb(48, 40, 40)); ins = paint.smooth01((zt - .16) / .03) * paint.smooth01((.66 - zt) / .04) * paint.smooth01((y - (.036 + .02 * np.abs(zt - .40))) / .004); c = mix(np.tile(up, (len(pos), 1)), rgb(192, 152, 124), ins); c = mix(c, up * .7, line(ins - .5, .25)); c = mix(c, rgb(34, 30, 30), sole)
        elif who == 'rajan': c = mix(np.tile(col('shoe', rgb(52, 46, 42)), (len(pos), 1)), rgb(26, 24, 24), sole); c = mix(c, c * .6, line(zt - .72, .008) * (y > .02)); c = mix(c, rgb(120, 112, 100), .8 * (np.abs(((zt - .45) * 12) % 1 - .5) < .16) * (zt > .42) * (zt < .68) * (np.abs(x - np.sign(x.mean()) * np.abs(x).mean()) < .016) * (y > .045)); c = mix(c, rgb(110, 98, 84), .30 * paint.smooth01((.03 - y) / .03) * (1 - sole))
        else: c = mix(np.tile(col('shoe', rgb(206, 204, 200)), (len(pos), 1)), rgb(232, 230, 224), paint.smooth01((.022 - y) / .002)); c = mix(c, c * .72, line(y - .023, .0016)); c = mix(c, rgb(148, 150, 156), .9 * (np.abs(((zt - .45) * 11) % 1 - .5) < .18) * (zt > .40) * (zt < .70) * (np.abs(x - np.sign(x.mean()) * np.abs(x).mean()) < .016) * (y > .04)); c = mix(c, rgb(170, 160, 146), .35 * paint.smooth01((.02 - y) / .02))
        paint.shade(c, ao, cav); r = np.full(len(c), .75)
    elif k == 'tag':
        from PIL import ImageDraw, ImageFont, ImageFilter
        FD = '/usr/share/fonts/truetype/liberation/Liberation'; im = Image.new('L', (660, 400), 226); d = ImageDraw.Draw(im); num = dict(goh='44-1907', rajan='44-1613', sim='44-1004', nurul='44-0711')[who]; num = variants.get('tag', num); d.text((330, 235), num, font=ImageFont.truetype(FD + 'Sans-Bold.ttf', 148), fill=34, anchor='mm'); d.line([(50, 118), (610, 118)], fill=80, width=6); d.text((52, 62), 'BLK 44', font=ImageFont.truetype(FD + 'Sans-Bold.ttf', 58), fill=62, anchor='lm'); d.line([(50, 350), (610, 350)], fill=130, width=4); d.line([(292, 26), (372, 34)], fill=70, width=9); d.ellipse([284, 18, 300, 34], fill=60)
        g_ = np.asarray(im.filter(ImageFilter.GaussianBlur(2)), float) / 255; u_, v_, bk = v0[:, 0].clip(0, 1), v0[:, 1].clip(0, 1), v0[:, 2]; t_ = g_[(v_ * 399).astype(int), (u_ * 659).astype(int)]; t_ = np.where(bk > .5, .80, t_); c = t_[:, None] * np.array([1.0, .985, .93]) * (1 + .03 * fbm(pos, 60))[:, None]; c = mix(c, rgb(176, 158, 120), .30 * paint.smooth01((np.maximum(np.abs(u_ - .5), np.abs(v_ - .5)) - .40) / .1) + .25 * paint.smooth01(fbm(pos + 4, 50))); c *= (.55 + .45 * np.clip(ao, 0, 1))[:, None]; r = np.full(len(c), .9)
    elif k in ('sole', 'strap'): c = paint.cloth(H, m, rgb(82, 58, 42) if k == 'strap' else rgb(52, 42, 36), seed=9); r = np.full(len(c), .7)
    if k == 'skin' and p.get('head') and who == 'sim':          # what hair he has left, cropped close under the cap
        hl = parts.hairline(who, h, pos); a = paint.smooth01((hl + .006) / .016) * (np.linalg.norm(pos - [0, h.eye[1], h.c[2]], axis=1) > .05); c = mix(c, variants.get('scalp', rgb(158, 154, 148)) * (np.clip(ao, 0, 1) * .5 + .5)[:, None], a * np.clip(.72 + .5 * noise(pos, 480), 0, 1))
    if k == 'skin' and p.get('head') and who in ('goh', 'rajan'): hl = parts.hairline(who, h, pos); c = mix(c, variants.get('root', rgb(60, 52, 48) if who == 'goh' else rgb(34, 26, 22)), .75 * paint.smooth01((hl + .007) / .009))
    C[m] = c; R[m] = r
mask = H['part'] >= 0; put = lambda a, n: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8')[::-1]).save(f'{OUT}/{n}', quality=86, method=6)
os.makedirs(OUT, exist_ok=True); put(paint.np.clip(spread(np.clip(C, 0, 1), mask, 8), 0, 1), f'people_{variants.name(who)}.webp'); put(spread(tn, mask, 6) * .5 + .5, f'people_{variants.name(who)}_n.webp'); r3 = spread(np.repeat(R[..., None], 3, 2), mask, 6); im = Image.fromarray((np.clip(r3, 0, 1) * 255).astype('uint8')[::-1]).resize((RES // 2, RES // 2), Image.LANCZOS); im.save(f'{OUT}/people_{variants.name(who)}_r.webp', quality=80, method=6)

# ---- one interleaved-free binary: header json, then arrays
V, N_, U, W, F, o = [], [], [], [], [], 0
for p in P:
    p['n'] = vnorm(p['v'], p['f']) if 'n' not in p else p['n']; f = np.array(p['f']); uv = p['uv'].reshape(-1, 3, 2); key = {}; fi = np.zeros_like(f)
    for a in range(len(f)):
        for c in range(3):
            kk = (f[a, c], round(float(uv[a, c, 0]), 5), round(float(uv[a, c, 1]), 5))
            if kk not in key: key[kk] = len(key) + o; V.append(p['v'][f[a, c]]); N_.append(p['n'][f[a, c]]); U.append(uv[a, c]); W.append(p['w'][f[a, c]])
            fi[a, c] = key[kk]
    F.append(fi); o += len(key)
V, N_, U, W, F = map(np.array, (V, N_, U, W, np.concatenate(F))); idx = np.argsort(-W, 1)[:, :4]; ww = np.take_along_axis(W, idx, 1); ww /= ww.sum(1, keepdims=True); wq = np.round(ww * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
lo_, hi_ = V.min(0), V.max(0)
arr = [('position', ((V - lo_) / (hi_ - lo_) * 65535).round().astype('<u2'), 3), ('normal', (N_ * 127).round().astype('i1'), 3), ('uv', (np.clip(U, 0, 1) * 65535).round().astype('<u2'), 2), ('skinIndex', idx.astype('u1'), 4), ('skinWeight', wq.astype('u1'), 4), ('index', F.astype('<u2').ravel(), 1)]
buf = b''; hd_ = dict(who=who, verts=len(V), tris=len(F), lo=lo_.tolist(), hi=hi_.tolist(), bones=[[n, -1 if J[n][0] is None else BI[J[n][0]], *np.round(J[n][1], 5).tolist()] for n in mh.BONES], arrays=[])
for n, a, k in arr:
    buf += b'\0' * (-len(buf) % 4); hd_['arrays'].append([n, a.dtype.str[1:], len(buf), int(a.size)]); buf += a.tobytes()
j = json.dumps(hd_, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 4) % 4); open(f'{OUT}/people_{variants.name(who)}.bin', 'wb').write(struct.pack('<I', len(j)) + j + buf); log('verts', len(V), 'tris', len(F), 'bin', (len(buf) + len(j)) // 1024, 'K')
