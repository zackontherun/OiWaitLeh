"""Low mesh + atlas for one neighbour. usage: assemble.py goh"""
import sys, os, pickle, json, struct, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh, numpy as np, mh, view, cast, parts, cloth, wardrobe
from mathutils import Vector
from cloth import smooth01
from parts import BI, tri, vnorm, bvh, near, one
B = mh.base(); NB = len(mh.BONES)

# ---- Blender helpers ----------------------------------------------------------------------------------------------------------
def ob_from(p, name='o'):
    o = view.mesh(name, p['v'], p['f'])
    if p.get('w') is not None:
        for b in mh.BONES: o.vertex_groups.new(name=b)
        bm = bmesh.new(); bm.from_mesh(o.data); dl = bm.verts.layers.deform.verify(); bm.verts.ensure_lookup_table()
        for i, j in zip(*np.nonzero(p['w'] > 2e-3)): bm.verts[int(i)][dl][int(j)] = float(p['w'][i, j])
        bm.to_mesh(o.data); bm.free()
    if p.get('uv') is not None: u = o.data.uv_layers.new(name='uv'); u.data.foreach_set('uv', np.asarray(p['uv'], 'f').ravel())
    return o
def ob_to(o, w=True):
    m = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m.calc_loop_triangles(); v = view.T(np.array([x.co[:] for x in m.vertices])); L = np.array([l.vertex_index for l in m.loops]); f, lt = [], []
    for t in m.loop_triangles: f.append(list(t.vertices)); lt += list(t.loops)
    p = dict(v=v, f=f)
    if m.uv_layers: u = np.zeros(len(L) * 2, 'f'); m.uv_layers[0].data.foreach_get('uv', u); p['uv'] = u.reshape(-1, 2)[lt]
    if w:
        W = np.zeros((len(v), NB))
        for x in m.vertices:
            for g in x.groups:
                if g.group < NB: W[x.index, g.group] = g.weight
        p['w'] = W / np.maximum(W.sum(1, keepdims=True), 1e-9)
    bpy.data.objects.remove(o); return p
def decimate(p, tris, keep=None, sym=False):
    n = len(tri(p['f']))
    if n <= tris: return ob_to(ob_from(p))
    o = ob_from(p)
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / n; m.use_collapse_triangulate = True
    if keep is not None: g = o.vertex_groups.new(name='keep'); [g.add([int(i)], float(k), 'REPLACE') for i, k in enumerate(keep)]; m.vertex_group = 'keep'; m.vertex_group_factor = 1.0
    return ob_to(o)
def active(o): bpy.context.view_layer.update(); [x.select_set(False) for x in bpy.context.view_layer.objects if x]; bpy.context.view_layer.objects.active = o; o.select_set(True)
def unwrap(p, ids):
    """angle based unwrap with a seam wherever the island id changes"""
    o = ob_from(p); m = o.data; m.uv_layers.new(name='uv'); own = {}
    for q, i in zip(m.polygons, ids):
        for k in q.edge_keys: own.setdefault(k, set()).add(int(i))
    for e in m.edges: e.use_seam = len(own[tuple(sorted(e.vertices))]) > 1
    active(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=.01); bpy.ops.object.mode_set(mode='OBJECT')
    u = np.zeros(len(m.loops) * 2, 'f'); m.uv_layers[0].data.foreach_get('uv', u); p['uv'] = u.reshape(-1, 2); bpy.data.objects.remove(o); return p
def smart(p, ang=1.15):
    o = ob_from(p); m = o.data; m.uv_layers.new(name='uv'); active(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=ang, island_margin=.01); bpy.ops.object.mode_set(mode='OBJECT')
    u = np.zeros(len(m.loops) * 2, 'f'); m.uv_layers[0].data.foreach_get('uv', u); p['uv'] = u.reshape(-1, 2); bpy.data.objects.remove(o); return p
