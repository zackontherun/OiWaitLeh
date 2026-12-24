"""Their things. Local frames: trolley origin = axle centre, +y up the frame, +z toward whoever pulls it. Parcel origin = middle of its foot. Bags hang from the origin."""
from assemble import *
import paint; from paint import rgb, mix, fbm, noise, bump
from PIL import Image
OUT = os.environ.get('PEOPLE_OUT', os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets')); RES = 1024; view.reset(); P = []; rg = np.random.default_rng(12)
S1 = parts.smooth01 if hasattr(parts, 'smooth01') else smooth01
def add(grp, kind, v, f, imp=1.0, hi=None, tris=None, ang=1.15, tone=None, uvp=None):
    v = np.asarray(v, float); p = smart(dict(v=v, f=[list(map(int, q)) for q in f]), ang) if uvp is None else dict(v=v, f=f, uv=uvp); lo = decimate(p, tris) if tris else ob_to(ob_from(p), False); lo.update(kind=kind, imp=imp, grp=grp, hi=hi or dict(v=v, f=f, tone=tone)); P.append(lo); return lo
def box(c, s, bev=.0): 
    v = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float) * np.array(s) / 2 + c; return v, [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]
def rod(a, b, r, n=6): return parts.tube(np.linspace(a, b, 2), [r, r], n)
def wheel(R, w, spokes, thick, solid):
    V, F, o = [], [], 0
    def put(v, f): nonlocal o; v, f = parts.outward(np.array(v), f); V.append(v); F.extend([[i + o for i in q] for q in f]); o += len(v)
    n, m = 22, 7; prof = [(R - .017, -w * .42), (R - .005, -w * .5), (R, -w * .25), (R, w * .25), (R - .005, w * .5), (R - .017, w * .42), (R - .021, 0)]; v = [[x, r * np.cos(2 * np.pi * i / n), r * np.sin(2 * np.pi * i / n)] for i in range(n) for r, x in prof]; put(np.array(v), [[i * m + k, i * m + (k + 1) % m, ((i + 1) % n) * m + (k + 1) % m, ((i + 1) % n) * m + k] for i in range(n) for k in range(m)])
    hub = [[x, .019 * np.cos(a), .019 * np.sin(a)] for x in (-w * .55, w * .55) for a in np.linspace(0, 2 * np.pi, 9)[:-1]]; put(np.array(hub), [[k, (k + 1) % 8, 8 + (k + 1) % 8, 8 + k] for k in range(8)] + [list(range(8))[::-1], list(range(8, 16))])
    for i in range(spokes):
        a = 2 * np.pi * i / spokes; d = np.array([0, np.cos(a), np.sin(a)]); t = np.array([0, -np.sin(a), np.cos(a)]); q = []
        for r, k in ((.012, 1.25), (R - .016, .85)):
            for sx, st in ((-1, -1), (-1, 1), (1, 1), (1, -1)): q.append(d * r + t * st * thick * k + np.array([sx * w * .22, 0, 0]))
        put(np.array(q), [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]])
    V = np.concatenate(V); return V, F
def bagbox(sx, sy, sz, y0, z0, seed, bulge=1.0, sub=4, pressure=1.6, relax=0):
    """a stuffed cloth bag: box, inflated by the cloth solver, so the creases are real"""
    v, f = box([0, y0 + sy / 2, z0], [sx, sy, sz]); o = view.mesh('b', v, f); active(o); r = np.random.default_rng(seed)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).z) > .1], cuts=1, use_grid_fill=True); bm.to_mesh(o.data); bm.free()
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = sub; m.subdivision_type = 'SIMPLE'; bpy.ops.object.modifier_apply(modifier='s'); co = view.T(np.array([x.co[:] for x in o.data.vertices])); g = o.vertex_groups.new(name='pin')
    for i, c in enumerate(co):
        edge = (abs(c[2] - (z0 + sz / 2)) < 1e-4) * (.9 if c[1] > y0 + sy - .05 or c[1] < y0 + .04 or abs(abs(c[0]) - sx / 2) < 1e-4 else .15); g.add([i], float(max(edge, .5 * (c[1] < y0 + .005))), 'REPLACE')
    c = o.modifiers.new('c', 'CLOTH'); s = c.settings; s.quality = 7; s.mass = .10; s.tension_stiffness = s.compression_stiffness = 40; s.shear_stiffness = 16; s.bending_stiffness = 1.2; s.use_pressure = True; s.uniform_pressure_force = pressure; s.shrink_min = -.02 * bulge; s.vertex_group_mass = 'pin'; s.air_damping = 4; c.point_cache.frame_end = 45; sc = bpy.context.scene; sc.frame_end = 45
    for i in range(1, 46): sc.frame_set(i)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); out = view.T(np.array([x.co[:] for x in e.vertices])), [list(q.vertices) for q in e.polygons]; bpy.data.objects.remove(o); return out[0], out[1], co
