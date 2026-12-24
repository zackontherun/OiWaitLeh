"""Heads, hands, hair, headwear, shoes, collars. Everything in bind pose, metres, y up. A part = dict(lo=(v,f,w,uv per loop or None), hi=(v,f,tone)|None, kind)."""
import bpy, numpy as np, mh, view, cloth, pose
from mathutils import Vector, bvhtree
from cloth import smooth01
B = mh.base(); BI = {b: i for i, b in enumerate(mh.BONES)}
rng = np.random.default_rng(7)
def tri(f): return [t for q in f for t in ([list(q)] if len(q) == 3 else [[q[0], q[k], q[k + 1]] for k in range(1, len(q) - 1)])]
def bvh(v, f): return bvhtree.BVHTree.FromPolygons([tuple(p) for p in v], [tuple(map(int, q)) for q in f])
def near(tree, P):
    o = [tree.find_nearest(Vector(p)) for p in P]; return np.array([q[0][:] for q in o]), np.array([q[1][:] for q in o]), np.array([q[2] for q in o])
def vnorm(v, f):
    N = np.zeros_like(v, float); t = np.array(tri(f)); a = v[t]; n = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); [np.add.at(N, t[:, k], n) for k in range(3)]; return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
def one(n, bone): w = np.zeros((n, len(BI))); w[:, BI[bone]] = 1; return w
def join(*P):
    V, F, T, o = [], [], [], 0
    for p in P: V.append(p[0]); F += [[i + o for i in q] for q in p[1]]; T.append(p[2] if len(p) > 2 else np.zeros(len(p[0]))); o += len(p[0])
    return np.concatenate(V), F, np.concatenate(T)
def mods(v, f, *ms):
    o = view.mesh('m', v, f)
    for t, kw in ms:
        m = o.modifiers.new('m', t)
        for k, x in kw.items(): setattr(m, k, x)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); r = view.T(np.array([p.co[:] for p in e.vertices])), [list(p.vertices) for p in e.polygons]; bpy.data.objects.remove(o); return r
def union(v, f, voxel=.003, smooth=2): return mods(v, f, ('REMESH', dict(mode='VOXEL', voxel_size=voxel)), ('SMOOTH', dict(factor=.5, iterations=smooth)))

# ---- skin -----------------------------------------------------------------------------------------------------------
class Head:
    def __init__(s, body):
        s.b = body; v = body.vb; s.v = v; J = body.Jb; s.eye = (J['eyeL'][1] + J['eyeR'][1]) / 2; f = B['f'][mh.group('body')]; s.neck = J['neck'][1]
        s.f = f[(v[f][:, :, 1].mean(1) > s.neck[1] - .02) & (np.abs(v[f][:, :, 0]).mean(1) < .15)]; s.tree = bvh(v, s.f); s.c = np.array([0, s.eye[1] + .025, s.eye[2] - .088]); top = v[np.unique(s.f)]; s.top = top[:, 1].max(); s.k = (s.top - s.eye[1]) / .115
        g = np.unique(B['f'][mh.group('helper-l-eye')]); e = v[g]; s.er = np.linalg.norm(e - J['eyeL'][1], axis=1).max()
        s.mouth = v[[491, 5342]].mean(0)
def skin_faces(body, kind, cutoff=None):
    f = B['f']; body_f = mh.group('body'); uvc = B['vt'][B['ft']].mean(1); J = body.Jb; c = body.vb[f].mean(1); inner = (uvc[:, 0] > .75) & (uvc[:, 1] < .15)
    if kind == 'head': m = (c[:, 1] > J['neck'][1][1] - .03) & (np.abs(c[:, 0]) < .13) & (body.limb(['armL', 'armR', 'clavL', 'clavR'])[f].mean(1) < .75) & (c[:, 1] > cutoff)
    elif kind == 'arm':
        m = np.zeros(len(f), bool)
        for s in 'LR':
            A, E, H = body.J['arm' + s][1], body.J['fore' + s][1], body.J['hand' + s][1]; La = np.linalg.norm(E - A); c0 = body.v[f].mean(1); wa = body.limb([b + s for b in ('arm', 'fore', 'twist', 'hand', 'fina', 'finb', 'idxa', 'idxb', 'thua', 'thub')])[f].mean(1) > .6
            d1 = (E - A) / La; d2 = (H - E) / np.linalg.norm(H - E); al = (c0 - A) @ d1; m |= wa & (np.where(al < La, al, La + np.maximum(0, (c0 - E) @ d2)) > cutoff)
    elif kind == 'leg': m = (c[:, 1] < cutoff) & (np.abs(c[:, 0]) < .3) & (body.limb(['shinL', 'shinR', 'footL', 'footR', 'toeL', 'toeR', 'thighL', 'thighR'])[f].mean(1) > .5)
    return np.nonzero(body_f & m & ~inner)[0]
