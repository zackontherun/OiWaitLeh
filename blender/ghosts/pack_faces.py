"""Frames -> painted sheets for the close shots, and the small atlas for the door glass. usage: pack_faces.py [sheet names]"""
from lib import *; from PIL import Image
sys.path.insert(0, '/home/user/htl/game/blender'); from set_pack import kuwahara, enc, gauss, strokes
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/'); FW, FH = 405, 720
def frame(n, gain=1., low=None, haze=0., size=(FW, FH)):
    p = f'{WORK}/{n}.exr'
    if not os.path.exists(p): print('missing', n); return None
    a = read(p)[..., :3] * gain; a = enc(np.clip(a / 1.0, 0, 1)); im = np.stack([np.asarray(Image.fromarray(a[..., k].astype('f')).resize(size, Image.LANCZOS)) for k in range(3)], -1)
    im = np.clip((im - haze * (.4 + .6 * smooth(im.mean(2, keepdims=True), 0, .3))) * (1 + 3.2 * haze), 0, 1)
    im = im * .45 + kuwahara(im, 2.1) * .55; L = im.mean(2); s = strokes(L); im = im * (1 + .022 * s[..., None] * np.clip(L * 5, 0, 1)[..., None]); d = L - gauss(L, 9); im = np.clip(im + .35 * np.clip(d, -.12, .12)[..., None], 0, 1)
    h, w = im.shape[:2]; Y, X = np.mgrid[0:h, 0:w]; x, y = (X + .5) / w, (Y + .5) / h; m = smooth(np.minimum(x, 1 - x), 0, .13) * smooth(np.minimum(y, 1 - y), 0, .09)
    if low: m = m * (1 - smooth(y, *low))
    return im * m[..., None]
