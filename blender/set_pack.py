# EXR -> painted -> webp. A generalised Kuwahara brush plus strokes that follow the edges, done here once so the phone does not have to.
#   python set_pack.py name...      (no names: everything that exists)
import bpy, sys, os, numpy as np
from PIL import Image
ART = os.environ.get('ART', '/home/user/htl/art'); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/set/')
def load(p):
    im = bpy.data.images.load(p); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return np.maximum(a.reshape(h, w, 4)[::-1, :, :3], 0)
enc = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.power(np.maximum(x, 1e-9), 1 / 2.4) - .055)
def gauss(a, s):
    r = max(1, int(s * 2.6)); k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
    for ax in (0, 1):
        p = np.pad(a, [(r, r) if i == ax else (0, 0) for i in range(a.ndim)], mode='edge'); o = np.zeros_like(a)
        for i, w in enumerate(k): o += w * np.take(p, range(i, i + a.shape[ax]), axis=ax)
        a = o
    return a
def shift(a, dx, dy):
    r = 8; p = np.pad(a, [(r, r), (r, r)] + [(0, 0)] * (a.ndim - 2), mode='edge'); x0, y0 = int(np.floor(dx)), int(np.floor(dy)); fx, fy = dx - x0, dy - y0; h, w = a.shape[:2]
    g = lambda X, Y: p[r + Y:r + Y + h, r + X:r + X + w]
    return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy
def kuwahara(a, r):
    m = gauss(a, r * .52); v = np.maximum(gauss(a * a, r * .52) - m * m, 0).sum(2, keepdims=True); num = 0; den = 0
    for k in range(8):
        t = k * np.pi / 4; dx, dy = np.cos(t) * r * .95, np.sin(t) * r * .95; mm, vv = shift(m, dx, dy), shift(v, dx, dy); w = 1 / (1 + (vv * 2600) ** 1.6) + 1e-4; num = num + mm * w; den = den + w
    return num / den
def strokes(lum, seed=3, n=9):                             # noise dragged along the edges: brush marks
    gy, gx = np.gradient(gauss(lum, 1.2)); J = [gauss(q, 4.0) for q in (gx * gx, gx * gy, gy * gy)]; th = .5 * np.arctan2(2 * J[1], J[0] - J[2]) + np.pi / 2; dx, dy = np.cos(th), np.sin(th)
    h, w = lum.shape; z = gauss(np.random.default_rng(seed).normal(size=(h, w)), .8); Y, X = np.mgrid[0:h, 0:w].astype(np.float32); acc = z.copy()
    for s in (1, -1):
        px, py = X.copy(), Y.copy()
        for i in range(n): ix, iy = np.clip(px, 0, w - 1).astype(int), np.clip(py, 0, h - 1).astype(int); px += s * dx[iy, ix]; py += s * dy[iy, ix]; acc += z[np.clip(py, 0, h - 1).astype(int), np.clip(px, 0, w - 1).astype(int)]
    acc -= gauss(acc, 14); coh = np.sqrt((J[0] - J[2]) ** 2 + 4 * J[1] ** 2) / (J[0] + J[2] + 2e-5); return acc / acc.std() * (.25 + .75 * np.clip(coh, 0, 1))
# out name: (exr, scale, brush radius, brush strength, stroke strength, quality)
JOB = {}
for s in (19, 16, 13, 10, 7, 4):
    for k, sc in (('T', .8), ('R', 1.4), ('W', 1.6)): JOB[f'l{s}_{k}'] = (f'land{s}_{k}', sc, 2.6, .72, .026, 90)
    JOB[f'l{s}_C'] = (f'land{s}_C', .5, 1.6, .8, .02, 84)
JOB.update({'l_S': ('land19_S', 1.4, 2.6, .8, .026, 88), 'l7_S': ('land7_S', 1.4, 2.6, .8, .026, 88), 'l_N': ('land19_N', .3, 2.6, .85, .026, 86), 'l_wet': ('wet', 1, 0, 0, 0, 60), 'cab_K': ('cab_K', 1.2, 2.8, .75, .024, 90), 'cab_S': ('cab_S', .15, 3, .9, .02, 84), 'title': ('title_A', 1.2, 2.6, .75, .024, 90),
            'level1_V': ('level1_V', 1.4, 2.6, .8, .026, 90), 'level1_C': ('level1_C', .5, 3, .9, .02, 80), 'front_A': ('front_A', 1.2, 2.6, .8, .026, 90), 'front_B': ('front_B', 1.2, 2.6, .8, .026, 90), 'panel_K': ('panel_K', 1, 1.6, .5, .010, 92), 'panel_L': ('panel_L', 1.6, 1.4, .4, 0, 84)})