def skin_part(body, kind, cutoff):
    q = skin_faces(body, kind, cutoff); i, inv = np.unique(B['f'][q], return_inverse=True); return dict(v=body.vb[i], f=inv.reshape(-1, 4).tolist(), w=body.w[i], uv=B['vt'][B['ft'][q]].reshape(-1, 2), ids=i)
def eye_part(h, s):
    c = h.b.Jb['eye' + s][1]; R = h.er * .985; V, F, U = [], [], []; n, m = 12, 6; V.append(c + [0, 0, R]); U.append((0, 0))
    for j in range(1, m + 1):
        a = j / m * 1.35
        for i in range(n): t = i / n * 2 * np.pi; V.append(c + R * np.array([np.sin(a) * np.cos(t), np.sin(a) * np.sin(t), np.cos(a)])); U.append((a * np.cos(t), a * np.sin(t)))
    for i in range(n): F.append([0, 1 + i, 1 + (i + 1) % n])
    for j in range(1, m):
        for i in range(n): a, b = 1 + (j - 1) * n, 1 + j * n; F.append([a + i, b + i, b + (i + 1) % n, a + (i + 1) % n])
    U = np.array(U) * R; return dict(v=np.array(V), f=F, w=one(len(V), 'eye' + s), uv=np.array([U[k] for q in F for k in q]), pu=np.array(U) / R)

# ---- hair -----------------------------------------------------------------------------------------------------------
LINE = dict(goh=[(0, .058), (30, .054), (55, .030), (70, -.004), (82, -.012), (95, .012), (118, .004), (135, -.045), (180, -.075)],
            rajan=[(0, .064), (25, .060), (48, .058), (60, .034), (70, -.002), (80, -.016), (92, .012), (115, .008), (135, -.035), (180, -.060)],
            sim=[(0, .080), (40, .070), (60, .040), (72, .004), (82, -.010), (95, .012), (118, .004), (135, -.038), (180, -.062)])
def hairline(who, h, P):
    a = np.degrees(np.abs(np.arctan2(P[..., 0], P[..., 2] - h.c[2]))); L = np.array(LINE[who]); return P[..., 1] - h.eye[1] - np.interp(a, L[:, 0], L[:, 1] * h.k)
def scalp_points(who, h, n, seed=1):
    r = np.random.default_rng(seed); t = np.array(tri(h.f)); a = h.v[t]; ar = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1); c = a.mean(1); ear = (np.abs(c[:, 0]) > .068 * h.k) & (np.abs(c[:, 2] - h.c[2]) < .03) & (c[:, 1] < h.eye[1] + .025); ar = ar * ((hairline(who, h, c) > -.004) & ~ear)
    k = r.choice(len(t), n * 6, p=ar / ar.sum()); u = r.random((n * 6, 2)); fl = u.sum(1) > 1; u[fl] = 1 - u[fl]; P = a[k, 0] + (a[k, 1] - a[k, 0]) * u[:, :1] + (a[k, 2] - a[k, 0]) * u[:, 1:]; P = P[hairline(who, h, P) > 0]
    N = P - h.c; N /= np.linalg.norm(N, axis=1, keepdims=True); keep = []; d = .55 * np.sqrt(ar.sum() / 2 / n)          # rough poisson
    for i, p in enumerate(P):
        if not keep or np.min(np.linalg.norm(P[keep] - p, axis=1)) > d: keep.append(i)
        if len(keep) >= n: break
    return P[keep], N[keep]