S = {'pontianak': (4, [('pa_0', 1.3), ('pa_1', 1.4), ('pa_2', 1.7), ('pa_3', 1.5), ('pa_4', 1.3), ('pa_5', 1.3), ('pa_6', 1.0), ('pa_7', 1.0)]), 'tall': (4, [(f'pt_{i}', 1.05) for i in range(8)]), 'above': (2, [('pu_0', 1.3), ('pu_1', 1.2), ('pu_2', 1.2), ('pu_3', 1.2)])}
for w in ('goh', 'rajan', 'sim', 'nurul'): g = 1.35 if w == 'rajan' else 1.12; S[w] = (3, [(f'n_{w}_wrong', g, (.66, .82)), (f'n_{w}_lunge', g, (.84, .98)), (f'n_{w}_last', g), (f'n_{w}_press', g * (1.9 if w == 'rajan' else 1.4), (.62, .84), .11), (f'n_{w}_press2', g * (2.1 if w == 'rajan' else 1.4), (.68, .90), .15)])
def sheet(k):
    c, fr = S[k]; r = (len(fr) + c - 1) // c; A = np.zeros((FH * r, FW * c, 3))
    for i, f in enumerate(fr):
        q = frame(*f)
        if q is not None: y, x = i // c * FH, i % c * FW; A[y:y + FH, x:x + FW] = q
    im = Image.fromarray((np.clip(A + np.random.default_rng(1).uniform(-.5, .5, A.shape) / 255, 0, 1) * 255 + .5).astype('uint8')); im.save(f'{OUT}ghosts_{k}.webp', quality=88, method=6); im.resize((im.width // 2, im.height // 2)).save(f'{WORK}/sheet_{k}.png'); print(k, im.size, os.path.getsize(f'{OUT}ghosts_{k}.webp') // 1024, 'K')
CLOTH = dict(goh=(.20, .36, .35), rajan=(.26, .31, .36), sim=(.52, .51, .47), nurul=(.52, .36, .12), pont=(.62, .61, .57))
def glass():                                                # somebody standing close behind the glass, head to waist. 500 px a metre; eyes .20 m from the top, 1.07 m in all
    w, h, S = 150, 535, 500; A = np.zeros((h * 5, w * 3, 4)); Y, X = np.mgrid[0:h, 0:w]; x = (X + .5) / S - w / S / 2; y = .20 - (Y + .5) / S                       # metres from between the eyes
    # frame, gain, frame height in metres, where the eyes sit in it (0..1 from the top)
    rows = [[(f'n_{q}_stare', 4.0 if q in ('rajan', 'sim') else 2.8, .379, .42), (f'n_{q}_wrong', 2.4 if q == 'rajan' else 1.7, .318, .44), (f'n_{q}_press', 2.2 if q == 'rajan' else 1.8, .38, .38)] for q in ('goh', 'rajan', 'sim', 'nurul')] + [[('pa_1', 2.2, .55, .34), ('pa_3', 2.4, .296, .32), ('pa_4', 1.8, .238, .27)]]
    for r, row in enumerate(rows):
        who = ('goh', 'rajan', 'sim', 'nurul', 'pont')[r]
        for c, (f, g, fh, ey) in enumerate(row):
            H = int(fh * S); W_ = int(fh * .5625 * S); im = frame(f, g, size=(W_, H), haze=.10 if c == 2 and r < 4 else 0)
            if im is None: continue
            L = im.mean(2); m = smooth(gauss((L > .035).astype(float), 2.2), .25, .6); Yh, Xh = np.mgrid[0:H, 0:W_]; hy = (ey - (Yh + .5) / H) * fh; hx = ((Xh + .5) / W_ - .5) * fh * .5625; el = lambda a, b, y0: smooth(1.06 - np.hypot(hx / a, (hy - y0) / b), 0, .14); m = np.maximum(m, el(.064, .100, -.015)) if c < 2 else el(.082, .135, .0)
            if who == 'pont': m = np.maximum(el(.098, .135, .0), smooth(.098 - np.abs(hx), 0, .008) * (hy < 0))
            im = np.maximum(im, .012)
            q = np.zeros((h, w, 4)); oy, ox = int(.20 * S - ey * H), (w - W_) // 2; ys, xs = max(0, oy), max(0, ox); ye, xe = min(h, oy + H), min(w, ox + W_); q[ys:ye, xs:xe, :3] = im[ys - oy:ye - oy, xs - ox:xe - ox]; q[ys:ye, xs:xe, 3] = m[ys - oy:ye - oy, xs - ox:xe - ox]
            top = -.148 - .62 * np.maximum(np.abs(x) - .045, 0) ** 1.25; t = smooth(top - y, 0, .012); P = np.stack([x, y, x * 0 + r * 3.], -1); fold = snoise(P * [2.2, .7, 1], 16, seed=r); cl = np.array(CLOTH[who])[None, None] * (.55 + .30 * fold + .25 * smooth(x, -.12, .10))[..., None] * (.25 + .75 * smooth(y, -.75, -.18))[..., None]
            if who == 'pont': hs = snoise(P * [6., .25, 1], 40, seed=9); hair = smooth(np.abs(x) + .012 * hs, .115, .085); cl = cl * (1 - hair[..., None]) + np.array([.022, .021, .022]) * (1 + .8 * np.clip(hs, 0, 1))[..., None] * hair[..., None]
            q[..., :3] = q[..., :3] * (1 - t[..., None]) + np.clip(cl, 0, 1) * .62 * t[..., None]; q[..., 3] = np.maximum(q[..., 3], t); A[r * h:(r + 1) * h, c * w:(c + 1) * w] = q
    im = Image.fromarray((np.clip(A, 0, 1) * 255 + .5).astype('uint8')); im.save(OUT + 'ghosts_glass.webp', quality=86, method=6, exact=True); bg = Image.new('RGB', im.size, (150, 170, 165)); bg.paste(im, (0, 0), im); bg.save(WORK + '/sheet_glass.png'); print('glass', im.size, os.path.getsize(OUT + 'ghosts_glass.webp') // 1024, 'K')
if __name__ == '__main__':
    for k in sys.argv[1:] or [*S, 'glass']: glass() if k == 'glass' else sheet(k)
