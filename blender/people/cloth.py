"""Clothes: cut from MakeHuman's helper surface, eased out, draped by Blender's cloth solver while the arms come down."""
import bpy, bmesh, numpy as np, mh, pose, view
from mathutils import Vector
def smooth01(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
def close_hands(v):
    """MakeHuman spreads its fingers; people at rest do not"""
    _, W = mh.rig(); v = v.copy()
    for s in 'LR':
        base = {k: mh.joint(v, f'finger{k}-1.{s}') for k in range(1, 6)}; tip = {k: mh.joint(v, f'finger{k}-3.{s}', 'tail') for k in range(1, 6)}; wr = mh.joint(v, f'wrist.{s}'); d = {k: (tip[k] - base[k]) / np.linalg.norm(tip[k] - base[k]) for k in base}; mid = d[3] * .6 + d[4] * .4
        for k, t in ((2, .72), (4, .55), (5, .80), (1, .42)):
            g = d[k] * (1 - t) + mid * t; R = pose.rot_between(d[k], g); w = np.zeros(len(v))
            for j in (1, 2, 3):
                for i, x in W.get(f'finger{k}-{j}.{s}', []): w[i] += x
            m = w > 0; v[m] += (np.minimum(w[m], 1)[:, None]) * ((v[m] - base[k]) @ R.T + base[k] - v[m])
    return v
class Body:
    def __init__(s, spec, bind={}):
        s.spec = spec; s.v, s.scale = mh.build(spec); s.v = close_hands(s.v); s.J = mh.skeleton(s.v); s.w = mh.weights(); s.bindk = bind
        s.vb, s.Jb = pose.to_bind(s.v, s.J, s.w, 1, **bind); s.drop = s.vb[np.unique(mh.base()['f'][mh.group('body')]), 1].min(); B = mh.base()
        s.keys = [pose.to_bind(s.v, s.J, s.w, u, **bind)[0] for u in np.linspace(0, 1, 7)]
    def limb(s, x): return s.w[:, [mh.BONES.index(b) for b in x]].sum(1)
def grid_faces(sel): B = mh.base(); return B['f'][sel]
def submesh(v, f):
    i, inv = np.unique(f, return_inverse=True); return v[i], inv.reshape(f.shape), i

def garment(name, body, faces, ease, cuts=(), extend=None, pin=None, sub=1, frames=84, mass=.18, tension=12, bend=.6, grow=0., collide=.004, col_off=None, extra_col=None, post=None, self_col=False, damp=2., col_skip=None):
    """faces: (n,4) of helper-tights. ease(v)->new A-pose positions. cuts: [(co, no, bone set or None)] keeps the side the normal points away from.
    extend: [(selector(co)->bool on boundary verts, vector, rows, flare)]. Returns dict(v, f, w, v0, border)."""
    sc = bpy.context.scene; v0 = ease(body.v.copy()); vv, ff, idx = submesh(v0, faces)
    me = bpy.data.meshes.new(name); me.from_pydata(view.B(vv).tolist(), [], ff.tolist()); ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    for b in mh.BONES: ob.vertex_groups.new(name=b)
    W = body.w[idx]; bm = bmesh.new(); bm.from_mesh(me); dl = bm.verts.layers.deform.verify()
    for bv in bm.verts:
        for j in np.nonzero(W[bv.index] > 1e-3)[0]: bv[dl][int(j)] = float(W[bv.index, j])
    for co, no, bones in cuts:
        ids = None if bones is None else {mh.BONES.index(b) for b in bones}
        fs = [f for f in bm.faces if ids is None or sum(sum(x for k, x in v[dl].items() if k in ids) for v in f.verts) / len(f.verts) > .5]
        gs = set(fs); [gs.update(f.edges) for f in fs]; [gs.update(f.verts) for f in fs]
        bmesh.ops.bisect_plane(bm, geom=list(gs), dist=1e-4, plane_co=Vector(view.B(co)), plane_no=Vector(view.B(no)), clear_outer=True)
    for sel, vec, rows, flare in extend or []:
        for r in range(rows):
            es = [e for e in bm.edges if e.is_boundary and all(sel(view.T(np.array(v.co))) for v in e.verts)]
            ret = bmesh.ops.extrude_edge_only(bm, edges=es); nv = [g for g in ret['geom'] if isinstance(g, bmesh.types.BMVert)]
            c = np.mean([view.T(np.array(v.co)) for v in nv], 0)
            for v in nv:
                p = view.T(np.array(v.co)); o = p - c; o[1] = 0; q = p + np.array(vec) / rows + o * flare; v.co = Vector(view.B(q))
            sel = (lambda ids: (lambda p, ids=ids: any(np.abs(p - q).max() < 1e-4 for q in ids)))([view.T(np.array(v.co)) for v in nv])
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.to_mesh(me); bm.free()
    if sub:
        m = ob.modifiers.new('s', 'SUBSURF'); m.levels = sub; m.subdivision_type = 'CATMULL_CLARK'; bpy.context.view_layer.objects.active = ob; ob.select_set(True); bpy.ops.object.modifier_apply(modifier='s')
    n = len(me.vertices); co0 = view.T(np.array([v.co[:] for v in me.vertices])); w0 = np.zeros((n, len(mh.BONES)))
    for v in me.vertices:
        for g in v.groups: w0[v.index, g.group] = g.weight
    w0 /= np.maximum(w0.sum(1, keepdims=True), 1e-9)
    if pin is not None:
        g = ob.vertex_groups.new(name='pin'); pw = pin(co0)
        for i in np.nonzero(pw > 0)[0]: g.add([int(i)], float(pw[i]), 'REPLACE')
    # collider: helper surface through the keys
    tf = mh.base()['f'][mh.group('helper-tights')]
    if col_skip is not None: tf = tf[~col_skip(body.v[tf].mean(1))]
    _, cf, ci = submesh(body.v, tf); cm = bpy.data.meshes.new('col'); cn = bpy.data.objects.new('col', cm)
    off = np.zeros(len(ci)) if col_off is None else col_off(body.v[ci])
    def push(V):
        P = V[ci]; N = np.zeros_like(P); a = P[cf]; nn = np.cross(a[:, 2] - a[:, 0], a[:, 3] - a[:, 1]); [np.add.at(N, cf[:, k], nn) for k in range(4)]; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12; return P + N * off[:, None]
    cm.from_pydata(view.B(push(body.keys[0])).tolist(), [], cf.tolist()); sc.collection.objects.link(cn)
    cn.shape_key_add(name='b')
    for i, k in enumerate(body.keys[1:]): sk = cn.shape_key_add(name=str(i)); sk.data.foreach_set('co', view.B(push(k)).ravel())
    sks = cm.shape_keys; sks.use_relative = False; T1 = 32
    fr = [k.frame for k in sks.key_blocks]; sks.eval_time = fr[0]; sks.keyframe_insert('eval_time', frame=2); sks.eval_time = fr[-1]; sks.keyframe_insert('eval_time', frame=T1)
    cn.modifiers.new('c', 'COLLISION'); cn.collision.thickness_outer = collide; cn.collision.cloth_friction = 2.5
    extra = []
    for ev, ef in extra_col or []:
        eo = view.mesh('xc', ev, ef); eo.modifiers.new('c', 'COLLISION'); eo.collision.thickness_outer = collide; extra.append(eo)
    m = ob.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 8; s.mass = mass; s.tension_stiffness = s.compression_stiffness = tension; s.shear_stiffness = tension * .5; s.bending_stiffness = bend; s.tension_damping = s.compression_damping = 5; s.bending_damping = .5; s.air_damping = damp; s.shrink_min = -grow
    if pin is not None: s.vertex_group_mass = 'pin'; s.pin_stiffness = 1
    m.collision_settings.collision_quality = 3; m.collision_settings.distance_min = .003; m.collision_settings.use_self_collision = self_col; m.collision_settings.self_distance_min = .004
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames; sc.frame_start = 1; sc.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); e = ob.evaluated_get(dg).to_mesh(); out = view.T(np.array([v.co[:] for v in e.vertices])); fs = [list(p.vertices) for p in me.polygons]
    for o in [ob, cn] + extra: bpy.data.objects.remove(o)
    return dict(v=out, f=fs, w=w0, v0=co0)

def polar(body, y0, y1, sel, bins=36, c=(0, 0), q=.98):
    """outer radius by angle for body slices between y0 and y1"""
    v = body.v[sel]; k = (v[:, 1] > y0) & (v[:, 1] < y1); d = v[k][:, [0, 2]] - c; a = np.arctan2(d[:, 0], d[:, 1]); r = np.hypot(*d.T); R = np.zeros(bins)
    for i in range(bins):
        t = (i + .5) / bins * 2 * np.pi - np.pi; near = np.cos(a - t) > .97; R[i] = np.quantile(r[near], q) if near.any() else np.nan
    R = np.where(np.isnan(R), np.nanmean(R), R); K = np.array([1, 2, 3, 2, 1]) / 9; R = np.convolve(np.r_[R[-2:], R, R[:2]], K, 'valid')
    return lambda ang: np.interp((ang + np.pi) / (2 * np.pi) * bins - .5, np.arange(-1, bins + 1), np.r_[R[-1], R, R[0]])
