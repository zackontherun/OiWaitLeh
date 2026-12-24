"""Ghost kit: MakeHuman bodies bent out of shape, real strands for hair, skin and wet eyes for Cycles. three.js axes everywhere (x right, y up, z to the viewer)."""
import sys, os, math, numpy as np, bpy
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('PEOPLE_WORK', '/home/user/htl/ghost_work')
import mh
WORK = os.environ['PEOPLE_WORK']; rng = np.random.default_rng(44)
B = lambda v: np.stack([np.asarray(v, float)[..., 0], -np.asarray(v, float)[..., 2], np.asarray(v, float)[..., 1]], -1)
T = lambda v: np.stack([np.asarray(v, float)[..., 0], np.asarray(v, float)[..., 2], -np.asarray(v, float)[..., 1]], -1)
smooth = lambda x, a=0., b=1.: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
bump = lambda x, w: np.exp(-(np.asarray(x, float) / w) ** 2)
nrmz = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def rot(axis, deg):
    a = math.radians(deg); x, y, z = np.array(axis, float) / np.linalg.norm(axis); c, s = math.cos(a), math.sin(a); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])
def eul(x=0, y=0, z=0): return rot((0, 1, 0), y) @ rot((1, 0, 0), x) @ rot((0, 0, 1), z)
def snoise(P, f, seed=0, n=3):                             # smooth value noise, a few octaves
    r = np.random.default_rng(seed + 11).random((48, 48, 48)); o = 0; P = np.asarray(P, float)
    for k in range(n):
        q = P * f * 2 ** k + 5.1 * k; i = np.floor(q).astype(int); u = q - i; u = u * u * (3 - 2 * u); s = 0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1): s = s + r[(i[..., 0] + a) % 48, (i[..., 1] + b) % 48, (i[..., 2] + c) % 48] * abs(1 - a - u[..., 0]) * abs(1 - b - u[..., 1]) * abs(1 - c - u[..., 2])
        o = o + (s * 2 - 1) / 2 ** k
    return o / 1.6

# ---- body --------------------------------------------------------------------------------------------------------------
_, _W = mh.rig(); _R = mh.rig()[0]; ORDER = []
def _visit():
    kids = {}
    for n, b in _R['bones'].items(): kids.setdefault(b['parent'], []).append(n)
    st = [n for n in _R['bones'] if not _R['bones'][n]['parent']]
    while st: n = st.pop(); ORDER.append(n); st += kids.get(n, [])
_visit()
def pose(v, rots={}, stretch={}):
    """bend the full MakeHuman skeleton. rots: bone -> 3x3 in rest axes; stretch: bone -> length factor. Returns posed vertices and joint lookup"""
    H = {n: mh.joint(v, n) for n in ORDER}; TL = {n: mh.joint(v, n, 'tail') for n in ORDER}; Rw, P, S = {}, {}, {}; out = np.zeros_like(v); tot = np.zeros(len(v))
    for n in ORDER:
        p = _R['bones'][n]['parent']; d = nrmz(TL[n] - H[n]); k = stretch.get(n, 1.); S[n] = np.eye(3) + (k - 1) * np.outer(d, d); r = rots.get(n, np.eye(3))
        if p: Rw[n] = Rw[p] @ r; P[n] = P[p] + Rw[p] @ S[p] @ (H[n] - H[p])
        else: Rw[n] = r; P[n] = H[n]
        if n in _W and _W[n]: i = np.array([a for a, _ in _W[n]]); w = np.array([b for _, b in _W[n]]); out[i] += w[:, None] * (P[n] + (v[i] - H[n]) @ (Rw[n] @ S[n]).T); tot[i] += w
    ok = tot > 1e-6; out[ok] /= tot[ok][:, None]; hd = 'head'; out[~ok] = P[hd] + (v[~ok] - H[hd]) @ Rw[hd].T
    return out, P, Rw
SIDE = lambda n: [n + '.L', n + '.R']
def body_faces(mask=None):
    b = mh.base(); f = b['f'][mh.group('body')]; return f if mask is None else f[mask(f)]

# ---- scene -------------------------------------------------------------------------------------------------------------
def reset(res, spp=64, film=False, threads=2):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = spp; c.use_denoising = True; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.max_bounces = 6; c.transparent_max_bounces = 24; c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 4; s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ.get('THREADS', threads)); s.render.resolution_x, s.render.resolution_y = res; s.render.film_transparent = film; s.view_settings.view_transform = 'Raw'
    s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'; s.render.image_settings.color_mode = 'RGBA'; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1); return s