def droop(R, H, neck=.18, n=40, m=26, pleat=.10, k=9, seed=0, flat=.75, foot=.55):
    """a filled carrier bag hanging from its knot at the origin"""
    r = np.random.default_rng(seed); V = []; ph = r.random(3) * 6
    for j in range(m):
        t = j / (m - 1); up = np.clip(t / neck, 0, 1); body = np.sin(np.clip((t - neck * .3) / (1 - neck * .3), 0, 1) * np.pi / 2) ** .8; e = (1 - max(0, (t - .80) / .20) ** 2.4 * (1 - foot)) if t > .8 else 1; q = (.10 + .90 * body) * e
        for i in range(n):
            a = 2 * np.pi * i / n; pl = 1 + pleat * (1 - .75 * body) * np.sin(k * a + ph[0]) + pleat * .5 * np.sin((k // 2) * a + ph[1] + t * 4) * (.4 + .6 * (1 - body)) + .035 * np.sin(3 * a + 5 * t + ph[2]); V.append([np.sin(a) * R * q * pl, -H * t, np.cos(a) * R * q * pl * flat])
    V.append([0, -H * 1.0, 0]); return parts.outward(np.array(V), [[j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n] for j in range(m - 1) for i in range(n)] + [[(m - 1) * n + i, m * n, (m - 1) * n + (i + 1) % n] for i in range(n)])
def leaf(L, W, bend, cup):
    n = 6; V, F = [], []
    for i in range(n):
        t = i / (n - 1); w = W * np.sin(np.pi * min(1, t ** .75)) ** .9 * (1 - .15 * t) + .0015; a = bend * t; y = L * (np.sin(a) / bend if abs(bend) > 1e-3 else t); z = L * ((1 - np.cos(a)) / bend if abs(bend) > 1e-3 else 0)
        for s in (-1, 0, 1): V.append([s * w, y, z + cup * w * abs(s)])
    for i in range(n - 1): F += [[i * 3, i * 3 + 1, i * 3 + 4, i * 3 + 3], [i * 3 + 1, i * 3 + 2, i * 3 + 5, i * 3 + 4]]
    return np.array(V), F

R = .095
for g in ('goh', 'sim'):
    fr = [rod([s * .118, -.012, 0], [s * .118, .80, 0], .0075) for s in (-1, 1)] + [parts.tube([[-.118, .795, 0], [-.112, .835, .004], [-.085, .855, .006], [0, .858, .006], [.085, .855, .006], [.112, .835, .004], [.118, .795, 0]], [.0078] * 7, 6), rod([-.165, 0, 0], [.165, 0, 0], .006), rod([-.118, .10, 0], [.118, .10, 0], .006), rod([-.118, .60, 0], [.118, .60, 0], .006)]
    fr += [parts.tube([[s * .085, .03, 0], [s * .085, .022, -.16], [s * .085, -.088, -.175]], [.0065] * 3, 5) for s in (-1, 1)] + [rod([-.085, -.088, -.175], [.085, -.088, -.175], .0065), box([0, .028, -.085], [.24, .010, .175])]
    v, f, _ = parts.join(*fr); add('trolley_' + g, 'frame', v, f, .55, ang=1.3)
    v, f = parts.tube([[-.075, .857, .006], [0, .860, .006], [.075, .857, .006]], [.0135] * 3, 8); add('trolley_' + g, 'grip', v, f, .8)
    sy = .56 if g == 'goh' else .46; bv, bf, b0 = bagbox(.305, sy, .20, .035, -.112, 3 if g == 'goh' else 8, pressure=6.0 if g == 'goh' else 5.0); hh = dict(v=bv, f=bf, aux=b0); add('trolley_' + g, 'bag_' + g, bv, bf, 1.0, hi=hh, tris=620)
    if g == 'goh':          # the lid, folded over the front
        top = .035 + sy; n, m = 14, 9; V = []
        for j in range(m):
            t = j / (m - 1)
            for i in range(n):
                u = i / (n - 1) * 2 - 1; z = -.008 - .245 * min(1, t / .62); y = top + .032 * np.sin(min(1, t / .62) * np.pi) ** .8 * (1 - .25 * u * u) + .014 if t < .62 else top + .012 - (t - .62) / .38 * .17; zz = z - (.012 + .010 * np.sin((t - .62) / .38 * 2.6) if t > .62 else 0); V.append([u * (.168 + .004 * np.sin(9 * t)), y - .018 * abs(u) ** 6 + .003 * np.sin(6 * u + 5 * t), zz])
        F = [[j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i] for j in range(m - 1) for i in range(n - 1)]; v, f = parts.mods(np.array(V), F, ('SOLIDIFY', dict(thickness=.006, offset=0)), ('SUBSURF', dict(levels=1))); add('trolley_goh', 'lid', v, f, 1.0, tris=300, hi=dict(v=v, f=f))
        sv, sf = droop(.086, .245, seed=2, flat=.66, k=10); sv = sv @ pose_y(0).T if False else sv; off = np.array([-.150, .70, .045]); add('striped', 'stripe', sv, sf, 1.15, tris=420, hi=dict(v=sv, f=sf, aux=sv))
        ear = [parts.tube([[s * .010, -.012, 0], [s * .035, .035, .01 * s], [s * .012, .060, .0]], [(.012, .002), (.016, .002), (.004, .002)], 6) for s in (-1, 1)]; v, f, _ = parts.join(*ear); add('striped', 'stripe', v, f, .7, hi=dict(v=v, f=f, aux=v))
    else:
        leaves, stems = [], []; base = np.array([0, .035 + sy - .03, -.105])
        for i in range(30):
            a = i * 2.39996 + rg.uniform(-.3, .3); el = np.clip(1.25 - .034 * i + rg.uniform(-.15, .15), .12, 1.4); L = rg.uniform(.19, .27) * (1.0 if i < 18 else .85); st = rg.uniform(.13, .34) * (.55 + .45 * np.sin(el)) ; d = np.array([np.cos(a) * np.cos(el), np.sin(el), np.sin(a) * np.cos(el) * .85]); tip = base + d * st + [0, .035, 0]; stems.append(parts.tube([base + d * [.03, 0, .03], base + d * st * .5 + [0, .03, 0], tip], [.0055, .0045, .003], 4)); lv, lf = leaf(L, rg.uniform(.046, .062), rg.uniform(.7, 1.5), .35); y = d * .6 + np.array([0, .45, 0]); y /= np.linalg.norm(y); x = np.cross(y, [0, 1, 0]); x /= np.linalg.norm(x) + 1e-9; z = np.cross(x, y); z = z if z[1] < 0 else -z; x = np.cross(y, z); leaves.append((lv @ np.stack([x, y, z]) + tip, lf, np.full(len(lv), rg.normal())))
        v, f, t = parts.join(*leaves); add('trolley_sim', 'leaf', v, f, .75, hi=dict(v=v, f=f, tone=t), uvp=None, ang=1.5); v, f, _ = parts.join(*stems); add('trolley_sim', 'stem', v, f, .5)
v, f = wheel(R, .030, 8, .0045, False); add('wheel_black', 'black', v, f, 1.0, ang=1.0)
v, f = wheel(R - .003, .034, 5, .0100, True); add('wheel_red', 'red', v, f, 1.1, ang=1.0)
v, f = parts.mods(*box([0, .65, 0], [.25, 1.30, .125]), ('BEVEL', dict(width=.006, segments=2))); add('parcel', 'parcel', v, f, .95, ang=1.0)
sv, sf = droop(.105, .25, seed=5, flat=.8, k=11, pleat=.12); sv[:, 1] -= .055; add('supper', 'supper', sv, sf, 1.1, tris=520, hi=dict(v=sv, f=sf, aux=sv))
v, f, _ = parts.join(*[parts.tube([[s * .004, 0, 0], [s * .020, -.022, .004], [s * .012, -.060, 0]], [(.007, .0016), (.012, .0016), (.010, .003)], 6) for s in (-1, 1)]); add('supper', 'supper', v, f, .7, hi=dict(v=v, f=f, aux=v))
sv, sf = droop(.046, .150, neck=.25, n=26, m=20, seed=9, flat=.72, k=8, pleat=.14, foot=.7); sv[:, 1] -= .085; add('drink', 'drink', sv, sf, 1.4, tris=300, hi=dict(v=sv, f=sf, aux=sv))
v, f, _ = parts.join(parts.tube([[0, 0, 0], [.006, -.045, 0], [.001, -.088, 0]], [.0018] * 3, 4), parts.tube([[0, 0, 0], [-.006, -.045, .002], [-.001, -.088, 0]], [.0018] * 3, 4)); add('drink', 'string', v, f, .5)
v, f = parts.tube([[.004, -.135, .004], [.016, -.075, .010], [.030, -.012, .016], [.052, .004, .020]], [.0036] * 4, 6); add('drink', 'straw', v, f, .8)
log = print; log([(p['grp'], p['kind'], len(p['f'])) for p in P], sum(len(p['f']) for p in P)); pack(P, RES); gi = {g: k for k, g in enumerate(dict.fromkeys(p['grp'] for p in P))}
for p in P: p['off'] = np.array([3.0 * gi[p['grp']], 0, 0]); p['v'] = p['v'] + p['off']; p['hi']['v'] = np.asarray(p['hi']['v']) + p['off']
H = bake(P, RES, .08)
for i, p in enumerate(P): p['v'] = p['v'] - p['off']; H['pos'][H['part'] == i] -= p['off']
pickle.dump((P, H), open(f'{mh.WORK}/things_baked.pkl', 'wb'))
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'things_finish.py')).read())
