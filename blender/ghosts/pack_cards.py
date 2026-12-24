"""Cards -> one atlas (R landing tube, G from behind, B cabin; alpha) + json"""
from lib import *; import json; from PIL import Image
sys.path.insert(0, '/home/user/htl/game/blender'); from set_pack import kuwahara, enc
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/'); NM = ['back', 'backturn', 'side', 'front', 'one', 'reach', 'sill', 'glimpse']; AT = dict(back=(.55, -4.6), backturn=(.5, -4.2), side=(.6, -4.4), front=(.3, -1.9), one=(.2, -1.4), reach=(.12, -1.0), sill=(0., -.40), glimpse=(.6, -5.))
W, H = 320, 576; BIG = 'sill'; A = np.zeros((H * 2, W * 4, 4)); meta = {}
for i, n in enumerate(NM):
    f = f'{WORK}/card_{n}.npz'
    if not os.path.exists(f): print('missing', n); continue
    z = np.load(f); al = np.clip(z['T'][..., 3], 0, 1); k = {}; c = np.zeros((*al.shape, 3))
    for j, q in enumerate('TRC'):
        L = z[q][..., :3] @ [.3, .5, .2]; m = np.percentile(L[al > .5], 99.3); k[q] = float(m * 1.15); c[..., j] = enc(np.clip(L / np.maximum(al, .02) / k[q], 0, 1))
    c = c * .55 + kuwahara(c, 1.3) * .45
    # colour bleeds outward under the soft edge so mip levels stay clean
    a = al[..., None]; b, w = c * a, a.copy()
    from set_pack import gauss
    for s in (2, 6): gb, gw = gauss(b, s), gauss(w, s); c = np.where(a > .4, c, np.where(gw > 1e-3, gb / np.maximum(gw, 1e-3), c))
    if n == BIG:                                            # she is close here, and gets a picture of her own
        big = Image.fromarray((np.clip(np.concatenate([c, a], -1), 0, 1) * 255 + .5).astype('uint8')); big.save(OUT + 'ghosts_sill.webp', quality=88, method=6, alpha_quality=92, exact=True); print('sill', big.size, os.path.getsize(OUT + 'ghosts_sill.webp')); Image.fromarray((np.clip(c[..., 2:] * a, 0, 1).repeat(3, 2) * 255).astype('uint8')).save(WORK + '/sill.png'); meta[n] = dict(i=i, z=AT[n][1], x=AT[n][0], k=[round(k[q], 6) for q in 'TRC']); continue
    x, y = i % 4 * W, i // 4 * H; A[y:y + H, x:x + W, :3] = c; A[y:y + H, x:x + W, 3] = al; meta[n] = dict(i=i, z=AT[n][1], x=AT[n][0], k=[round(k[q], 6) for q in 'TRC'])
Image.fromarray((np.clip(A, 0, 1) * 255 + .5).astype('uint8')).save(OUT + 'ghosts_cards.webp', quality=86, method=6, alpha_quality=90, exact=True); json.dump(meta, open(WORK + '/cards.json', 'w')); print(json.dumps(meta), os.path.getsize(OUT + 'ghosts_cards.webp'))
Image.fromarray((np.clip(A[..., :3] * A[..., 3:], 0, 1) * 255).astype('uint8')).save(WORK + '/cards.png')