def mesh(name, v, f, mat=None, sub=0, attrs={}, flat=False):
    m = bpy.data.meshes.new(name); f = np.asarray(f); used, inv = np.unique(f, return_inverse=True); f = inv.reshape(f.shape); v = np.asarray(v)[used]; m.from_pydata(B(v).tolist(), [], f.tolist()); m.update()
    if not flat: m.polygons.foreach_set('use_smooth', np.ones(len(m.polygons), bool))
    for k, a in attrs.items(): a = np.asarray(a)[used]; q = m.attributes.new(k, 'FLOAT_VECTOR' if a.ndim == 2 else 'FLOAT', 'POINT'); q.data.foreach_set('vector' if a.ndim == 2 else 'value', a.astype('f').ravel())
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o)
    if mat: m.materials.append(mat)
    if sub: d = o.modifiers.new('s', 'SUBSURF'); d.levels = d.render_levels = sub
    return o
def light(kind, loc, target, power, size=.1, col=(1, 1, 1), sizey=None):
    l = bpy.data.lights.new('l', kind); l.energy = power; l.color = col; o = bpy.data.objects.new('l', l); bpy.context.scene.collection.objects.link(o)
    if kind == 'AREA':
        l.size = size
        if sizey: l.shape = 'RECTANGLE'; l.size_y = sizey
    else: l.shadow_soft_size = size
    o.location = B(loc); o.rotation_euler = (Vector(B(target)) - o.location).to_track_quat('-Z', 'Y').to_euler(); return o
def camera(pos, look, fovy=30, roll=0, focus=None, fstop=2.8):
    s = bpy.context.scene; c = bpy.data.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.angle_y = math.radians(fovy); c.clip_start = .005; o = bpy.data.objects.new('c', c); s.collection.objects.link(o); o.location = B(pos); q = (Vector(B(look)) - o.location).to_track_quat('-Z', 'Y'); e = q.to_matrix().to_4x4()
    from mathutils import Matrix
    e = e @ Matrix.Rotation(math.radians(roll), 4, 'Z'); e.translation = o.location; o.matrix_world = e; s.camera = o
    if focus: c.dof.use_dof = True; c.dof.focus_distance = focus; c.dof.aperture_fstop = fstop
    return o
def shoot(path): s = bpy.context.scene; s.render.filepath = path; bpy.ops.render.render(write_still=True); return read(path)
def read(p):
    im = bpy.data.images.load(p if p.endswith('.exr') else p + '.exr'); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(h, w, 4)[::-1]
def look(lin, exp=1.25):                                   # what the game's own film curve makes of it, for checking by eye
    x = np.maximum(lin[..., :3], 0) * exp; c = np.clip((x * (2.38 * x + .035)) / (x * (2.32 * x + .60) + .125), 0, 1); l = (c * [.25, .65, .10]).sum(-1, keepdims=True); c = l + (c - l) * .92; c = c ** (1 / 2.2); return c + (c * c * (3 - 2 * c) - c) * .30
def png(lin, p):
    from PIL import Image
    Image.fromarray((np.clip(look(lin), 0, 1) * 255).astype('uint8')).save(p)

# ---- materials ---------------------------------------------------------------------------------------------------------
class N:
    def __init__(s, name): s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear()
    def n(s, type, inp=None, out=0, **kw):
        n = s.t.nodes.new(type); [setattr(n, k, v) for k, v in kw.items()]
        for k, v in (inp or {}).items(): s.put(n.inputs[k], v)
        return n.outputs[out]
    def put(s, k, v):
        if v is None: return
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, k)
        elif isinstance(v, (tuple, list)) and k.type == 'RGBA': k.default_value = (*v[:3], 1)
        elif isinstance(v, (int, float)) and k.type == 'RGBA': k.default_value = (v, v, v, 1)
        elif isinstance(v, (int, float)) and k.type == 'VECTOR': k.default_value = (v, v, v)
        else: k.default_value = v
    def at(s, name, vec=False): return s.n('ShaderNodeAttribute', out=1 if vec else 2, attribute_name=name)
    def math(s, op, a, b=0, clamp=False): n = s.t.nodes.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp; s.put(n.inputs[0], a); s.put(n.inputs[1], b); return n.outputs[0]
    def mul(s, a, b): return s.math('MULTIPLY', a, b)
    def add(s, a, b): return s.math('ADD', a, b)
    def map(s, v, a, b, c=0, d=1, sm=True): return s.n('ShaderNodeMapRange', {0: v, 1: a, 2: b, 3: c, 4: d}, clamp=True, interpolation_type='SMOOTHSTEP' if sm else 'LINEAR')
    def noise(s, scale, vec, detail=4, rough=.55, stretch=None, dist=0):
        if stretch: vec = s.n('ShaderNodeVectorMath', {0: vec, 1: stretch}, operation='MULTIPLY')
        return s.n('ShaderNodeTexNoise', {'Vector': vec, 'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': dist})
    def voro(s, scale, vec, feature='F1', stretch=None):
        if stretch: vec = s.n('ShaderNodeVectorMath', {0: vec, 1: stretch}, operation='MULTIPLY')
        return s.n('ShaderNodeTexVoronoi', {'Vector': vec, 'Scale': scale}, feature=feature)
    def mix(s, f, a, b, blend='MIX'): n = s.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = blend; s.put(n.inputs[0], f); s.put(n.inputs[6], a); s.put(n.inputs[7], b); return n.outputs[2]
    def bump(s, h, strength=.3, dist=.001, normal=None): return s.n('ShaderNodeBump', {'Strength': strength, 'Distance': dist, 'Height': h, 'Normal': normal})
    def end(s, sh): s.t.links.new(sh, s.t.nodes.new('ShaderNodeOutputMaterial').inputs[0]); return s.m
