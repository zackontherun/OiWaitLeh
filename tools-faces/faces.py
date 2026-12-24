# The four true faces, repainted from our own renders: the grin goes, the jaw drops, the eyes sink. Reads the older sheets, writes assets/ghosts_<who>.webp and the
# "wrong" and "pressed" columns of assets/ghosts_glass.webp.   python3 faces.py <folder with the original sheets> <assets>
import sys, os, numpy as np, cv2
SRC, OUT = sys.argv[1], sys.argv[2]; W, H = 405, 720; rng = np.random.default_rng(44)
def load(n): return cv2.imread(os.path.join(SRC, n), cv2.IMREAD_UNCHANGED)
def cell(sheet, i, cols): r, c = divmod(i, cols); return sheet[r * H:(r + 1) * H, c * W:(c + 1) * W, :3].copy()
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
def blob(cx, cy, rx, ry, soft=.35, p=2.): d = (np.abs((xx - cx) / rx) ** p + np.abs((yy - cy) / ry) ** p) ** (1 / p); return np.clip((1 + soft - d) / (2 * soft), 0, 1)
def smooth(a): return a * a * (3 - 2 * a)
def noise(s, sy=None): n = rng.normal(size=(H, W)).astype(np.float32); n = cv2.GaussianBlur(n, (0, 0), s, sigmaY=sy or s); return n / (n.std() + 1e-6)
pont = cell(load('ghosts_pontianak.webp'), 5, 4)
TILT = {'goh': -.03, 'rajan': .05, 'sim': .0, 'nurul': -.05}; GAPE = {'goh': 1.0, 'rajan': 1.18, 'sim': .9, 'nurul': 1.08}
def face(who, still=False):
    s = cell(load(f'ghosts_{who}.webp'), 1, 3); s = np.clip(s.astype(np.float32) * {'sim': 2.0}.get(who, 1.0), 0, 255).astype(np.uint8)
    m = np.zeros((H, W), np.uint8); cv2.ellipse(m, (124, 238), (62, 26), -14, 0, 360, 255, -1); cv2.ellipse(m, (292, 252), (62, 28), 16, 0, 360, 255, -1)              # brows
    cv2.ellipse(m, (94, 420), (40, 66), -28, 0, 360, 255, -1); cv2.ellipse(m, (294, 432), (42, 66), 28, 0, 360, 255, -1)                                                    # and the corners of the old smile
    s = cv2.inpaint(s, m, 7, cv2.INPAINT_TELEA); soft_ = cv2.GaussianBlur(m, (0, 0), 7)[..., None] / 255.; s = (s * (1 - soft_) + cv2.GaussianBlur(s, (0, 0), 9) * soft_).astype(np.uint8)
    patch = cv2.resize(pont[372:640, 60:290], (270, int(330 * (1 if not still else .86)))); ph, pw = patch.shape[:2]                                                         # a jaw that can open
    pm = np.zeros((ph, pw), np.uint8); cv2.ellipse(pm, (pw // 2, ph // 2 - 8), (pw // 2 - 12, ph // 2 - 14), 0, 0, 360, 255, -1); s = cv2.seamlessClone(patch, cv2.copyMakeBorder(s, 0, 120, 0, 0, cv2.BORDER_REPLICATE), pm, (196, 452 + ph // 2 - 22), cv2.NORMAL_CLONE)[:H]
    f = s.astype(np.float32) / 255; g = f.mean(2, keepdims=True); f = g * .82 + f * .18
    n = noise(1.1) * .5 + noise(2.6) * .5; f *= (1 + .085 * n)[..., None]                                                                                                     # pores
    vein = np.abs(noise(9, 15)); vein = np.exp(-(vein / .10) ** 2) * smooth(np.clip(noise(40) * .6 + .2, 0, 1)); f *= (1 - .42 * vein)[..., None]                              # what shows under skin that has been in water
    mott = noise(22); f *= (1 + .10 * mott)[..., None]
    if not still:                                                                                                                                                           # the mouth
        k = GAPE[who]; mo = smooth(blob(188, 556, 56, 88 * k, .13, 2.3)); depth = .02 + .10 * smooth(blob(188, 610 + 30 * (k - 1), 38, 34, .6)); rim = smooth(blob(188, 556, 66, 100 * k, .16, 2.3)) - mo; f *= (1 - .55 * np.clip(rim, 0, 1))[..., None]
        teeth = np.zeros((H, W), np.float32)
        for i in range(-4, 5): teeth = np.maximum(teeth, smooth(blob(188 + i * 9.4 + rng.normal() * 1.2, 484 + 1.0 * i * i * .8 - 8 * (k - 1) + rng.normal() * 1.5, 3.7, 10 - abs(i) * .7, .22)))
        inside = np.stack([depth * .35, depth * .4, depth * 1.0], -1) + (teeth * .26)[..., None] * np.array([.72, .86, 1.0]); f = f * (1 - mo)[..., None] + inside * mo[..., None]
    for cx, cy, a in ((113, 300, .12), (300, 317, -.10)):                                                                                                                   # the eyes are not there. Something behind them is
        so = smooth(blob(cx, cy, 58, 46, .62)); f *= (1 - .93 * so)[..., None]; hole = smooth(blob(cx, cy + 2, 36, 26, .25)); f *= (1 - hole)[..., None]
        run = np.exp(-((xx - cx - 5 * np.sin(yy / 37 + cx)) / 7) ** 2) * np.clip((yy - cy) / 30, 0, 1) * np.clip(1 - (yy - cy - 60) / (190 + 40 * a), 0, 1); f *= (1 - .55 * run)[..., None]
        d = np.exp(-(((xx - cx - 3) / 3.0) ** 2 + ((yy - cy - 1) / 3.0) ** 2)); f += (d * .95)[..., None] * np.array([.92, .97, 1.0]); f += (np.exp(-(((xx - cx - 3) / 11) ** 2 + ((yy - cy - 1) / 9) ** 2)) * .10)[..., None]
    side = 1 if who in ('goh', 'nurul') else -1; sh = smooth(np.clip(.5 + side * (200 - xx) / 330 + .10 * mott * .4, 0, 1)); f *= (.16 + 1.05 * sh)[..., None]                       # one light, low and to one side
    f = np.clip(f, 0, 1); f = np.clip(f ** 1.12 * 1.3, 0, 1)
    a = np.degrees(TILT[who]); M = cv2.getRotationMatrix2D((200, 420), a, 1); f = cv2.warpAffine(f, M, (W, H)); return np.clip(f, 0, 1) * np.array([1.03, 1.0, .95])
def lens(f, z, cx, cy, dx=0, dy=0): M = np.float32([[z, 0, W / 2 - z * cx + dx], [0, z, H / 2 - z * cy + dy]]); return cv2.warpAffine(f, M, (W, H), flags=cv2.INTER_CUBIC)
def vig(f, e=.10): qx, qy = xx / W, yy / H; m = np.clip(np.minimum(qx, 1 - qx) / e, 0, 1) * np.clip(np.minimum(qy, 1 - qy) / (e * .7), 0, 1); return f * smooth(m)[..., None]
def glassy(f, press):                                                                                                                                                     # breath on the pane, and a palm of water running down
    g = cv2.GaussianBlur(f, (0, 0), 1.2 + 1.2 * press); fog = np.clip(noise(26) * .25 + .5, 0, 1) * smooth(blob(200, 560, 170, 150, .7)); g = g * np.array([1.35, 1.2, .95]) * 1.05 + (fog * .16)[..., None] * np.array([1.0, .95, .72])
    drops = np.clip(noise(1.3, 9) - 1.7, 0, 1) * .10; return np.clip(g + drops[..., None], 0, 1)
GL = cv2.imread(os.path.join(SRC, 'ghosts_glass.webp'), cv2.IMREAD_UNCHANGED); previews = []
for r, who in enumerate(('goh', 'rajan', 'sim', 'nurul')):
    a, b = face(who), face(who, True); sheet = np.zeros((2 * H, 3 * W, 3), np.float32)
    six = [vig(lens(b, .86, 200, 400) * .8), vig(lens(a, .98, 200, 415)), vig(lens(a, 1.42, 195, 440)), vig(glassy(lens(a, 1.02, 200, 420), 0)), vig(glassy(lens(a, 1.30, 190, 430), 1)), np.zeros((H, W, 3))]
    for i, c in enumerate(six): y, x = divmod(i, 3); sheet[y * H:(y + 1) * H, x * W:(x + 1) * W] = c
    cv2.imwrite(os.path.join(OUT, f'ghosts_{who}.webp'), (np.clip(sheet, 0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84]); previews.append(cv2.resize((np.clip(np.hstack(six[:5]), 0, 1) * 255).astype(np.uint8), None, fx=.5, fy=.5))
    ch, cw = GL.shape[0] // 5, GL.shape[1] // 3                                                                                                                             # the small ones behind the glass strips: head only, soft alpha kept
    for col, src in ((1, b), (2, a)):
        t = GL[r * ch:(r + 1) * ch, col * cw:(col + 1) * cw]; w2 = int(cw * .74); h2 = int(cw * .92); small = cv2.resize(src.astype(np.float32), (w2, int(w2 * H / W)), interpolation=cv2.INTER_AREA)[int(w2 * .16):]
        x0, y0 = (cw - w2) // 2, int(ch * .055); top = np.zeros((h2 + y0, cw, 3), np.float32); part = small[:h2]; top[y0:y0 + part.shape[0], x0:x0 + w2] = part; n2 = top.shape[0]; k = np.clip((n2 - np.arange(n2)) / 34, 0, 1)[:, None, None]; old = t[:n2].astype(np.float32) / 255
        t[:n2, :, :3] = ((old[..., :3] * (1 - k) + top * 1.3 * k).clip(0, 1) * 255).astype(np.uint8); t[:n2, :, 3] = ((old[..., 3] * (1 - k[..., 0]) + (top.mean(2) * 5).clip(0, 1) * k[..., 0]) * 255).astype(np.uint8)
cv2.imwrite(os.path.join(OUT, 'ghosts_glass.webp'), GL, [cv2.IMWRITE_WEBP_QUALITY, 88]); cv2.imwrite('/tmp/face/new.png', np.vstack(previews)); cv2.imwrite('/tmp/face/glass.png', cv2.resize(GL[..., :3], None, fx=.5, fy=.5))