def outward(v, f):
    t = np.array(tri(f)); a = v[t] - v.mean(0); return (v, f) if (a[:, 0] * np.cross(a[:, 1], a[:, 2])).sum() > 0 else (v, [q[::-1] for q in f])
def tube(path, rad, sides=5, flat=None):
    path = np.asarray(path); n = len(path); T = np.gradient(path, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; ref = np.array([.31, .77, .55]) if flat is None else flat; V = []
    for i in range(n):
        x = np.cross(T[i], ref if np.ndim(ref) == 1 else ref[i]); x /= np.linalg.norm(x) + 1e-9; y = np.cross(x, T[i]); rx, ry = (rad[i], rad[i]) if np.ndim(rad[i]) == 0 else rad[i]
        for k in range(sides): a = 2 * np.pi * k / sides; V.append(path[i] + x * np.cos(a) * rx + y * np.sin(a) * ry)
    F = [[i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k] for i in range(n - 1) for k in range(sides)]
    return outward(np.array(V), F + [list(range(sides))[::-1], [(n - 1) * sides + k for k in range(sides)]])
def shell(who, h, off):
    k = hairline(who, h, h.v[h.f].mean(1)) > .004; P = h.v + (lambda n: n)((h.v - h.c) / (np.linalg.norm(h.v - h.c, axis=1, keepdims=True) + 1e-9)) * off; vv, ff, _ = cloth.submesh(P, h.f[k]); return mods(vv, ff.tolist(), ('SOLIDIFY', dict(thickness=off, offset=-1)))
def perm(h):
    """short set-and-perm: a few hundred real curls"""
    P, N = scalp_points('goh', h, 430, 3); r = np.random.default_rng(5); out = [(*shell('goh', h, .010), np.zeros(1))]; out[0] = (out[0][0], out[0][1], np.full(len(out[0][0]), -.6))
    for lay in (0, 1):
        for p, n in zip(P, N):
            if lay and r.random() < .15: continue
            up = smooth01((p[1] - h.eye[1]) / .07); back = smooth01((h.c[2] - p[2]) / .06); front = smooth01((p[2] - h.c[2] - .05) / .04); line = hairline('goh', h, p); hgt = (.007 + lay * (.010 + .010 * up * (1 - .5 * front) + .004 * back)) * (.55 + .45 * smooth01(line / .03))
            R = r.uniform(.0062, .0092); q = p + n * hgt; t = np.cross(n, r.normal(size=3)); t /= np.linalg.norm(t); b = np.cross(n, t); th = np.linspace(0, 2 * np.pi * r.uniform(1.1, 1.7), 15); ph = r.random() * 6; adv = np.linspace(-.5, .5, 15) * r.uniform(.006, .012)
            path = q + R * (np.cos(th + ph)[:, None] * n * .8 + np.sin(th + ph)[:, None] * t) + adv[:, None] * b; rad = .0030 * np.sin(np.linspace(.35, np.pi - .35, 15)) ** .5 * r.uniform(.8, 1.2); v, f = tube(path, rad); out.append((v, f, np.full(len(v), r.normal(0, .5) + .25 * lay)))
    return join(*out)
def swept(h, n=620):
    """side parting, combed back and still wet"""
    P, N = scalp_points('rajan', h, n, 11); r = np.random.default_rng(6); part = .030; s0 = shell('rajan', h, .005); out = [(*s0, np.full(len(s0[0]), -.5))]
    for p, nn in zip(P, N):
        up = smooth01((p[1] - h.eye[1] - .03) / .05); side = 1 if p[0] > part else -1; front = smooth01((p[2] - h.c[2] - .02) / .06)
        d = np.array([side * (.75 if side < 0 else .5) * up + 0, .15 * front * up - (1 - up) * .9, -.75 + .25 * front]) + r.normal(0, .10, 3); L = .012 + .022 * up; m = 7; q = p.copy(); path, nr = [], []; H = (.004 + .010 * up + .004 * front * up) * smooth01((hairline('rajan', h, p) + .006) / .025)
        for i in range(m):
            loc, nn2, _ = near(h.tree, [q]); nn2 = nn2[0]; nn2 = nn2 if nn2 @ (loc[0] - h.c) > 0 else -nn2; t = i / (m - 1); path.append(loc[0] + nn2 * (H * (np.sin(min(1, t * 1.6 + .12) * np.pi / 2)) + .001)); nr.append(nn2); d = d - nn2 * (d @ nn2); d /= np.linalg.norm(d) + 1e-9; q = loc[0] + d * L / (m - 1) * 1.6
        wd = r.uniform(.0030, .0048); tp = np.sin(np.linspace(.5, np.pi - .12, m)) ** .6; v, f = tube(path, [(wd * x, .0017 * x) for x in tp], 6, np.array(nr)); out.append((v, f, np.full(len(v), r.normal(0, .5))))
    return join(*out)
def moustache(h):
    r = np.random.default_rng(4); m = h.mouth; out = []
    for i in range(150):
        x = r.uniform(-1, 1); px = x * .027; y = m[1] + .0125 - .007 * x * x + r.uniform(-.0035, .004) * (1 - .4 * abs(x)); o = h.tree.ray_cast(Vector((px, y, m[2] + .1)), Vector((0, 0, -1)))
        if o[0] is None: continue
        p = np.array(o[0][:]); n = np.array(o[1][:]); n = n if n[2] > 0 else -n; d = np.array([.55 * np.sign(x) * min(1, abs(x) * 2 + .15), -.8, 0]) + r.normal(0, .12, 3); path = []
        for t in np.linspace(0, 1, 5): path.append(p + d * t * .0085 + n * (.0006 + .0026 * np.sin(t * 2.6)))
        v, f = tube(path, .0011 * np.array([.8, 1, 1, .8, .3]), 4); out.append((v, f, np.full(len(v), r.normal(0, .4))))
    return join(*out)

# ---- headwear ---------------------------------------------------------------------------------------------------------
def cap(h):
    n, m = 30, 9; k = h.k; V = []; hull = h.v[np.unique(h.f)]; hull = hull[hull[:, 1] > h.eye[1] + .012]
    def R(a, y):          # head outline seen from above, with room
        d = np.array([np.sin(a), np.cos(a)]); s = hull[hull[:, 1] > y - .012]; return ((s[:, [0, 2]] - h.c[[0, 2]]) @ d).max()
    y0 = lambda a: h.eye[1] + (.040 * (np.cos(a) * .5 + .5) + .004 * (.5 - .5 * np.cos(a))) * k; top = h.top + .011
    for j in range(m):
        t = j / m
        for i in range(n): a = 2 * np.pi * i / n; yb = y0(a); y = yb + (top - yb) * np.sin(t * np.pi / 2) ** 1.0; e = (1 - (np.sin(t * np.pi / 2)) ** 2.6) ** .5; r = (R(a, yb) + .007) * e; V.append([np.sin(a) * r, y + .004 * max(0, np.cos(a)) * np.sin(t * np.pi), h.c[2] + np.cos(a) * r])
    V.append([0, top + .001, h.c[2]]); F = [[j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i] for j in range(m - 1) for i in range(n)] + [[(m - 1) * n + i, (m - 1) * n + (i + 1) % n, m * n] for i in range(n)]
    crown = np.array(V), F; q, w = 13, 5; V = []
    for lay in (0, 1):
        for j in range(w):
            for i in range(q): u = i / (q - 1) * 2 - 1; a = u * 1.0; r0 = R(a, y0(a)) + .005; b = np.array([np.sin(a) * r0, y0(a) + .001, h.c[2] + np.cos(a) * r0]); t = j / (w - 1); ext = .066 * (1 - abs(u) ** 2.6) ** .6; V.append(b + [np.sin(a) * ext * t * .15, -.012 * t - .010 * t * u * u - .0035 * lay * (.4 + .6 * (t < 1)) * (1 - .9 * abs(u) ** 4), ext * t])
    g = lambda l, j, i: l * q * w + j * q + i; F = [[g(0, j, i), g(0, j, i + 1), g(0, j + 1, i + 1), g(0, j + 1, i)][::-1] for j in range(w - 1) for i in range(q - 1)] + [[g(1, j, i), g(1, j, i + 1), g(1, j + 1, i + 1), g(1, j + 1, i)] for j in range(w - 1) for i in range(q - 1)] + [[g(0, w - 1, i), g(0, w - 1, i + 1), g(1, w - 1, i + 1), g(1, w - 1, i)][::-1] for i in range(q - 1)]
    return crown, (np.array(V), F)
def tudung(h, jacket, sub=1, frames=70):
    """a plain cotton square, pinned under the chin, falling over the jacket"""
    J = h.b.Jb; hd = h.v[np.unique(h.f)]; pts = np.concatenate([hd, jacket['v'][np.abs(jacket['v'][:, 0]) < .19]]); n, m = 52, 26; ny = h.neck[1]; chin = h.mouth[1] - .036 * h.k; zc = h.c[2] + .01; top = h.top + .008
    bottom = lambda a: ny - (.155 * max(0, np.cos(a)) ** 2 + .125 * max(0, -np.cos(a)) + .035 * abs(np.sin(a))); V = np.zeros((m, n, 3)); Rm = np.zeros(n)
    for j in range(m):
        for i in range(n):
            a = 2 * np.pi * i / n; t = j / (m - 1); y = top - (top - (h.eye[1] + .02)) * (1 - np.cos(t / .36 * np.pi / 2)) if t < .36 else (h.eye[1] + .02) + (bottom(a) - h.eye[1] - .02) * (t - .36) / .64; s = pts[np.abs(pts[:, 1] - y) < .012] if y < h.eye[1] + .03 else pts[np.abs(pts[:, 1] - y + .010) < .004]; d = np.array([np.sin(a), np.cos(a)]); r = 0
            if len(s): q = s[:, [0, 2]] - [0, zc]; ang = np.abs((np.arctan2(q[:, 0], q[:, 1]) - a + np.pi) % (2 * np.pi) - np.pi); k = ang < .35; r = (q[k] @ d).max() if k.any() else 0; r = max(r, np.sqrt(max(0, 1 - max(0, (y - h.eye[1] - .03) / (h.top + .006 - h.eye[1] - .03)) ** 2.2)) * .076 * h.k) if y > h.eye[1] + .03 else r
            Rm[i] = max(Rm[i], (r + .011) if r else 0, .012 if j else 0); V[j, i] = [np.sin(a) * Rm[i], y, zc + np.cos(a) * Rm[i]]
    for _ in range(3): V[1:, :, [0, 2]] = (V[1:, :, [0, 2]] * 2 + np.roll(V, 1, 1)[1:, :, [0, 2]] + np.roll(V, -1, 1)[1:, :, [0, 2]]) / 4
    V[0] = [0, top, zc]; v = V.reshape(-1, 3); F = [[j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n] for j in range(m - 1) for i in range(n)]
    yt, yb = h.eye[1] + .044 * h.k, chin - .003; fc = np.array([0, (yt + yb) / 2]); rx, ry = .0560 * h.k, (yt - yb) / 2
    def ov(p): return np.hypot(p[..., 0] / rx, (p[..., 1] - fc[1]) / ry)
    F = [q for q in F if not (ov(v[q]).mean() < 1.0 and v[q][:, 2].mean() > h.c[2] + .02)]; cnt = {}
    for q in F:
        for a, b in zip(q, q[1:] + q[:1]): e = (min(a, b), max(a, b)); cnt[e] = cnt.get(e, 0) + 1
    rim = sorted({k for e, c in cnt.items() if c == 1 for k in e if chin - .05 < v[k][1] < h.eye[1] + .075 and v[k][2] > h.c[2] + .03})
    nb = {}; [nb.setdefault(a, []).append(b) or nb.setdefault(b, []).append(a) for (a, b), c in cnt.items() if c == 1 and a in set(rim) and b in set(rim)]; loop = [rim[0]]
    while True:
        nx = [q for q in nb[loop[-1]] if q not in loop]
        if not nx: break
        loop.append(nx[0])
    th = np.unwrap([np.arctan2(v[k][0] / rx, (v[k][1] - fc[1]) / ry) for k in loop]); even = th[0] + np.sign(th[-1] - th[0]) * np.linspace(0, 2 * np.pi, len(loop), endpoint=False); th = th * .25 + even * .75
    for k, a_ in zip(loop, th):
        p = v[k].copy(); x, y = rx * np.sin(a_), fc[1] + ry * np.cos(a_); o = h.tree.ray_cast(Vector((x, y, .5)), Vector((0, 0, -1))); z = o[0][2] if o[0] is not None else p[2]; z = max(z, h.mouth[2] - .030) if y < h.mouth[1] else z; v[k] = [x, y, z + .003]
    rimset = set(rim)
    o = view.mesh('t', v, F); bpy.context.view_layer.objects.active = o; o.select_set(True); g = o.vertex_groups.new(name='pin'); [g.add([int(k)], 1.0, 'REPLACE') for k in rim]; [g.add([int(k)], float(np.clip((v[k][1] - h.eye[1] - .035) / .03, 0, 1)), 'REPLACE') for k in range(len(v)) if k not in rimset and v[k][1] > h.eye[1] + .035]
    w = o.modifiers.new('w', 'WELD'); w.merge_threshold = 1e-4; bpy.ops.object.modifier_apply(modifier='w')
    if sub: s = o.modifiers.new('s', 'SUBSURF'); s.levels = sub; bpy.ops.object.modifier_apply(modifier='s')
    cols = [view.mesh('h', h.v, h.f), view.mesh('j', jacket['v'], jacket['f'])]
    for c in cols: c.modifiers.new('c', 'COLLISION'); c.collision.thickness_outer = .004; c.collision.cloth_friction = 6
    m = o.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 8; s.mass = .14; s.tension_stiffness = s.compression_stiffness = 10; s.shear_stiffness = 4; s.bending_stiffness = .25; s.shrink_min = -.035; s.vertex_group_mass = 'pin'; s.air_damping = 2; m.collision_settings.distance_min = .003; m.collision_settings.collision_quality = 3
    sc = bpy.context.scene; m.point_cache.frame_end = frames; sc.frame_end = frames; sc.frame_start = 1
    for f in range(1, frames + 1): sc.frame_set(f)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); r = view.T(np.array([p.co[:] for p in e.vertices])), [list(p.vertices) for p in e.polygons]; [bpy.data.objects.remove(x) for x in [o] + cols]; return r