def skin(name, base, dark, red, vein, wet=.5, dry=0., sss=.35, rad=(.012, .005, .003), pores=1.):
    """rest = attribute with the undeformed position, m_red / m_dark / m_lip painted masks"""
    m = N(name); p = m.at('rest', True); mot = m.map(m.noise(26, p, 5, .6), .38, .66); fine = m.noise(160, p, 3, .6); c = m.mix(m.mul(mot, .55), base, dark); c = m.mix(m.mul(m.map(m.noise(60, p, 4), .52, .7), .22), c, red)
    v = m.math('ABSOLUTE', m.add(m.noise(17, p, 3, .5, dist=1.4), -.5)); v2 = m.math('ABSOLUTE', m.add(m.noise(38, p, 2, .5, dist=1.0), -.52)); veins = m.math('MAXIMUM', m.map(v, .016, .0), m.mul(m.map(v2, .014, 0), .5)); c = m.mix(m.mul(m.mul(veins, m.at('m_vein')), .55), c, vein)
    c = m.mix(m.mul(m.at('m_red'), .8), c, red); c = m.mix(m.at('m_dark'), c, dark); c = m.mix(m.at('m_lip'), c, m.mix(m.map(m.noise(90, p, 3, stretch=(3, .6, 1)), .4, .65), red, dark))
    pore = m.voro(850, p); h = m.add(m.mul(m.map(pore, 0, .5), .55 * pores), m.mul(fine, .9)); h = m.add(h, m.mul(m.noise(420, p, 2), .5)); bdist = .0009
    if dry: g1 = m.math('ABSOLUTE', m.add(m.noise(1, p, 5, .62, stretch=(74, 8.5, 60), dist=.6), -.5)); g2 = m.math('ABSOLUTE', m.add(m.noise(1, p, 4, .6, stretch=(190, 26, 150), dist=.8), -.5)); k = m.mul(m.map(g1, 0, .055), m.map(g2, 0, .07, .55, 1)); h = m.add(h, m.mul(k, 2.4 * dry)); c = m.mix(m.mul(m.map(g1, .05, 0), .62 * dry), c, tuple(x * .30 for x in dark)); c = m.mix(m.mul(m.map(m.noise(9, p, 5, .6, stretch=(2, .6, 2)), .42, .70), .6), c, dark)
    drops = m.map(m.voro(240, p), .22, .10); wetm = m.mul(m.map(m.noise(34, p, 4), .40, .62), wet); h = m.add(h, m.mul(m.mul(drops, wetm), 2.2)); nb = m.bump(h, .55, bdist)
    ro = m.add(m.add(.62 + .15 * dry, m.mul(fine, .10)), m.mul(wetm, -.40)); ro = m.math('MAXIMUM', m.math('SUBTRACT', ro, m.mul(m.at('m_lip'), .22)), .10)
    s = m.n('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': ro, 'Normal': nb, 'Subsurface Weight': sss, 'Subsurface Radius': rad, 'Subsurface Scale': 1., 'Specular IOR Level': .5, 'Coat Weight': m.mul(wetm, .8), 'Coat Roughness': .12, 'Coat Normal': nb}); return m.end(s)
