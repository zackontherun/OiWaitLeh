"""A neighbour's copy, close: ordinary, wrong, against the glass. Heads by the people artist (people_work/heads). usage: neigh.py scale spp who:frame ..."""
from heads import *
HD = '/home/user/htl/people_work/heads/'
#   d eye to face, keys (people artist's shapes), jaw = extra drop, grin = corners pulled past where corners go, glass = pressed, iris 0..1 swollen
F = {'stare': dict(d=.62, k={}, iris=0, p=0, at=-.03), 'near': dict(d=.46, k=dict(smile=.25), iris=.35, p=4, at=-.03),
     'wrong': dict(d=.52, k=dict(wrong=1.), grin=.15, jaw=0, iris=1, p=9, at=-.020, t=3), 'lunge': dict(d=.32, k=dict(wrong=1., open=.25), grin=.2, jaw=.05, iris=1, p=6, at=-.036, t=-6), 'last': dict(d=.185, k=dict(wrong=1., open=.55), grin=.25, jaw=.15, iris=1, p=3, at=-.030, t=-11),
     'press': dict(d=.47, k=dict(wrong=1., open=.1), grin=.2, jaw=.0, iris=1, p=0, at=-.045, t=7, glass=1, fog=.35), 'press2': dict(d=.43, k=dict(wrong=1., open=.7), grin=.3, jaw=.25, iris=1, p=0, at=-.050, t=11, glass=1, fog=.8)}
def warp(v, eye, mouth, grin, jaw):
    v = v.copy(); d = v - mouth; ax = np.abs(d[:, 0]); fr = smooth(d[:, 2], -.075, -.02)
    w = bump(d[:, 1] / 1.0, .020) * smooth(ax, .004, .024) * (1 - smooth(ax, .050, .085)) * fr; v[:, 0] += np.sign(d[:, 0]) * w * .020 * grin; v[:, 1] += w * .014 * grin; v[:, 2] -= w * .010 * grin          # corners go back and up, along the teeth
    low = smooth(-(d[:, 1] + .001), 0, .012) * fr * (1 - .75 * smooth(ax, .035, .075)); v[:, 1] -= low * .030 * jaw * (1 + .4 * smooth(-d[:, 1], .02, .06)); v[:, 2] -= low * .006 * jaw; v[:, 0] *= 1 - .10 * jaw * smooth(-d[:, 1], .015, .06) * fr; return v