def lip(p, depth=.012, inn=.004, sel=None):
    """turn the open edges in, so hems have thickness"""
    o = ob_from(p); bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); uv = bm.loops.layers.uv.active; es = [e for e in bm.edges if e.is_boundary and (sel is None or all(sel(view.T(np.array(v.co))) for v in e.verts))]
    c = {}
    for e in es:
        l = e.link_loops[0]; f = e.link_faces[0]; d = f.calc_center_median() - (e.verts[0].co + e.verts[1].co) / 2; d.normalize()
        for v in e.verts: a = c.setdefault(v, [Vector(), Vector()]); a[0] += d; a[1] += f.normal
    nb_ = {v: [e.other_vert(v) for e in v.link_edges if e.is_boundary and e.other_vert(v) in c] for v in c}
    for a in c.values(): a[0].normalize(); a[1].normalize()
    for _ in range(4): t_ = {v: (c[v][0] + sum((c[q][0] for q in n), Vector()), c[v][1] + sum((c[q][1] for q in n), Vector())) for v, n in nb_.items()}; [c.__setitem__(v, [a.normalized(), b_.normalized()]) for v, (a, b_) in t_.items()]
    r = bmesh.ops.extrude_edge_only(bm, edges=es); nv = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]
    for v in nv:
        s = next(e.other_vert(v) for e in v.link_edges if e.other_vert(v) in c); d, n = c[s]; v.co = s.co + d.normalized() * depth - n.normalized() * inn
    for g in r['geom']:
        if isinstance(g, bmesh.types.BMFace):
            for l in g.loops:          # reuse the texels of the hem itself
                s = l.vert if l.vert in c else next(e.other_vert(l.vert) for e in l.vert.link_edges if e.other_vert(l.vert) in c); src = [k for k in s.link_loops if k.face not in r['geom'] and k.face is not g]
                if src: l[uv].uv = src[0][uv].uv
    bm.to_mesh(o.data); bm.free(); return ob_to(o)

def cloth_ids(g, body, kind):
    f = g['f']; c = np.array([g['v0'][q].mean(0) for q in f]); W = np.array([g['w'][q].mean(0) for q in f]); J = body.J
    if kind == 'top':
        ids = np.where(c[:, 2] > J['chest'][1][2], 0, 1)
        for k, s in enumerate('LR'):
            A, E, H = J['arm' + s][1], J['fore' + s][1], J['hand' + s][1]; m = W[:, [BI[b + s] for b in ('arm', 'fore', 'twist', 'hand')]].sum(1) > .5; ax = (E - A) / np.linalg.norm(E - A); a2 = (H - E) / np.linalg.norm(H - E); L = np.linalg.norm(E - A); al = (c - A) @ ax; mid = np.where((al < L)[:, None], A + al[:, None] * ax, E + ((c - E) @ a2)[:, None] * a2); ids = np.where(m, 2 + k * 2 + (c[:, 2] < mid[:, 2]), ids)
    else:
        L = W[:, [BI[b + 'L'] for b in ('thigh', 'shin')]].sum(1); ids = np.where(c[:, 0] > 0, 0, 2) + (c[:, 2] < J['shinL'][1][2] * .5 + J['thighL'][1][2] * .5)
    return ids