# local contrast (wear, seams, stains) and places that must stay crisp: tangent boxes x0 x1 y0 y1
CLEAR = {'cab_K': .55, 'level1_V': .30, 'front_A': .35, 'front_B': .30, 'panel_K': .45, 'title': .20, 'l_S': .25}
FR = {'cab_K': (.34, -.44, .46), 'title': (.34, -.52, .50), 'front_A': (.40, -.50, .50), 'front_B': (.40, -.50, .50), 'land': (.112, -.252, .126), 'level1_V': (.20, -.29, .24)}
KEEP = {'cab_K': [(-.174, -.105, .028, .106), (.112, .170, .040, .100), (-.17, .17, .126, .174)], 'front_A': [(-.20, .23, -.02, .24)], 'front_B': [(-.20, .23, -.02, .24)], 'level1_V': [(-.17, -.03, -.07, .03)], 'title': [(-.06, .06, -.31, .12)]}
for s in (19, 16, 13, 10, 7, 4): KEEP[f'l{s}_T'] = [(-.112, -.055, -.23, -.09), (-.018, .022, -.20, .078)]; KEEP[f'l{s}_R'] = KEEP[f'l{s}_W'] = [(-.018, .080, -.20, .078)]; FR[f'l{s}_T'] = FR[f'l{s}_R'] = FR[f'l{s}_W'] = FR['land']
def keep(n, h, w):
    m = np.zeros((h, w), np.float32)
    if n in KEEP:
        tx, yb, yt = FR[n]
        for x0, x1, y0, y1 in KEEP[n]: m[int((yt - y1) / (yt - yb) * h):int((yt - y0) / (yt - yb) * h), int((x0 + tx) / (2 * tx) * w):int((x1 + tx) / (2 * tx) * w)] = 1
        m = gauss(m, 4)
    return m[..., None]
def wear(a):                                               # key scratches and a dent on the steel that faces us, drawn after the brush so they stay hair thin
    h, w = a.shape[:2]; tx, yb, yt = FR['cab_K']; Y, X = np.mgrid[0:h, 0:w]; x = ((X + .5) / w * 2 - 1) * tx * 5.93; y = 1.42 + (yt - (Y + .5) / h * (yt - yb)) * 5.93
    px = w / (2 * tx * 5.93); n = int(2.1 * px); q = np.asarray(Image.open(ART + '/tex/scratch.png').convert('L').resize((n, n), Image.LANCZOS), np.float32) / 255; k = np.zeros((h, w), np.float32)
    x0 = int((-1.05 / 5.93 + tx) / (2 * tx) * w); y0 = int((yt - (1.72 - 1.42) / 5.93) / (yt - yb) * h); k[y0:y0 + n, x0:x0 + n] = q[:max(0, h - y0)]
    m = (np.abs(x) < 1.03) & (y > .12) & (y < 1.62) & ~((np.abs(np.abs(x) - .265) < .098) & (y > .84)); k = np.minimum(k, .55) * m
    d2 = (x - .80) ** 2 + (y - .60) ** 2; dent = np.exp(-d2 / .0040) * (.60 - y) / .06
    return np.clip(a * (1 + 1.1 * k + .30 * dent)[..., None] + .05 * k[..., None], 0, 1)
if __name__ == '__main__':
    names = sys.argv[1:] or list(JOB); os.makedirs(OUT, exist_ok=True)
    for n in names:
        src, sc, r, ks, ss, q = JOB[n]; p = f'{ART}/raw/{src}.exr'
        if not os.path.exists(p): print('missing', src); continue
        lin = load(p); pp = p.replace('.exr', '_patch.exr')
        if os.path.exists(pp): pt = load(pp); lin = np.where(pt.sum(2, keepdims=True) > 0, pt, lin)
        a = enc(np.clip(lin / sc, 0, 1))
        if n == 'l_wet': a = np.clip(load(p), 0, 1)
        if n in CLEAR: L = a.mean(2, keepdims=True); d = L - gauss(L, 16); a = np.clip(a + CLEAR[n] * np.clip(d, -.10, .10) * (1 if n != 'title' else np.clip(L * 4, 0, 1)), 0, 1)
        if r: k = ks * (1 - .85 * keep(n, *a.shape[:2])); a = a * (1 - k) + kuwahara(a, r) * k
        if n == 'cab_K': a = wear(a)
        if ss: L = a.mean(2); s = strokes(L); a = a * (1 + ss * s[..., None] * np.clip(L * 5, 0, 1)[..., None]) + .0015 * s[..., None]
        a = np.clip(a, 0, 1) * 255 + np.random.default_rng(1).uniform(-.5, .5, a.shape); Image.fromarray(np.clip(a + .5, 0, 255).astype(np.uint8)).save(OUT + n + '.webp', quality=q, method=6); print(n, a.shape[1], a.shape[0], os.path.getsize(OUT + n + '.webp') // 1024, 'K', flush=True)