# ---- shoes, collars ------------------------------------------------------------------------------------------------------
def foot_pts(body, s): i = np.unique(B['f'][mh.group('body')]); w = body.limb(['foot' + s, 'toe' + s])[i]; return body.vb[i[w > .5]]
def shoe(body, s, grow=.006, top=.075, sole=.018, toe=1.0, n=18, m=14):
    P = foot_pts(body, s); P = P[P[:, 1] < .13]; z0, z1 = P[:, 2].min() - grow, P[:, 2].max() + grow * toe; V = []; fl = P[:, 1].min()
    for i in range(n):
        t = (1 - np.cos(np.pi * i / (n - 1))) / 2; z = z0 + (z1 - z0) * t; sl = P[np.abs(P[:, 2] - np.clip(z, z0 + .02, z1 - .025)) < .016]; lo, hi = sl[:, 0].min(), sl[:, 0].max(); cx = (lo + hi) / 2; hw = (hi - lo) / 2 + grow; e = np.sqrt(max(0, 1 - max(0, (abs(t - .5) - .40) / .10) ** 2.2)); hw = hw * max(.12, e); H = min(top, sl[:, 1].max() - fl + grow) * max(.35, e ** .6) + .0
        for k in range(m):
            a = 2 * np.pi * k / m; c, q = np.cos(a), np.sin(a); x = np.sign(c) * abs(c) ** .75 * hw; y = q ** .85 * H if q > 0 else -abs(q) ** .35 * sole; V.append([cx + x * (1.04 if q <= .05 else 1), fl + y + .0, z])
    V = np.array(V); V[:, 1] += -V[:, 1].min(); F = [[i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k][::-1] for i in range(n - 1) for k in range(m)] + [list(range(m)), [(n - 1) * m + k for k in range(m)][::-1]]
    tz = body.Jb['toe' + s][1][2]; w = np.zeros((len(V), len(BI))); u = smooth01((V[:, 2] - tz + .02) / .04); w[:, BI['toe' + s]] = u; w[:, BI['foot' + s]] = 1 - u; F = outward(V, F)[1]; return dict(v=V, f=F, w=w)