# ---- atlas --------------------------------------------------------------------------------------------------------------------
def pack(P, res):
    """P: list of low parts with uv per loop and 'imp' (texel importance). Packs every island into one square."""
    V, F, U, o = [], [], [], 0
    for p in P:
        t = np.array(p['f']); uv = p['uv'].reshape(-1, 3, 2).astype(float); key = {}; par = list(range(len(t)))
        def find(a):
            while par[a] != a: par[a] = par[par[a]]; a = par[a]
            return a
        for i, (q, u) in enumerate(zip(t, uv)):
            for k in range(3):
                h = (q[k], round(u[k][0], 5), round(u[k][1], 5)); par[find(i)] = find(key.setdefault(h, i))
        r = np.array([find(i) for i in range(len(t))]); x = p['v'][t]; A3 = np.linalg.norm(np.cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0]), axis=1); d1, d2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; A2 = np.abs(d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0])
        for k in np.unique(r): m = r == k; s = np.sqrt(A3[m].sum() / max(A2[m].sum(), 1e-12)) * p.get('imp', 1); uv[m] = (uv[m] - uv[m].reshape(-1, 2).min(0)) * min(s, 50) + [len(U) * .0, 0]
        V.append(p['v']); F += (t + o).tolist(); U.append(uv.reshape(-1, 2)); o += len(p['v'])
    q = dict(v=np.concatenate(V), f=F, uv=np.concatenate(U) * .2); o = ob_from(q); active(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=4.0 / res, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT'); u = np.zeros(len(o.data.loops) * 2, 'f'); o.data.uv_layers[0].data.foreach_get('uv', u); bpy.data.objects.remove(o); u = u.reshape(-1, 2); k = 0
    for p in P: n = len(p['f']) * 3; p['uv'] = u[k:k + n]; k += n
    return P
def raster(P, res):
    """per texel: part, triangle, barycentric"""
    part = np.full((res, res), -1, int); tr = np.zeros((res, res), int); bc = np.zeros((res, res, 3))
    for pi, p in enumerate(P):
        uv = p['uv'].reshape(-1, 3, 2) * res - .5
        for ti, t in enumerate(uv):
            lo = np.maximum(np.floor(t.min(0)).astype(int) - 1, 0); hi = np.minimum(np.ceil(t.max(0)).astype(int) + 1, res - 1)
            if (hi < lo).any(): continue
            X, Y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); a, b, c = t; d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
            if abs(d) < 1e-9: continue
            u = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / d; v = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / d; w = 1 - u - v; h = 1 / np.sqrt(abs(d)) * .9; m = (u > -h) & (v > -h) & (w > -h); s = np.minimum(np.minimum(u, v), w)
            y, x = Y[m], X[m]; new = (part[y, x] < 0) | ((s[m] > 0)); y, x = y[new], x[new]; part[y, x] = pi; tr[y, x] = ti; bc[y, x] = np.stack([u[m], v[m], w[m]], 1)[new]
    return part, tr, bc
def tangent(p):
    """the frame three.js builds per triangle (perturbNormal2Arb), so the bake undoes exactly what the shader does"""
    t = np.array(p['f']); x = p['v'][t]; uv = p['uv'].reshape(-1, 3, 2); return x[:, 1] - x[:, 0], x[:, 2] - x[:, 0], uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]
def spread(img, mask, n=6):
    img = img.copy(); m = mask.copy()
    for _ in range(n):
        acc = np.zeros_like(img); cnt = np.zeros(m.shape)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)): s = np.roll(np.roll(m, dy, 0), dx, 1); acc += np.roll(np.roll(img, dy, 0), dx, 1) * s[..., None]; cnt += s
        new = ~m & (cnt > 0); img[new] = acc[new] / cnt[new][:, None]; m |= new
    return img