def eye(name, iris=(.10, .09, .08), white=(.62, .60, .56), pupil=.10, irisr=.40, limb=(.02, .02, .02), milk=0., bloody=.6, black=0.):
    """angle from the gaze axis is attribute 'a' (radians), 'an' the angle round it"""
    m = N(name); a, p = m.at('a'), m.at('rest', True); fib = m.noise(9, m.n('ShaderNodeCombineXYZ', {0: m.mul(m.at('an'), 6.), 1: m.mul(a, 3.), 2: 0}), 4, .7); ir = m.mix(m.map(fib, .35, .65), tuple(x * .35 for x in iris), tuple(min(1, x * 2.1) for x in iris)); ir = m.mix(m.map(a, irisr * .72, irisr), ir, limb); ir = m.mix(m.map(a, pupil + .02, pupil - .02), ir, (.002, .002, .002))
    ir = m.mix(milk, ir, (.42, .46, .47)); v = m.math('ABSOLUTE', m.add(m.noise(300, p, 4, .6, dist=1.5), -.5)); w = m.mix(m.mul(m.mul(m.map(v, .035, 0), m.map(a, .5, 1.2)), bloody), white, (.42, .05, .04)); w = m.mix(m.mul(m.map(a, .75, 1.35), .75), w, (.22, .10, .09))
    c = m.mix(m.map(a, irisr + .03, irisr - .02), w, ir)
    if black: c = m.mix(black, c, (.0025, .0025, .003))
    s = m.n('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': .16 if not black else .05, 'Subsurface Weight': .12 if not black else 0, 'Subsurface Radius': (.004, .002, .001), 'Subsurface Scale': 1., 'Coat Weight': 1., 'Coat Roughness': .015, 'Coat IOR': 1.45, 'Coat Normal': m.bump(m.noise(120, p, 2), .06, .0004)}); return m.end(s)
def flat(name, col, rough=.6, sss=0., spec=.5, coat=0.):
    m = N(name); return m.end(m.n('ShaderNodeBsdfPrincipled', {'Base Color': col, 'Roughness': rough, 'Subsurface Weight': sss, 'Subsurface Radius': (.006, .003, .002), 'Subsurface Scale': 1., 'Specular IOR Level': spec, 'Coat Weight': coat, 'Coat Roughness': .08}))
def cloth(name, col, wet_y=None, dirt=(.10, .09, .07)):
    m = N(name); p = m.at('rest', True); c = m.mix(m.map(m.noise(5, p, 5), .42, .72), col, tuple(x * .72 for x in col)); h = m.add(m.noise(900, p, 1), m.noise(9, p, 4, stretch=(2, .3, 2)))
    if wet_y is not None: y = m.n('ShaderNodeSeparateXYZ', {0: p}, out=1); w = m.map(m.add(y, m.mul(m.add(m.noise(9, p, 4, stretch=(2.2, .5, 2.2)), -.5), .55)), wet_y, wet_y * .35); c = m.mix(m.mul(w, .88), c, dirt); ro = m.map(w, 0, 1, .9, .5)
    else: ro = .9
    return m.end(m.n('ShaderNodeBsdfPrincipled', {'Base Color': c, 'Roughness': ro, 'Normal': m.bump(h, .25, .002), 'Subsurface Weight': .15, 'Subsurface Radius': (.02, .02, .02), 'Subsurface Scale': 1., 'Specular IOR Level': .2}))
def hairmat(name='hair', mel=1., rough=.24, red=0., coat=0.): m = N(name); return m.end(m.n('ShaderNodeBsdfHairPrincipled', {'Melanin': mel, 'Melanin Redness': red, 'Roughness': rough, 'Radial Roughness': .35, 'Coat': coat, 'Random Roughness': .3, 'Random Color': .15}, parametrization='MELANIN'))
def black(name='void'): m = N(name); return m.end(m.n('ShaderNodeBsdfDiffuse', {0: (.0015, .0015, .0018)}))

# ---- strands -----------------------------------------------------------------------------------------------------------
def curves(name, P, rad, mat, taper=.25):
    """P: (n strands, k points, 3)"""
    n, k = P.shape[:2]; c = bpy.data.hair_curves.new(name); c.add_curves([k] * n); c.points.foreach_set('position', B(P).astype('f').ravel()); r = rad * (1 - (1 - taper) * np.linspace(0, 1, k) ** 1.5); r = np.tile(r, n) if np.ndim(rad) == 0 else (np.asarray(rad)[:, None] * (1 - (1 - taper) * np.linspace(0, 1, k) ** 1.5)[None]).ravel()
    c.points.foreach_set('radius', r.astype('f')); o = bpy.data.objects.new(name, c); bpy.context.scene.collection.objects.link(o); c.materials.append(mat); return o