def neck_loop(g, body, n=40):
    """the top edge of a garment, by angle round the neck"""
    cnt = {}
    for q in g['f']:
        for a, b in zip(q, q[1:] + q[:1]): e = (min(a, b), max(a, b)); cnt[e] = cnt.get(e, 0) + 1
    i = np.array(sorted({k for e, c in cnt.items() if c == 1 for k in e})); P = g['v'][i]; nk = body.Jb['neck'][1]; P = P[(np.linalg.norm(P - nk, axis=1) < .16) & (P[:, 1] > nk[1] - .10)]; c = np.array([0, nk[2] + .005]); a = np.arctan2(P[:, 0], P[:, 2] - c[1]); o = np.argsort(a); a, P = a[o], P[o]; A = np.linspace(-np.pi, np.pi, n, endpoint=False)
    return A, np.stack([np.interp(A, np.r_[a - 2 * np.pi, a, a + 2 * np.pi], np.r_[P[:, k], P[:, k], P[:, k]]) for k in range(3)], 1), c
def collar(g, body, stand=.020, fall=.032, point=.030, spread=.30, gap=.10, out=.016, n=44):
    """a turned-down collar on its stand, open at the front"""
    A, L, c = neck_loop(g, body, 72); a = np.linspace(gap, 2 * np.pi - gap, n); aa = (a + np.pi) % (2 * np.pi) - np.pi; P = np.stack([np.interp(aa, np.r_[A, np.pi], np.r_[L[:, k], L[0, k]]) for k in range(3)], 1); r = np.stack([np.sin(aa), 0 * aa, np.cos(aa)], 1); f = np.exp(-((np.abs(aa) - gap) / spread) ** 2)[:, None]; up = np.array([0, 1, 0]); rows = []
    rows.append(P - up * .010 + r * .001); rows.append(P + up * stand * .7 - r * .004); rows.append(P + up * stand - r * .004 * (1 - f) + r * .003); side = np.sign(aa)[:, None] * np.array([1, 0, 0])
    lo = P + up * (stand - fall) + r * out + f * (-up * point * .75 + side * point * .45 + r * .006); mid = (rows[-1] + lo) / 2 + r * .006 + up * .002; rows += [mid, lo, lo - r * .003 + up * .002, mid - r * .004]; V = np.concatenate(rows); k = len(rows)
    F = [[j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i][::-1] for j in range(k - 1) for i in range(n - 1)]; w = np.zeros((len(V), len(BI))); w[:, BI['chest']] = .8; w[:, BI['neck']] = .2; return dict(v=V, f=F, w=w)
def band(g, body, h=.022, out=.004, n=36, gap=0.0, lift=0.0):
    A, L, c = neck_loop(g, body, n); r = np.stack([np.sin(A), 0 * A, np.cos(A)], 1); up = np.array([0, 1, 0]); R = [L - up * .012 + r * out, L + up * h * .5 + r * out * .8, L + up * h - r * .002, L + up * (h - .002) - r * .006, L - r * .006]; V = np.concatenate(R); F = [[j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n] for j in range(4) for i in range(n)]; w = np.zeros((len(V), len(BI))); w[:, BI['chest']] = .75; w[:, BI['neck']] = .25; return dict(v=V, f=[q[::-1] for q in F], w=w)
def patch(body, sel, off, thick=.0):
    f = B['f'][mh.group('body')]; q = f[sel(body.vb[f].mean(1), body.nb[f].mean(1))]; i, inv = np.unique(q, return_inverse=True); return dict(v=body.vb[i] + body.nb[i] * off, f=inv.reshape(-1, 4).tolist(), w=body.w[i])