def build(who, fr, scale=1., spp=48, res=(450, 800)):
    f = F[fr]; bpy.ops.wm.open_mainfile(filepath=f'{HD}{who}/head.blend'); [setattr(im, 'filepath', WORK + '/people_hair.webp') or (im.packed_file and im.unpack(method='REMOVE')) or im.reload() for im in bpy.data.images if 'people_hair' in im.name]; N0 = np.load(f'{HD}{who}/head.npz'); s = bpy.context.scene; [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.type != 'MESH']
    face, hr = bpy.data.objects['face_' + who], bpy.data.objects['hair_' + who]; eL, eR, er = N0['eyeL'], N0['eyeR'], float(N0['eye_radius']); mid = (eL + eR) / 2; V = {}
    for o in (face, hr):
        ks = o.data.shape_keys.key_blocks; n = len(o.data.vertices); g = lambda k: (lambda a: (k.data.foreach_get('co', a), a.reshape(-1, 3))[1])(np.zeros(n * 3, 'f')); r0 = g(ks['rest']); v = r0.astype(float).copy()
        for k, w in f['k'].items(): v += (g(ks[k]) - r0) * w
        V[o.name] = T(v); o.shape_key_clear()
    fv = V[face.name]; r = T(np.array([p.co[:] for p in face.data.vertices])); m0 = mid + [0, -.066, .012]; near = r[(np.abs(r[:, 0]) < .012) & (np.abs(r[:, 1] - m0[1]) < .012) & (r[:, 2] > mid[2] - .01)]; mouth = np.array([0, near[:, 1].mean(), near[:, 2].mean()]) if len(near) else m0
    piv = N0['head_joint']; Rm = eul(f['p'], 0, f.get('t', 0)); go = lambda v: piv + (v - piv) @ Rm.T
    for o in (face, hr): v = go(warp(V[o.name], mid, mouth, f.get('grin', 0), f.get('jaw', 0))); V[o.name] = v
    e = {q: go(np.array(x)) for q, x in (('L', eL), ('R', eR))}; m = (e['L'] + e['R']) / 2; plane = None
    if f.get('glass'):                                      # nose, forehead, lips and chin flatten on the glass
        plane = V[face.name][:, 2].max() - .021
        for o in (face, hr): v = V[o.name]; over = np.maximum(0, v[:, 2] - (plane - .006)); sq = plane - .0004 - .0056 * np.exp(-over / .0056); c = m + [0, -.04, 0]; v[:, :2] += (v[:, :2] - c[:2]) * (over * 5.5)[:, None]; v[:, 2] = np.where(over > 0, sq, v[:, 2])
    for o in (face, hr): o.data.vertices.foreach_set('co', B(V[o.name]).astype('f').ravel()); o.data.update()
    import bmesh; bm = bmesh.new(); bm.from_mesh(face.data); mi = [i for i, x in enumerate(face.data.materials) if x.name.startswith('eye')][0]; bmesh.ops.delete(bm, geom=[q for q in bm.faces if q.material_index == mi], context='FACES'); bm.to_mesh(face.data); bm.free()
    if 'custom_normal' in face.data.attributes: face.data.attributes.remove(face.data.attributes['custom_normal'])
    cam = np.array([m[0], m[1] + f['at'] + .02, (plane if plane else m[2] + .02) + f['d']])
    reset_keep((int(res[0] * scale), int(res[1] * scale)), spp)
    for o in (face,):                                       # living skin first, then the grey of the copy
        sk = [x for x in o.data.materials if x.name.startswith('skin')][0]; t = sk.node_tree; p = [n for n in t.nodes if n.type == 'BSDF_PRINCIPLED'][0]; bc = p.inputs['Base Color'].links[0].from_socket if p.inputs['Base Color'].links else None; wr = f['k'].get('wrong', 0)
        hsv = t.nodes.new('ShaderNodeHueSaturation'); hsv.inputs['Saturation'].default_value = 1 - .72 * wr; hsv.inputs['Value'].default_value = 1 - .12 * wr; t.links.new(bc, hsv.inputs['Color']); t.links.new(hsv.outputs[0], p.inputs['Base Color'])
        p.inputs['Subsurface Weight'].default_value = .22; p.inputs['Subsurface Radius'].default_value = (.008, .004, .0025); p.inputs['Subsurface Scale'].default_value = 1.; p.inputs['Coat Weight'].default_value = .18 + .25 * wr; p.inputs['Coat Roughness'].default_value = .28
    if f['iris'] >= 1: em = eye('ceye', iris=(.012, .010, .010), white=(.30, .25, .22), pupil=.60, irisr=.78, bloody=1., limb=(.003, .003, .003))
    else: em = eye('ceye', iris=(.075, .040, .022), white=(.50, .46, .42), pupil=.18 + .25 * f['iris'], irisr=.47, bloody=.5)
    for q in 'LR': ball(e[q], er * .985, nrmz(cam - e[q]), 64, 56, name='eye' + q, mat=em)
    J = f.get('jaw', 0) * .030 + f['k'].get('open', 0) * .012 + f['k'].get('wrong', 0) * .004; tm = teethmat(col=(.52, .46, .36), root=(.20, .13, .09)); wide = .027 + .008 * f.get('grin', 0)
    if f['k'].get('wrong'):                                 # more teeth than there is room for
        for k, up in ((0, 1), (1, -1)):
            c = mouth + [0, .0075 if up > 0 else -.0085 - J, -.0135]; TV, TF = tooth_row(c, wide * (1 if up > 0 else .93), .034, 22, .0100, up, 3 + k, rag=.10); mesh('t%d' % k, go(TV), TF, tm, 1, dict(rest=TV, g=np.tile(np.repeat(np.linspace(0, 1, 6), 7), 22)))
        TH = np.linspace(-1.4, 1.4, 30); q = np.array([[np.sin(a) * wide * 1.02, y, -.040 * (1 - np.cos(a))] for y in (.016, -.022 - J) for a in TH]) + mouth + [0, 0, -.020]; i = np.arange(30); mesh('throat', go(q), np.stack([i[:-1], i[1:], i[1:] + 30, i[:-1] + 30], 1), flat('thr', (.035, .008, .008), .4, coat=.4), 0)
    # cabin light on our side; behind it nothing
    light('AREA', m + [.07, .50, .42], m + [0, -.03, 0], 2.7, .42, (.76, .94, 1.0), .22); light('AREA', m + [-.42, -.30, .5], m, .30, .5, (.60, .85, 1.)); light('AREA', m + [.45, .2, -.4], m, 1.0, .25, (.70, .95, .92)); light('AREA', m + [.05, .4, 1.1], m, .35 if not f.get('glass') else .0001, .12, (1, .10, .05))
    if f.get('glass'): palm(who, m, plane, face); glass(m, plane, f.get('fog', .55))
    camera(cam, cam * [1, 1, 0] + np.array([0, -.004, 0]) + [0, 0, m[2]], 44 if f.get('glass') else 34 if f['d'] > .4 else 40 if f['d'] > .25 else 46, focus=(cam[2] - (plane if plane else m[2] + .008)), fstop=11 if f['d'] > .4 else 14)
def reset_keep(res, spp):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.device = 'CPU'; c.samples = spp; c.use_denoising = True; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.max_bounces = 6; c.transparent_max_bounces = 24; c.sample_clamp_indirect = 4; s.render.threads_mode = 'FIXED'; s.render.threads = int(os.environ.get('THREADS', 2)); s.render.resolution_x, s.render.resolution_y = res; s.render.resolution_percentage = 100; s.view_settings.view_transform = 'Raw'
    s.render.film_transparent = False; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'; s.render.image_settings.color_mode = 'RGBA'; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
