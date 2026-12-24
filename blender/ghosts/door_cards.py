"""For the doorway and the ceiling: a curtain of wet hair, and the long face that comes after it. Three lamps in three channels again."""
from tall_face import *
from PIL import Image
sys.path.insert(0, '/home/user/htl/game/blender'); from set_pack import kuwahara, enc, gauss
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/')
def layers(tag, c, cd=.0799):
    L = {}; ls = [(k, light('POINT', np.array(p) + c, c, 1 / cd, s)) for k, p, s in (('T', (.3, .75, -1.25), .25), ('R', (.4, .6, -4.), .3), ('C', (.1, .75, 1.3), .30))]
    for k, l in ls:
        for _, m in ls: m.hide_render = m is not l
        L[k] = shoot(f'{WORK}/door_{tag}_{k}')
    return L
def pack(L):
    al = np.clip(L['T'][..., 3], 0, 1); a = al[..., None]; c = np.zeros((*al.shape, 3)); K = []
    for j, q in enumerate('TRC'): l = L[q][..., :3] @ [.3, .5, .2]; k = float(np.percentile(l[al > .5], 99.3) * 1.15); K.append(k); c[..., j] = enc(np.clip(l / np.maximum(al, .02) / k, 0, 1))
    c = c * .6 + kuwahara(c, 1.3) * .4; b, w = c * a, a.copy()
    for s in (2, 6): gb, gw = gauss(b, s), gauss(w, s); c = np.where(a > .4, c, np.where(gw > 1e-3, gb / np.maximum(gw, 1e-3), c))
    return np.concatenate([c, a], -1), [round(x, 6) for x in K]
def ortho(center, h):
    s = bpy.context.scene; c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = h; c.sensor_fit = 'VERTICAL'; o = bpy.data.objects.new('c', c); s.collection.objects.link(o); s.camera = o; o.location = B(np.array(center) + [0, 0, 4]); o.rotation_euler = (math.pi / 2, 0, 0); return o
def curtain():
    reset((256, 768), 32, film=True); r = np.random.default_rng(6); n = 1500; x = r.uniform(-.21, .21, n); x += .03 * np.sin(x * 40); ro = np.stack([x, np.full(n, .78), r.uniform(-.03, .03, n)], 1); ln = 1.42 * (.72 + .28 * np.cos(x * 6)) * r.uniform(.72, 1., n)
    P = strands(ro, np.tile([0, -1., 0], (n, 1)), ln, [], steps=60, stiff=.9, clumps=26, clump=.97, cpow=.55, frizz=.0035, seed=8); q = r.random(n) < .05; P[q] += np.sin(np.linspace(0, 1, 60)[None, :, None] * r.uniform(3, 9, (q.sum(), 1, 1)) + r.uniform(0, 6, (q.sum(), 1, 3))) * .02 * np.linspace(0, 1, 60)[None, :, None]
    curves('c', P, .00042, hairmat(rough=.28)); ortho((0, 0, 0), 1.5); return pack(layers('hair', np.array([0, .1, 0])))
def face():
    h, _ = build(dict(d=.5, up=0, e=1), res=(384, 768), spp=32, card=True, hairs=9000); s = bpy.context.scene
    piv = h.mid
    for o in [o for o in s.collection.objects if o.type in ('MESH', 'CURVES')]:                 # turn the whole thing over, about the line of sight
        from mathutils import Matrix
        M = Matrix.Translation(Vector(B(piv))) @ Matrix.Rotation(math.pi, 4, 'Y') @ Matrix.Translation(-Vector(B(piv))); o.matrix_world = M @ o.matrix_world
    ortho(piv + [0, -.36, 0], 1.32); return pack(layers('face', piv + [0, 0, 0]))
if __name__ == '__main__':
    A = np.zeros((768, 640, 4)); a, ka = curtain(); A[:, :256] = a; b, kb = face(); A[:, 256:] = b
    print('hair k', ka, 'face k', kb, 'eye line from the card centre +0.36 m'); Image.fromarray((np.clip(A, 0, 1) * 255 + .5).astype('uint8')).save(OUT + 'ghosts_door.webp', quality=86, method=6, alpha_quality=90, exact=True); Image.fromarray((np.clip(A[..., :3] * A[..., 3:] + (1 - A[..., 3:]) * .3, 0, 1) * 255).astype('uint8')).save(WORK + '/door.png'); print(os.path.getsize(OUT + 'ghosts_door.webp'))
