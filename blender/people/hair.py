"""Hair as thin cards that carry drawn strands. One small atlas for everybody, tinted per card."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from cloth import smooth01
TW, TH, SS = 128, 256, 4
def atlas(path):
    r = np.random.default_rng(12); out = Image.new('RGBA', (TW * 8, TH * 2))
    def tile(col, row, strands):
        """strands: list of (pts (n,2) in 0..1, width px, light array or value). Later ones lie on top"""
        w, h = TW * SS, TH * SS; L = Image.new('L', (w, h), 90); A = Image.new('L', (w, h), 0); dl, da = ImageDraw.Draw(L), ImageDraw.Draw(A)
        for pts, wd, lu in strands:
            p = np.asarray(pts) * [w, h]; n = len(p); lu = np.broadcast_to(lu, n); t = np.linspace(0, 1, n)
            for i in range(n - 1):
                k = max(1, int(round(wd * SS * (1 - .75 * t[i] ** 3)))); xy = [tuple(p[i]), tuple(p[i + 1])]; dl.line(xy, fill=int(np.clip(lu[i], 0, 1) * 255), width=k); da.line(xy, fill=255, width=k)
        a = np.asarray(A.resize((TW, TH), Image.BOX), float); l = np.asarray(L.resize((TW, TH), Image.BOX), float); im = Image.fromarray(np.dstack([l, l, l, a]).astype('uint8')); out.paste(im, (col * TW, row * TH))
    def straight(n, spread, curve, taper=.9, wd=(.8, 1.5), start=.08):
        S = []
        for i in range(n):
            x = r.uniform(.5 - spread, .5 + spread); L = r.uniform(.72, .97) if r.random() < .8 else r.uniform(.4, .7); t = np.linspace(0, 1, 22); c = r.normal(0, curve); f = r.uniform(1, 2.6); a = r.uniform(0, 6.3); px = .5 + (x - .5) * (1 - (1 - taper) * t) + c * t ** 2 * .5 + .010 * np.sin(f * 6.3 * t + a) + (.5 - .5 * np.cos(t * 3)) * curve * .4; e = .52 + .22 * r.normal() + .20 * np.exp(-((t - .35 - r.normal(0, .05)) / .14) ** 2); S.append((np.c_[np.clip(px, .02, .98), start * r.random() + t * L], r.uniform(*wd), np.clip(e, .14, 1)))
        return S
    def curl(n, amp, freq, frizz, loose=.05):
        S = []; ph = r.uniform(0, 6.3)
        for i in range(n):
            t = np.linspace(0, 1, 90); L = r.uniform(.70, .96); o = r.normal(0, .22); am = amp * (1 + r.normal(0, .16)) * (.45 + .75 * np.sin(np.pi * np.clip(t * .9 + .12, 0, 1))); th = 2 * np.pi * freq * t + ph + o + .5 * np.sin(t * 5 + ph); x = .5 + am * np.cos(th) + r.normal(0, loose) * t; y = .03 + t * L * .92 + .050 * np.sin(th); z = np.sin(th)
            if r.random() < frizz: x = x + np.cumsum(r.normal(0, .010, 90)); y = y + np.cumsum(r.normal(0, .004, 90))
            lu = .40 + .24 * z + .26 * np.exp(-((np.cos(th) + .25) / .32) ** 2) * (z > 0) + r.normal(0, .07); S.append((np.c_[np.clip(x, .02, .98), np.clip(y, .01, .99)], r.uniform(.7, 1.3), np.clip(lu, .10, 1), z.mean()))
        r.shuffle(S); return [s[:3] for s in S]
    for c, (n, s, cu) in enumerate(((95, .40, .05), (80, .40, .12), (46, .36, .12), (18, .34, .20))): tile(c, 0, straight(n, s, cu))
    for c, (n, a, f, z) in enumerate(((42, .30, 2.3, .12), (36, .25, 3.1, .15), (26, .33, 1.8, .25), (12, .30, 2.6, .8))): tile(4 + c, 0, curl(n, a, f, z))
    def fan(n, wd, sp, cv, lo=.5):
        S = []
        for i in range(n): x = r.uniform(.12, .88); t = np.linspace(0, 1, 12); L = r.uniform(lo, .95); c = r.normal(0, cv); S.append((np.c_[np.clip(x + (x - .5) * sp * t + c * t ** 2, .01, .99), .02 + t * L], r.uniform(*wd), np.clip(.55 + .2 * r.normal() + .15 * t, .2, 1)))
        return S
    tile(0, 1, fan(15, (2.6, 4.0), .2, .14)); tile(1, 1, fan(34, (2.0, 3.6), .1, .10, .6))
    S = []
    for i in range(13): x = .07 + .86 * i / 12 + r.normal(0, .012); t = np.linspace(0, 1, 12); L = r.uniform(.65, .95); S.append((np.c_[np.clip(x + (x - .5) * .25 * t + r.normal(0, .03) * t, .01, .99), .02 + L * t], 4.2, .3))
    tile(2, 1, S); tile(3, 1, straight(30, .42, .22, .8, (.7, 1.2))); [tile(4 + c, 1, curl(*a)) for c, a in enumerate(((34, .34, 1.5, .2), (30, .22, 3.8, .2)))]
    S = []
    for i in range(5): t = np.linspace(0, 1, 60); a = r.uniform(0, 6.3); S.append((np.c_[np.clip(.5 + r.uniform(-.3, .3) + .14 * np.sin(t * r.uniform(3, 7) + a), .02, .98), .02 + t * r.uniform(.6, .95)], 1.0, .6))
    tile(6, 1, S); tile(7, 1, straight(60, .40, .30)); 
    im = np.asarray(out).copy(); a = im[..., 3]; g = np.asarray(Image.fromarray(im[..., 0]).filter(ImageFilter.GaussianBlur(3)));                  # colour runs under the edge, so mip levels do not go black
    k = np.asarray(Image.fromarray(a).filter(ImageFilter.GaussianBlur(4)), float) + 1; p = np.asarray(Image.fromarray((im[..., 0].astype(float) * a / 255).astype('uint8')).filter(ImageFilter.GaussianBlur(4)), float) * 255 / k; im[..., :3] = np.where(a[..., None] > 40, im[..., :3], np.clip(p, 30, 255)[..., None]); Image.fromarray(im).save(path, quality=88, method=6, exact=True); return path
class Cards:
    def __init__(s): s.v, s.n, s.uv, s.c, s.f, s.root, s.k = [], [], [], [], [], [], 0
    def add(s, path, nrm, wid, tile, tint, root, side=None, flip=False, dark=(.45, 1.0), normal=None):
        """path (m,3); nrm (m,3) out of the head; wid (m,); tile (col,row). normal: what the light should see"""
        path = np.asarray(path); m = len(path); T = np.gradient(path, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; S = np.cross(nrm, T) if side is None else np.broadcast_to(side, (m, 3)); S = S / (np.linalg.norm(S, axis=1, keepdims=True) + 1e-9); u0, u1 = (tile[0] + (.02, .98)[flip]) / 8, (tile[0] + (.98, .02)[flip]) / 8
        for i in range(m):
            t = i / (m - 1); L = dark[0] + (dark[1] - dark[0]) * smooth01(t * 1.6)
            for q, u in ((-1, u0), (1, u1)): s.v.append(path[i] + S[i] * wid[i] * q / 2); ln = (nrm[i] if normal is None else normal) + S[i] * .30 * q; s.n.append(ln / np.linalg.norm(ln)); s.uv.append((u, 1 - (tile[1] + .01 + .98 * t) / 2)); s.c.append(np.clip(np.asarray(tint) * L, 0, 1)); s.root.append(root)
        for i in range(m - 1): a = s.k + 2 * i; s.f += [[a, a + 1, a + 3], [a, a + 3, a + 2]]
        s.k += 2 * m
    def arrays(s): return dict(v=np.array(s.v), n=np.array(s.n), uv=np.array(s.uv), c=np.array(s.c), f=np.array(s.f, int), root=np.array(s.root))