def bake(P, res, ao_dist=.10):
    part, tr, bc = raster(P, res); H = dict(pos=np.zeros((res, res, 3)), nrm=np.zeros((res, res, 3)), ao=np.ones((res, res)), cav=np.zeros((res, res)), tone=np.zeros((res, res)), aux=np.zeros((res, res, 3)), tn=np.zeros((res, res, 3)) + [0, 0, 1.]); sc = bpy.context.scene
    # occlusion on the detailed meshes, all of them present
    sc.world.light_settings.distance = ao_dist; sc.cycles.samples = 48; obs = []
    for p in P:
        h = p['hi']; o = view.mesh('hi', h.get('ao_v', h['v']), h['f'], view.mat('w', (.8, .8, .8))); o.data.color_attributes.new('ao', 'BYTE_COLOR', 'CORNER'); obs.append(o)
    for o, p in zip(obs, P):
        for o2, p2 in zip(obs, P): o2.hide_render = {p['kind'], p2['kind']} == {'jacket', 'tudung'}
        active(o); bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    for pi, (p, o) in enumerate(zip(P, obs)):
        h = p['hi']; me = o.data; L = np.array([l.vertex_index for l in me.loops]); c = np.zeros(len(L) * 4, 'f'); me.color_attributes['ao'].data.foreach_get('color', c); a = np.zeros(len(h['v'])); n = np.zeros(len(h['v'])); np.add.at(a, L, c.reshape(-1, 4)[:, 0]); np.add.at(n, L, 1); a /= np.maximum(n, 1)
        ht = np.array(tri(h['f'])); hn = vnorm(h['v'], h['f']); E = np.concatenate([ht[:, [0, 1]], ht[:, [1, 2]], ht[:, [2, 0]]]); el = h['v'][E[:, 1]] - h['v'][E[:, 0]]; ln = np.linalg.norm(el, axis=1) + 1e-9; k = (el * hn[E[:, 0]]).sum(1) / ln ** 2; cav = np.zeros(len(h['v'])); cn = np.zeros(len(h['v'])); np.add.at(cav, E[:, 0], k); np.add.at(cav, E[:, 1], -(el * hn[E[:, 1]]).sum(1) / ln ** 2); np.add.at(cn, E.ravel(), 1); cav /= np.maximum(cn, 1)
        for _ in range(2): s = np.zeros_like(cav); np.add.at(s, E[:, 0], cav[E[:, 1]]); np.add.at(s, E[:, 1], cav[E[:, 0]]); cav = .5 * cav + .5 * s / np.maximum(cn, 1)
        if p['kind'] in ('blouse', 'shirt', 'polo', 'jacket', 'trousers', 'bermudas', 'pants', 'collar'):          # a crease in the lifted pose is not dirt
            for _ in range(14): s = np.zeros_like(a); np.add.at(s, E[:, 0], a[E[:, 1]]); np.add.at(s, E[:, 1], a[E[:, 0]]); a = np.maximum(.4 * a + .6 * s / np.maximum(cn, 1), .5 * a)
        m = part == pi; ti, b = tr[m], bc[m]; f = np.array(p['f']); pos = (p['v'][f[ti]] * b[..., None]).sum(1); ln_ = vnorm(p['v'], p['f']); p['n'] = ln_; N = (ln_[f[ti]] * b[..., None]).sum(1); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
        tree = bvh(h['v'], ht); q, _, hi = near(tree, pos); T = h['v'][ht[hi]]; v0, v1, v2 = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0], q - T[:, 0]; d00, d01, d11, d20, d21 = [(x * y).sum(1) for x, y in ((v0, v0), (v0, v1), (v1, v1), (v2, v0), (v2, v1))]; den = d00 * d11 - d01 * d01 + 1e-18; bv = (d11 * d20 - d01 * d21) / den; bw = (d00 * d21 - d01 * d20) / den; hb = np.stack([1 - bv - bw, bv, bw], 1)
        g = lambda a: (a[ht[hi]] * (hb if a.ndim == 1 else hb[..., None])).sum(1); n2 = g(hn); n2 /= np.linalg.norm(n2, axis=1, keepdims=True) + 1e-12; flip = (n2 * N).sum(1) < -.2; n2[flip] = N[flip]; ks = p.get('nk', 1.0); n2 = n2 * ks + N * (1 - ks); n2 /= np.linalg.norm(n2, axis=1, keepdims=True) + 1e-12
        H['pos'][m] = pos; H['nrm'][m] = n2; H['ao'][m] = g(a); H['cav'][m] = g(cav); H['tone'][m] = g(h['tone']) if h.get('tone') is not None else 0
        if h.get('aux') is not None: H['aux'][m] = g(h['aux'])
        q0, q1, s0, s1 = [x[ti] for x in tangent(p)]; q1p = np.cross(q1, N); q0p = np.cross(N, q0); TT = q1p * s0[:, :1] + q0p * s1[:, :1]; BB = q1p * s0[:, 1:] + q0p * s1[:, 1:]; det = np.maximum((TT * TT).sum(1), (BB * BB).sum(1)); sc_ = np.where(det == 0, 0, 1 / np.sqrt(det + 1e-30))[:, None]; M = np.stack([TT * sc_, BB * sc_, N], 2); M += np.eye(3) * 1e-9
        w = np.linalg.solve(M, n2[..., None])[..., 0]; w[:, 2] = np.maximum(w[:, 2], .12); w[:, :2] = np.clip(w[:, :2], -2.2, 2.2); H['tn'][m] = w / np.linalg.norm(w, axis=1, keepdims=True)
    for o in obs: bpy.data.objects.remove(o)
    H['part'] = part; return H