def palm(who, m, plane, face):
    """an open hand flat on the glass, fingers a little too long, in the skin of whoever it is"""
    v0, sc = mh.build(dict(height=1.62, macro=dict(male=.4, age=50, race=dict(asian=1.), muscle=.45, weight=.3))); st = {f'finger{k}-{j}.R': 1.55 if k > 1 else 1.3 for k in range(1, 6) for j in (1, 2, 3)}; rots = {f'finger{k}-1.R': rot((0, 0, 1), (k - 3) * 7) for k in range(2, 6)}
    v, P, _ = pose(v0, rots, st); w = mh.joint(v0, 'wrist.R'); f_ = nrmz(P['finger3-3.R'] - P['wrist.R']); side = nrmz((P['finger2-1.R'] - P['finger5-1.R'])); side = nrmz(side - f_ * (side @ f_)); n = np.cross(f_, side); M = np.stack([side, f_, n]); fb = FB[(np.linalg.norm(v0[FB].mean(1) - w, axis=1) < .24) & (v0[FB].mean(1)[:, 1] < w[1] + .06)]
    q = (v - P['wrist.R']) @ M.T; ids = np.unique(fb); sgn = -1 if True else 1; q[:, 2] *= 1; a = eul(0, 0, -6); q = q @ a.T; q[:, 2] = q[:, 2] - q[ids, 2].max(); z = q[:, 2]; q[:, 2] = plane - .0005 - .011 * (1 - np.exp(z / .011)) - .35 * np.maximum(0, -z - .02); q[:, 0] += m[0] + .098; q[:, 1] += m[1] - .235
    base = dict(goh=(.44, .31, .23), rajan=(.20, .12, .075), sim=(.46, .31, .22), nurul=(.44, .29, .21))[who]; g = np.dot(base, [.3, .55, .15]); base = tuple(.45 * x + .5 * g for x in base); one_ = np.zeros(len(v)); mesh('palm', q, fb, skin('ps', base, tuple(x * .5 for x in base), tuple(x * .8 for x in base), tuple(x * .6 for x in base), wet=.3, sss=.2), 2, dict(rest=v0, m_red=one_, m_dark=one_, m_lip=one_, m_vein=one_ + .4))
def glass(m, z, fog):
    """scratched, and fogged by a breath that should not be there"""
    k = N('glass'); p = k.n('ShaderNodeNewGeometry'); X = k.n('ShaderNodeSeparateXYZ', {0: k.n('ShaderNodeVectorMath', {0: p, 1: tuple(B(m + [0, -.075, 0]))}, operation='SUBTRACT')}); r = k.n('ShaderNodeVectorMath', {0: k.n('ShaderNodeVectorMath', {0: k.n('ShaderNodeVectorMath', {0: p, 1: tuple(B(m + [0, -.075, 0]))}, operation='SUBTRACT'), 1: (1, 1, .8)}, operation='MULTIPLY')}, out=1, operation='LENGTH')
    n1 = k.noise(30, p, 5, .6); br = k.mul(k.map(k.add(r, k.mul(k.add(n1, -.5), .05)), .098, .040), fog); dr = k.map(k.voro(310, p), .30, .12); drip = k.map(k.noise(60, p, 2, stretch=(1, 1, .04)), .60, .66); br = k.mul(br, k.math('SUBTRACT', 1, k.mul(drip, .7)))
    sc = k.math('ABSOLUTE', k.add(k.noise(46, p, 2, .5, stretch=(1, 1, .10), dist=.4), -.5)); sm = k.mul(k.map(k.noise(7, p, 5), .45, .75), .07); al = k.add(k.add(k.mul(br, .62), k.mul(k.map(sc, .006, 0), .10)), sm)
    em = k.n('ShaderNodeBsdfDiffuse', {0: (.30, .34, .35)}); gl = k.n('ShaderNodeBsdfGlossy', {0: (.03, .03, .03), 1: .06}); tr = k.n('ShaderNodeBsdfTransparent', {0: (.86, .95, .92)}); a = k.n('ShaderNodeMixShader', {0: al, 1: tr, 2: em}); k.end(k.n('ShaderNodeAddShader', {0: a, 1: gl})); mesh('glass', np.array([[-.5, -.6, 0], [.5, -.6, 0], [.5, .6, 0], [-.5, .6, 0]]) + [m[0], m[1], z + .0006], [[0, 1, 2, 3]], k.m, flat=True)
if __name__ == '__main__':
    sc, spp = float(sys.argv[1]), int(sys.argv[2])
    for a in sys.argv[3:]: w, fr = a.split(':'); build(w, fr, sc, spp); png(shoot(f'{WORK}/n_{w}_{fr}'), f'{WORK}/n_{w}_{fr}.png'); print('frame', a, flush=True)