def push(p, ell):                                          # out of a set of ellipsoids (centre, radii)
    for c, r in ell:
        q = (p - c) / r; d = np.linalg.norm(q, axis=-1, keepdims=True); p = np.where(d < 1, c + q / np.maximum(d, 1e-6) * r, p)
    return p
def strands(roots, dirs, length, ell, steps=48, stiff=.80, grav=1., clumps=260, clump=.8, cpow=1.2, frizz=.0025, seed=3, wind=None, floor=None):
    """hair that leaves the scalp along dirs, falls, slides over the ellipsoids, then gathers into wet locks"""
    r = np.random.default_rng(seed); n = len(roots); L = np.broadcast_to(length, (n,)) * r.uniform(.86, 1.06, n); h = (L / (steps - 1))[:, None]; P = np.zeros((n, steps, 3)); P[:, 0] = roots; d = nrmz(dirs); g = np.array([0, -1., 0])
    for i in range(1, steps):
        k = 1 - (1 - grav * .22) ** (h * 90); d = nrmz(d * stiff ** (h * 60) + g * k * 1.4); q = P[:, i - 1] + d * h; q = push(q, ell)
        if floor is not None: q[:, 1] = np.maximum(q[:, 1], floor + .004 * r.random(n))
        d = nrmz(d * .35 + nrmz(q - P[:, i - 1]) * .65); P[:, i] = q
    G = r.choice(n, min(clumps, n), replace=False); D = np.concatenate([((roots[a:a + 2000, None] - roots[G][None]) ** 2).sum(-1).argmin(1) for a in range(0, n, 2000)]); t = np.linspace(0, 1, steps)[None, :, None]; tight = clump * r.uniform(.55, 1.1, len(G))[D][:, None, None]; Pg = P[G][D]
    w = np.clip(tight * np.clip(t * 2.2, 0, 1) ** cpow, 0, .97); off = (P - Pg); P = Pg + off * (1 - w); ph = r.uniform(0, 6.28, (len(G), 3))[D][:, None]; f = r.uniform(3, 9, (len(G), 1))[D][:, None]
    P = P + np.sin(t * f + ph) * .010 * t * L[:, None, None]; s = r.uniform(0, 6.28, (n, 1, 3)); P = P + (np.sin(t * r.uniform(8, 26, (n, 1, 1)) + s) * frizz * np.minimum(1, t * 3)); P[:, 0] = roots; return P
def scalp(v, f, n, test, seed=1):
    """n random points with normals on the faces where test(centre, normal) holds"""
    r = np.random.default_rng(seed); t = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); a = v[t]; no = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); ar = np.linalg.norm(no, axis=1); no = no / (ar[:, None] + 1e-12); ok = test(a.mean(1), no); ar = ar * ok; i = r.choice(len(t), n, p=ar / ar.sum()); u = r.random((n, 2)); u = np.where(u.sum(1, keepdims=True) > 1, 1 - u, u)
    return a[i, 0] + (a[i, 1] - a[i, 0]) * u[:, :1] + (a[i, 2] - a[i, 0]) * u[:, 1:], no[i]
def ball(c, R, gaze, n=48, m=40, bulge=.045, name='eye', mat=None):
    """an eyeball looking along gaze, with a cornea"""
    g = nrmz(np.asarray(gaze, float)); x = nrmz(np.cross([0, 1, 0], g)); y = np.cross(g, x); a = np.linspace(0, np.pi, m + 1); an = np.arange(n) / n * 2 * np.pi; A, AN = np.meshgrid(a, an, indexing='ij'); r = R * (1 + bulge * smooth(1 - A / .62)); L = np.stack([np.sin(A) * np.cos(AN), np.sin(A) * np.sin(AN), np.cos(A)], -1); P = c + r[..., None] * (L[..., :1] * x + L[..., 1:2] * y + L[..., 2:] * g); P = P.reshape(-1, 3); i = np.arange((m + 1) * n).reshape(m + 1, n); f = np.stack([i[:-1], i[1:], np.roll(i, -1, 1)[1:], np.roll(i, -1, 1)[:-1]], -1).reshape(-1, 4)
    return mesh(name, P, f, mat, attrs=dict(a=A.ravel(), an=AN.ravel(), rest=(L * R).reshape(-1, 3)))
