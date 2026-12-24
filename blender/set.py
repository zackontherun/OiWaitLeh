# HOLD THE LIFT: the set. Everything is modelled here and path traced from the game camera; the phone projects the pictures back on to light geometry.
#   bl/bin/python blender/set.py render land19 T,R,W,N [--w 640 --spp 48]     bl/bin/python blender/set.py geo
# Coordinates in this file are three.js coordinates (x right, y up, z toward us). blender = (x, -z, y).
import bpy, bmesh, sys, math, random, os, json, time
import numpy as np
ART = os.environ.get('ART', '/home/user/htl/art'); TEX = ART + '/tex/'
EYE = (0.0, 1.42, 6.0)
# frusta as tangents: half width, bottom, top
FR = { 'land': (.112, -.252, .126), 'cab': (.34, -.44, .46), 'lvl1': (.20, -.29, .24), 'front': (.40, -.34, .36), 'panel': None }
B = lambda p: (p[0], -p[2], p[1])
rnd = random.Random(1944)
BORDER = [None]; NUM = [19]; MASK = [False]; DIRT = [1.0]          # DIRT: how long since anybody cleaned

# ------------------------------------------------------------------------------------------------ node sugar
class M:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear()
        s._pos = None
    def n(s, type, inp=None, out=0, **kw):
        n = s.t.nodes.new(type)
        for k, v in kw.items(): setattr(n, k, v)
        for k, v in (inp or {}).items(): s.put(n.inputs[k], v)
        return n.outputs[out]
    def put(s, sock, v):
        if v is None: return
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sock)
        elif isinstance(v, (tuple, list)) and len(v) == 3 and sock.type == 'RGBA': sock.default_value = (*v, 1)
        elif isinstance(v, (int, float)) and sock.type == 'RGBA': sock.default_value = (v, v, v, 1)
        elif isinstance(v, (int, float)) and sock.type == 'VECTOR': sock.default_value = (v, v, v)
        else: sock.default_value = v
    @property
    def pos(s):
        if s._pos is None: s._pos = s.n('ShaderNodeNewGeometry')
        return s._pos
    @property
    def xyz(s):                                          # three-space x, y (up), z
        q = s.t.nodes.new('ShaderNodeSeparateXYZ'); s.t.links.new(s.pos, q.inputs[0]); return q.outputs[0], q.outputs[2], s.math('MULTIPLY', q.outputs[1], -1)
    def math(s, op, a, b=0, c=None, clamp=False):
        n = s.t.nodes.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp; s.put(n.inputs[0], a); s.put(n.inputs[1], b)
        if c is not None: s.put(n.inputs[2], c)
        return n.outputs[0]
    def mul(s, a, b): return s.math('MULTIPLY', a, b)
    def add(s, a, b): return s.math('ADD', a, b)
    def map(s, v, a, b, c=0, d=1): return s.n('ShaderNodeMapRange', {0: v, 1: a, 2: b, 3: c, 4: d}, clamp=True)
    def smooth(s, v, a, b, c=0, d=1): return s.n('ShaderNodeMapRange', {0: v, 1: a, 2: b, 3: c, 4: d}, clamp=True, interpolation_type='SMOOTHSTEP')
    def noise(s, scale, detail=4, rough=.55, vec=None, stretch=None, dist=0):
        v = vec or s.pos
        if stretch: v = s.n('ShaderNodeVectorMath', {0: v, 1: B2(stretch)}, operation='MULTIPLY')
        return s.n('ShaderNodeTexNoise', {'Vector': v, 'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': dist})
    def voro(s, scale, vec=None, out=0, feature='F1'): return s.n('ShaderNodeTexVoronoi', {'Vector': vec or s.pos, 'Scale': scale}, out=out, feature=feature)
    def mix(s, f, a, b, blend='MIX'):
        n = s.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = blend; s.put(n.inputs[0], f); s.put(n.inputs[6], a); s.put(n.inputs[7], b); return n.outputs[2]
    def bump(s, h, strength=.3, dist=.01, normal=None): return s.n('ShaderNodeBump', {'Strength': strength, 'Distance': dist, 'Height': h, 'Normal': normal})
    def img(s, file, u, v, clip=True, out=0, raw=False):
        c = s.n('ShaderNodeCombineXYZ', {0: u, 1: v, 2: 0}); im = bpy.data.images.load(TEX + file, check_existing=True)
        if raw: im.colorspace_settings.name = 'Non-Color'
        return s.n('ShaderNodeTexImage', {'Vector': c}, out=out, image=im, extension='CLIP' if clip else 'REPEAT')
    def uvimg(s, file, raw=False):
        im = bpy.data.images.load(TEX + file, check_existing=True)
        if raw: im.colorspace_settings.name = 'Non-Color'
        return s.n('ShaderNodeTexImage', {'Vector': s.n('ShaderNodeTexCoord', out=2)}, image=im, extension='EXTEND')
    def bsdf(s, col, rough=.6, metal=0, normal=None, **kw):
        i = {'Base Color': col, 'Roughness': rough, 'Metallic': metal}
        if normal is not None: i['Normal'] = normal
        i.update(kw); return s.n('ShaderNodeBsdfPrincipled', i)
    def out(s, sh): s.t.links.new(sh, s.t.nodes.new('ShaderNodeOutputMaterial').inputs[0]); return s.m
B2 = lambda p: (p[0], p[2], p[1])                         # scale vector three -> blender

EMIT = {}                                                  # light group -> list of (socket, strength)
LAMPS = {}                                                 # light group -> list of lamp objects
def emit(name, col, strength, group, tex=None, dark=(.02, .02, .02)):
    k = f'{name}'; m = bpy.data.materials.get(k)
    if m: return m
    b = M(k); c = b.uvimg(tex) if tex else col
    if name.startswith('diff'):
        x, y, z = b.xyz; fl = b.map(b.noise(3.2, 6, .7), .38, .72); edge = b.smooth(b.math('ABSOLUTE', x), .60, .36); c = b.mix(b.mul(fl, .55), c, (.42, .33, .17)); c = b.mix(b.map(b.voro(17), .055, .04), c, (.10, .08, .05)); c = b.mix(edge, b.mix(.55, c, (0, 0, 0)), c)
    e = b.t.nodes.new('ShaderNodeEmission'); b.put(e.inputs[0], c); e.inputs[1].default_value = strength; EMIT.setdefault(group, []).append((e.inputs[1], strength))
    return b.out(e.outputs[0])

# ------------------------------------------------------------------------------------------------ materials
MATS = {}
def mat(name):
    if name not in MATS: MATS[name] = globals()['m_' + name](M(name))
    return MATS[name]
def grime(b, y0=0, y1=.35):                                # dirt that climbs a wall from the floor and runs from the top
    x, y, z = b.xyz
    low = b.mul(b.smooth(y, y1 + .25, y0, 0, 1), b.map(b.noise(3.2, 6, .65), .35, .7))
    run = b.mul(b.map(b.noise(7, 5, .6, stretch=(1, .07, 1)), .56, .8), .8)
    spot = b.map(b.noise(1.3, 7, .7), .52, .8)
    return b.math('MINIMUM', b.add(b.add(low, b.mul(run, .45)), b.mul(spot, .35)), 1)
def paintwall(b, top, dado, split=1.12, rough=.62, orient='z'):
    x, y, z = b.xyz
    edge = b.add(split, b.mul(b.add(b.noise(18, 3), -.5), .006))
    c = b.mix(b.math('GREATER_THAN', y, edge), dado, top)
    pt = b.map(b.noise(.9, 2, .4), .50, .53); c = b.mix(b.mul(pt, .22), c, b.mix(.5, c, (.62, .60, .52)))        # patch of newer paint
    g = grime(b); c = b.mix(b.mul(g, min(.9, .62 * DIRT[0])), c, (.055, .050, .036))
    sc = b.map(b.noise(26, 4, .6, stretch=(1, .25, 1)), .66, .72); hand = b.mul(b.smooth(y, .75, 1.05), b.smooth(y, 1.5, 1.2)); c = b.mix(b.mul(b.mul(sc, .55), b.add(hand, .25)), c, (.12, .11, .09))
    chip = b.map(b.voro(7), .035, .02)
    c = b.mix(b.mul(chip, .8), c, (.33, .32, .29))
    n = b.bump(b.add(b.mul(b.noise(90, 3), .6), b.mul(b.noise(9, 4), 1.2)), .22, .006)
    return b.out(b.bsdf(c, b.add(rough, b.mul(b.noise(12, 3), .12)), normal=n))
def m_wall(b): return paintwall(b, (.60, .60, .50), (.185, .262, .232))
def m_pier(b):
    x, y, z = b.xyz; num = NUM[0]
    u = b.map(x, .01 - .142, .01 + .142, 0, 1); v = b.map(y, 1.43, 1.714, 0, 1)
    dig = b.math('MULTIPLY', b.img(f'num_{num}.png', u, v, raw=True), 1); face = b.math('GREATER_THAN', z, -2.66)
    c = b.mix(b.math('GREATER_THAN', y, 1.12), (.185, .262, .232), (.62, .62, .52))
    c = b.mix(b.mul(b.mul(dig, face), .93), c, (.022, .055, .048))
    g = grime(b, 0, .45); c = b.mix(b.mul(g, min(.9, .6 * DIRT[0])), c, (.06, .05, .035))
    ex = b.math('MAXIMUM', b.smooth(x, -.115, -.14), b.smooth(x, .135, .16)); ch = b.mul(ex, b.map(b.noise(11, 6, .7), .5, .56)); c = b.mix(ch, c, (.30, .29, .26))
    return b.out(b.bsdf(c, .55, normal=b.bump(b.add(b.noise(90, 3), b.mul(ch, -3)), .3, .005)))
def wet(b):                                                # where the rain has blown in: 1 = standing water
    x, y, z = b.xyz
    n = b.noise(.85, 4, .48, dist=.5)
    bias = b.add(b.mul(b.smooth(z, -1.9, -.2), .10), b.mul(b.smooth(z, -6.0, -8.6), .10))
    return b.smooth(b.add(n, bias), .515, .585)
def floor_common(b, c, base_rough, h):
    w = wet(b)
    if MASK[0]: return b.out(b.n('ShaderNodeEmission', {0: w, 1: 1.0}))
    damp = b.smooth(b.noise(.85, 4, .48, dist=.5), .36, .54)
    c = b.mix(b.mul(damp, .46), c, (0, 0, 0)); c = b.mix(b.mul(w, .30), c, (.0, .004, .004))
    r = b.add(b.mul(b.mul(damp, -.16), 1), base_rough); r = b.math('MAXIMUM', b.n('ShaderNodeMix', {0: w, 2: r, 3: .045}), .04)
    dry = b.math('SUBTRACT', 1, w)
    rip = b.mul(b.noise(9, 2, .4), .05)
    n = b.bump(b.add(b.mul(h, dry), rip), .5, .004)
    return b.out(b.bsdf(c, r, normal=n, **{'Specular IOR Level': b.n('ShaderNodeMix', {0: w, 2: .22, 3: .62})}))
def m_tile(b):                                              # old terrazzo cast in big bays, a brass strip gone black between them
    x, y, z = b.xyz
    c = b.mix(b.noise(1.7, 7, .62), (.17, .172, .145), (.285, .28, .235))
    for sc, lo, col, k in ((95, .74, (.50, .48, .41), .75), (95, .15, (.055, .055, .048), .75), (210, .80, (.40, .30, .20), .45)):
        sp = b.n('ShaderNodeSeparateColor', {0: b.voro(sc, out=1)}); m = b.math('GREATER_THAN', sp, lo) if lo > .5 else b.math('LESS_THAN', sp, lo); c = b.mix(b.mul(m, k), c, col)
    gx = b.math('PINGPONG', b.add(x, .12), .32); gz = b.math('PINGPONG', b.add(z, .10), .32); g = b.math('MAXIMUM', b.map(gx, .0055, .003), b.map(gz, .0055, .003)); c = b.mix(b.mul(g, .85), c, (.035, .032, .024))
    worn = b.mul(b.smooth(b.math('ABSOLUTE', b.add(x, -.05)), .5, .05), b.map(b.noise(3.1, 6, .65), .35, .7)); c = b.mix(b.mul(worn, .35), c, (.34, .33, .28))
    c = b.mix(b.mul(b.map(b.noise(2.3, 6, .65), .48, .74), .62 * DIRT[0]), c, (.045, .040, .028))
    return floor_common(b, c, .66, b.add(b.mul(g, -1.2), b.mul(b.noise(80, 4), .5)))
def m_screed(b):
    c = b.mix(b.noise(2.1, 7, .62), (.13, .135, .12), (.27, .27, .24)); c = b.mix(b.mul(b.map(b.noise(30, 4, .7), .55, .75), .4), c, (.07, .065, .05))
    crack = b.map(b.voro(1.6, feature='DISTANCE_TO_EDGE', vec=b.n('ShaderNodeVectorMath', {0: b.pos, 1: b.n('ShaderNodeTexNoise', {'Vector': b.pos, 'Scale': 5, 'Detail': 5}, out=1)}, operation='ADD')), .006, .0); c = b.mix(b.mul(crack, .5), c, (.03, .03, .025))
    return floor_common(b, c, .72, b.add(b.noise(60, 4), b.mul(crack, -2)))
def m_stair(b):
    x, y, z = b.xyz
    c = b.mix(b.noise(4, 7, .65), (.20, .20, .175), (.36, .355, .31)); worn = b.mul(b.smooth(b.math('ABSOLUTE', b.add(x, .5)), .34, .1), .35); c = b.mix(worn, c, (.42, .41, .37))
    side = b.smooth(b.math('ABSOLUTE', b.add(x, .5)), .3, .45); c = b.mix(b.mul(side, .6), c, (.05, .045, .035))
    c = b.mix(b.mul(b.map(b.noise(9, 6, .7), .5, .75), .55), c, (.06, .055, .04))
    r = b.map(b.noise(1.6, 4), .4, .6, .28, .7)
    return b.out(b.bsdf(c, r, normal=b.bump(b.noise(70, 4), .35, .005)))
def m_nosing(b):
    x, y, z = b.xyz; c = b.mix(b.smooth(b.math('ABSOLUTE', b.add(x, .5)), .30, .08), (.52, .40, .10), (.30, .285, .25)); c = b.mix(b.map(b.noise(24, 5, .7), .5, .7), c, (.09, .08, .06)); return b.out(b.bsdf(c, .5))
def m_ceil(b):
    c = b.mix(b.map(b.noise(1.6, 7, .7), .5, .8), (.50, .50, .44), (.16, .15, .12)); return b.out(b.bsdf(c, .8, normal=b.bump(b.noise(60, 4), .3, .006)))
def m_concrete(b):
    c = b.mix(b.noise(3, 7, .65), (.16, .16, .145), (.34, .33, .30)); c = b.mix(b.mul(grime(b), .5), c, (.05, .045, .035)); return b.out(b.bsdf(c, .75, normal=b.bump(b.noise(45, 5), .4, .006)))
def steel(b, tint=(.50, .52, .51), axis='y', scratch=True, rub=True, base=.34):
    x, y, z = b.xyz
    st = {'y': (60, .5, 60), 'x': (.5, 60, .5), 'z': (60, 60, .5)}[axis]
    br = b.noise(5, 4, .6, stretch=st); fine = b.noise(16, 3, .6, stretch=st)
    c = b.mix(b.mul(b.add(b.mul(br, .6), b.mul(fine, .4)), 1), tuple(t * .72 for t in tint), tuple(min(1, t * 1.18) for t in tint))
    smear = b.map(b.noise(3.4, 6, .62, dist=.6), .42, .72); r = b.add(b.add(base, b.mul(smear, .16)), b.mul(fine, .06)); c = b.mix(b.mul(smear, .30), c, (.20, .195, .17))
    if rub:
        hand = b.mul(b.smooth(y, .78, 1.02), b.smooth(y, 1.42, 1.14)); h = b.mul(hand, b.map(b.noise(4, 4, .6), .32, .62)); c = b.mix(b.mul(h, .75), c, (.90, .90, .85)); r = b.add(r, b.mul(h, -.14))
        low = b.mul(b.smooth(y, .45, .0), b.map(b.noise(6, 6, .7), .38, .7)); c = b.mix(b.mul(low, .75), c, (.085, .075, .055)); r = b.add(r, b.mul(low, .3))
    hgt = b.add(b.mul(fine, .5), b.mul(br, .4))
    if scratch:
        u = b.add(b.mul(b.add(x, z), .95), .1); s = b.img('scratch.png', u, b.mul(y, .95), clip=False, raw=True); m = b.mul(s, b.smooth(y, 1.9, 1.4)); c = b.mix(b.mul(m, .75), c, (.93, .93, .88)); hgt = b.add(hgt, b.mul(s, -2.2))
    n = b.bump(hgt, .10, .002); n = b.bump(b.noise(2.2, 2, .4), .05, .03, normal=n)
    dn = b.n('ShaderNodeVectorMath', {0: b.pos, 1: B((.79, .58, .10))}, operation='DISTANCE', out=1); n = b.bump(b.smooth(dn, .11, .0), -.55, .02, normal=n)
    return b.out(b.bsdf(c, b.add(r, .06), .82, normal=n, Anisotropic=.45))
def m_steel(b): return steel(b)
def m_steel_x(b): return steel(b, axis='x', rub=False)
def m_door(b): return steel(b, tint=(.46, .485, .475), base=.30)
def m_steel_dull(b): return steel(b, tint=(.36, .37, .36), rub=False, scratch=False, base=.42)
def m_chrome(b): return b.out(b.bsdf(b.mix(b.noise(30, 4), (.55, .56, .54), (.78, .78, .74)), b.map(b.noise(14, 4), .3, .7, .12, .3), 1.0))
def m_railsteel(b): return b.out(b.bsdf(b.mix(b.map(b.noise(22, 5, .7), .52, .68), (.56, .57, .54), (.16, .11, .07)), b.map(b.noise(14, 4), .3, .7, .24, .5), .85))
def m_paperalpha(b): im = bpy.data.images.load(TEX + 'tags.png', check_existing=True); return b.out(b.n('ShaderNodeMixShader', {0: b.n('ShaderNodeTexImage', {'Vector': b.n('ShaderNodeTexCoord', out=2)}, out=1, image=im, extension='EXTEND'), 1: b.n('ShaderNodeBsdfTransparent'), 2: b.bsdf(b.uvimg('tags.png'), .8)}))
def m_black(b): return b.out(b.bsdf((.012, .013, .013), .25))
def m_rubber(b): return b.out(b.bsdf((.018, .018, .017), .7))
def m_glassdark(b): return b.out(b.bsdf((.006, .008, .008), .09, **{'Specular IOR Level': .7}))
def m_sillmetal(b):
    x, y, z = b.xyz; gr = b.math('PINGPONG', b.mul(z, 1), .009); c = b.mix(b.noise(40, 5, .7, stretch=(.2, 1, 3)), (.42, .42, .39), (.86, .85, .80)); c = b.mix(b.mul(b.map(b.noise(7, 6, .7), .5, .75), .6), c, (.10, .09, .07))
    return b.out(b.bsdf(c, b.map(b.noise(9, 4), .3, .7, .18, .42), 1.0, normal=b.bump(gr, .7, .01)))
def m_yellow(b):
    x, y, z = b.xyz; c = b.mix(b.noise(18, 5, .7), (.62, .42, .06), (.78, .56, .12)); w = b.map(b.add(b.noise(16, 7, .72), b.mul(b.smooth(b.math('ABSOLUTE', x), .42, .05), .13)), .55, .60); c = b.mix(w, c, (.13, .13, .12)); return b.out(b.bsdf(c, .5))
def m_vinyl(b):
    x, y, z = b.xyz; sp = b.n('ShaderNodeSeparateColor', {0: b.voro(210, out=1)}); c = b.mix(b.math('GREATER_THAN', sp, .80), (.050, .056, .052), (.17, .175, .155)); c = b.mix(b.mul(b.math('LESS_THAN', sp, .07), .7), c, (.24, .22, .16))
    tr = b.mul(b.smooth(b.math('ABSOLUTE', x), .62, .1), b.map(b.noise(3, 6, .65), .3, .7)); c = b.mix(b.mul(tr, .33), c, (.17, .165, .14)); c = b.mix(b.mul(b.map(b.noise(5, 7, .7), .5, .75), .55), c, (.022, .02, .016))
    w = b.mul(b.smooth(b.add(b.noise(1.5, 3, .5, dist=.5), b.mul(b.smooth(z, 1.3, .15), .13)), .50, .70), b.smooth(z, 2.2, .9)); c = b.mix(b.mul(w, .4), c, (0, 0, 0))
    r = b.n('ShaderNodeMix', {0: w, 2: b.map(b.noise(8, 5), .3, .7, .30, .52), 3: .06}); return b.out(b.bsdf(c, r, normal=b.bump(b.mul(b.noise(140, 3), b.math('SUBTRACT', 1, w)), .2, .002)))
def m_gatepaint(b): return b.out(b.bsdf(b.mix(b.map(b.noise(35, 5, .7), .55, .68), (.30, .33, .29), (.10, .06, .035)), .45, normal=b.bump(b.noise(120, 3), .2, .002)))
def m_woodoor(b):
    c = b.mix(b.noise(5, 6, .6, stretch=(6, .5, 1)), (.105, .058, .030), (.20, .115, .06)); return b.out(b.bsdf(c, .4, normal=b.bump(b.noise(9, 5, stretch=(9, .5, 1)), .15, .003)))
def m_doorframe(b): return b.out(b.bsdf(b.mix(b.map(b.noise(12, 5, .7), .5, .75), (.24, .30, .26), (.08, .08, .06)), .5))
def m_pvc(b): return b.out(b.bsdf(b.mix(b.map(b.noise(8, 5, .7), .45, .8), (.48, .47, .41), (.17, .155, .12)), .5))
def m_flatwall(b): return b.out(b.bsdf(b.mix(b.noise(1.8, 4), (.62, .50, .34), (.72, .60, .42)), .8))
def m_curtain(b):
    x, y, z = b.xyz; c = b.mix(b.math('PINGPONG', b.mul(x, 1), .035), (.10, .20, .17), (.10, .20, .17)); return b.out(b.bsdf(c, .9))
def solid(c, r=.55, var=.35, metal=0):
    def f(b): return b.out(b.bsdf(b.mix(b.map(b.noise(14, 5, .65), .4, .8), c, tuple(v * (1 - var) for v in c)), r, metal, normal=b.bump(b.noise(60, 3), .12, .003)))
    return f
m_terracotta = solid((.24, .095, .045), .8, .5); m_potgreen = solid((.05, .13, .10), .35); m_potwhite = solid((.52, .50, .44), .4); m_tin = solid((.42, .40, .34), .35, .6, .8); m_soil = solid((.03, .022, .015), .9)
m_stoolpale = solid((.50, .50, .46), .42, .35); m_hornpaint = solid((.40, .42, .40), .5, .45, .2); m_altarwood = solid((.20, .105, .045), .45, .45); m_glassbulb = solid((.42, .40, .34), .2, .2); m_stool = solid((.10, .24, .30), .38, .2); m_shoe1 = solid((.03, .03, .032), .55); m_shoe2 = solid((.36, .35, .32), .7); m_shoe3 = solid((.13, .08, .05), .55); m_slip = solid((.06, .14, .20), .6)
m_bikeframe = solid((.05, .11, .15), .3, .3); m_tyre = solid((.012, .012, .012), .8); m_cloth1 = solid((.46, .46, .42), .9, .25); m_cloth2 = solid((.12, .20, .26), .9, .25); m_cloth3 = solid((.42, .33, .20), .9, .25); m_bamboo = solid((.40, .29, .13), .5, .5)
m_paperstack = solid((.44, .42, .36), .9, .3); m_string = solid((.18, .42, .34), .6); m_umb = solid((.045, .06, .10), .45, .3); m_mosaic0 = solid((.3, .3, .3)); m_grass = solid((.02, .035, .015), .9); m_tar = solid((.03, .031, .033), .5)
m_boxsteel = solid((.30, .33, .32), .42, .35, .75); m_ply = solid((.30, .20, .10), .75, .35); m_navy = solid((.018, .028, .055), .85, .3); m_red = solid((.55, .018, .012), .38, .2); m_wheelgrey = solid((.06, .06, .06), .6)
def m_leaf(b):
    r = b.n('ShaderNodeObjectInfo', out=5); c = b.mix(b.noise(9, 3), (.030, .080, .028), (.085, .17, .05)); return b.out(b.bsdf(c, .32, **{'Specular IOR Level': .6, 'Subsurface Weight': 0}))
def m_leafpale(b): return b.out(b.bsdf(b.mix(b.noise(30, 3), (.10, .19, .06), (.32, .36, .14)), .35))
def m_stripe(b):
    x, y, z = b.xyz; s = b.math('GREATER_THAN', b.math('PINGPONG', b.add(x, b.mul(z, .55)), .02), .010); return b.out(b.bsdf(b.mix(s, (.62, .63, .62), (.03, .09, .28)), .4))
def m_mosaic(b):
    v = b.n('ShaderNodeSeparateColor', {0: b.voro(34, out=1)}); c = b.mix(v, (.14, .22, .20), (.50, .47, .38)); c = b.mix(b.math('GREATER_THAN', v, .86), c, (.36, .20, .08)); g = b.map(b.voro(34, feature='DISTANCE_TO_EDGE'), .05, .02); c = b.mix(g, c, (.09, .085, .07)); return b.out(b.bsdf(c, .32, normal=b.bump(g, -.3, .003)))
def pic(name, file, rough=.5, em=0, raw=False):
    if name in bpy.data.materials: return bpy.data.materials[name]
    b = M(name); c = b.uvimg(file); return b.out(b.bsdf(b.mix(b.mul(b.map(b.noise(9, 5, .7), .5, .8), .35), c, (.12, .10, .07)), rough))
def etched(name, file, base=(.47, .48, .47), ink=(.03, .03, .03)):
    if name in bpy.data.materials: return bpy.data.materials[name]
    b = M(name); a = b.mul(b.uvimg(file, raw=True), b.map(b.noise(40, 4, .7), .30, .42)); return b.out(b.n('ShaderNodeMixShader', {0: b.mul(a, .9), 1: b.n('ShaderNodeBsdfTransparent'), 2: b.bsdf(ink, .5)}))


# ------------------------------------------------------------------------------------------------ geometry
COL = {}                                                   # export layer -> objects
LAYER = ['base']
def put(name, verts, faces, m, bevel=0, smooth=False, uvs=None, layer=None, seg=2, shade=True):
    me = bpy.data.meshes.new(name); me.from_pydata([B(v) for v in verts], [], faces); me.update()
    if uvs:
        l = me.uv_layers.new()
        for i, uv in enumerate(uvs): l.data[i].uv = uv
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat(m) if isinstance(m, str) else m)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    if bevel:
        bv = o.modifiers.new('b', 'BEVEL'); bv.width = bevel; bv.segments = seg; bv.limit_method = 'ANGLE'; bv.harden_normals = False
    o['tag'] = layer or LAYER[0]; COL.setdefault(o['tag'], []).append(o)
    return o
def normals(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def box(x0, x1, y0, y1, z0, z1, m, bevel=.004, name='box', **k):
    x0, x1 = sorted((x0, x1)); y0, y1 = sorted((y0, y1)); z0, z1 = sorted((z0, z1))
    v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    return normals(put(name, v, f, m, min(bevel, (x1 - x0) / 2.2, (y1 - y0) / 2.2, (z1 - z0) / 2.2), **k))
def quad(a, b, c, d, m, name='quad', **k): return put(name, [a, b, c, d], [(0, 1, 2, 3)], m, uvs=[(0, 0), (1, 0), (1, 1), (0, 1)], **k)
def cyl(p, q, r, m, seg=12, r2=None, caps=True, name='cyl', **k):
    import mathutils as mu
    p, q = mu.Vector(p), mu.Vector(q); d = (q - p).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); r2 = r if r2 is None else r2; v = []
    for c, rr in ((p, r), (q, r2)):
        for i in range(seg): a = 2 * math.pi * i / seg; v.append(tuple(c + (u * math.cos(a) + w * math.sin(a)) * rr))
    f = [(i, (i + 1) % seg, seg + (i + 1) % seg, seg + i) for i in range(seg)]
    if caps: f += [tuple(range(seg - 1, -1, -1)), tuple(range(seg, 2 * seg))]
    o = put(name, v, f, m, **k)
    for pl in o.data.polygons: pl.use_smooth = len(pl.vertices) == 4
    return normals(o)
def pipe(pts, r, m, seg=8, **k):
    for a, b in zip(pts, pts[1:]): cyl(a, b, r, m, seg, **k)
def lathe(cx, cz, prof, m, seg=20, y0=0, **k):              # prof: [(r, y)]
    v = []; f = []
    for r, y in prof:
        for i in range(seg): a = 2 * math.pi * i / seg; v.append((cx + r * math.cos(a), y0 + y, cz + r * math.sin(a)))
    for j in range(len(prof) - 1):
        for i in range(seg): i2 = (i + 1) % seg; f.append((j * seg + i, j * seg + i2, (j + 1) * seg + i2, (j + 1) * seg + i))
    f.append(tuple(range(seg))); f.append(tuple((len(prof) - 1) * seg + i for i in range(seg)))
    o = put('lathe', v, f, m, **k)
    for pl in o.data.polygons: pl.use_smooth = len(pl.vertices) == 4
    return normals(o)
def torus(c, R, r, m, axis='x', seg=24, s2=8, **k):
    v = []; f = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        for j in range(s2):
            t = 2 * math.pi * j / s2; q = R + r * math.cos(t); p = (r * math.sin(t), q * math.sin(a), q * math.cos(a))
            if axis == 'y': p = (p[1], p[0], p[2])
            if axis == 'z': p = (p[1], p[2], p[0])
            v.append((c[0] + p[0], c[1] + p[1], c[2] + p[2]))
    for i in range(seg):
        for j in range(s2): f.append((i * s2 + j, ((i + 1) % seg) * s2 + j, ((i + 1) % seg) * s2 + (j + 1) % s2, i * s2 + (j + 1) % s2))
    return normals(put('torus', v, f, m, smooth=True, **k))
def lamp(kind, loc, col, power, group, size=None, size_y=None, aim=(0, -1, 0), spread=None, blend=.6, angle=1.2):
    import mathutils as mu
    l = bpy.data.lights.new('l', kind); l.color = col; l.energy = power
    if kind == 'AREA': l.shape = 'RECTANGLE'; l.size = size; l.size_y = size_y or size
    if kind == 'AREA' and spread: l.spread = spread
    if kind == 'SPOT': l.spot_size = angle; l.spot_blend = blend; l.shadow_soft_size = size or .05
    if kind == 'POINT': l.shadow_soft_size = size or .08
    o = bpy.data.objects.new('lamp', l); o.location = B(loc); o.rotation_euler = mu.Vector(B(aim)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.collection.objects.link(o); LAMPS.setdefault(group, []).append(o); return o
def tube(x0, z0, x1, z1, y, col, strength, group, power, hue='tube'):    # batten fitting: housing, lit tube, and an area lamp that does the work
    dx, dz = x1 - x0, z1 - z0; L = math.hypot(dx, dz); nx, nz = -dz / L * .035, dx / L * .035
    v = [(x0 + nx, y + .05, z0 + nz), (x1 + nx, y + .05, z1 + nz), (x1 - nx, y + .05, z1 - nz), (x0 - nx, y + .05, z0 - nz)]; w = [(a, y, c) for a, _, c in v]
    normals(put('fitting', v + w, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], 'pvc'))
    cyl((x0 + dx * .03, y - .022, z0 + dz * .03), (x1 - dx * .03, y - .022, z1 - dz * .03), .014, emit(f'{hue}_{group}', col, strength, group), 10)
    o = lamp('AREA', ((x0 + x1) / 2, y - .045, (z0 + z1) / 2), col, power, group, L * .92, .04)
    import mathutils as mu
    if abs(dz) > abs(dx): o.rotation_euler = (0, 0, math.pi / 2)
    o.visible_camera = False; o.visible_glossy = False
    return o

def pot(x, z, r, h, m='terracotta', y0=0, **k):
    lathe(x, z, [(r * .72, 0), (r * .98, h * .86), (r * 1.08, h * .87), (r * 1.08, h), (r * .92, h), (r * .88, h * .9)], m, 18, y0, **k); lathe(x, z, [(r * .9, h * .9), (r * .5, h * .93)], 'soil', 12, y0, **k)
def blade(x, y, z, a, L, w, lift, droop, m='leaf', n=5, **k):   # a strap leaf that arches over
    v = []; f = []
    for i in range(n + 1):
        t = i / n; ww = w * math.sin(math.pi * min(1, .12 + t * .88)) * (1 if t < 1 else .1); d = L * t; hy = lift * t * L - droop * t * t * L
        cx, cz = x + math.cos(a) * d * .8, z + math.sin(a) * d * .8; px, pz = -math.sin(a) * ww, math.cos(a) * ww
        v += [(cx + px, y + hy + ww * .3, cz + pz), (cx, y + hy, cz), (cx - px, y + hy + ww * .3, cz - pz)]
    for i in range(n): f += [(i * 3, i * 3 + 1, i * 3 + 4, i * 3 + 3), (i * 3 + 1, i * 3 + 2, i * 3 + 5, i * 3 + 4)]
    return put('leaf', v, f, m, smooth=True, **k)
def plant(x, z, y0, kind, s=1, **k):
    r = random.Random(int((x * 91 + z * 57 + s * 7) * 100))
    if kind == 'pandan':
        for i in range(16): blade(x, y0, z, r.uniform(0, 6.28), s * r.uniform(.35, .6), .017 * s, r.uniform(1.0, 2.2), r.uniform(.7, 1.6), **k)
    if kind == 'snake':
        for i in range(9): blade(x + r.uniform(-.04, .04), y0, z + r.uniform(-.04, .04), r.uniform(0, 6.28), s * r.uniform(.4, .65), .028 * s, 3.2, .3, 'leafpale' if i % 3 == 0 else 'leaf', **k)
    if kind == 'bush':
        for i in range(34):
            a = r.uniform(0, 6.28); h = r.uniform(.08, .5) * s; q = r.uniform(.02, .16) * s; blade(x + math.cos(a) * q, y0 + h, z + math.sin(a) * q, a + r.uniform(-.6, .6), s * r.uniform(.12, .2), .045 * s, r.uniform(-.1, .8), r.uniform(.3, 1), n=3, **k)
        for i in range(5): a = r.uniform(0, 6.28); cyl((x, y0, z), (x + math.cos(a) * .1 * s, y0 + .42 * s, z + math.sin(a) * .1 * s), .006 * s, 'bamboo', 5, **k)
def shoe(x, z, a, m, s=.25, y0=0, **k):
    c, n = math.cos(a), math.sin(a); v = []; f = []; P = [(0, .036, .05), (.3, .040, .055), (.6, .044, .045), (.85, .040, .035), (1, .022, .022)]
    for t, w, h in P:
        for sx, hy in ((-1, 0), (-1, h * .7), (-.55, h), (.55, h), (1, h * .7), (1, 0)): lx, lz = sx * w, (t - .5) * s; v.append((x + lx * c - lz * n, y0 + .002 + hy, z + lx * n + lz * c))
    for i in range(4):
        for j in range(5): f.append((i * 6 + j, i * 6 + j + 1, i * 6 + 6 + j + 1, i * 6 + 6 + j))
    f += [tuple(range(6)), tuple(24 + i for i in range(6))]; return normals(put('shoe', v, f, m, .006, **k))
def stool(x, z, s=1, m='stool', **k):
    lathe(x, z, [(.135 * s, .235 * s), (.14 * s, .25 * s), (.125 * s, .262 * s), (.02, .264 * s)], m, 20, **k)
    for i in range(4): a = math.pi / 4 + i * math.pi / 2; cyl((x + math.cos(a) * .155 * s, 0, z + math.sin(a) * .155 * s), (x + math.cos(a) * .11 * s, .245 * s, z + math.sin(a) * .11 * s), .017 * s, m, 8, **k)
    torus((x, .10 * s, z), .137 * s, .007 * s, m, 'y', 20, 6, **k)
def cloth(x0, x1, y1, h, z, m, seed=0, amp=.018, n=14, **k):
    r = random.Random(seed); ph = r.uniform(0, 6); v = []; f = []; J = 8
    for j in range(J + 1):
        for i in range(n + 1): u, w = i / n, j / J; v.append((x0 + (x1 - x0) * (u + .03 * math.sin(w * 3 + ph)), y1 - h * w * (1 - .03 * math.sin(u * 9 + ph)), z + amp * (.3 + w) * math.sin(u * 17 + ph + w * 1.5)))
    for j in range(J):
        for i in range(n): a = j * (n + 1) + i; f.append((a, a + 1, a + n + 2, a + n + 1))
    return put('cloth', v, f, m, smooth=True, **k)
def bike(x, z, a, s=1, m='bikeframe', y0=0, **k):
    c, n = math.cos(a), math.sin(a); W = lambda u, y, w=0: (x + u * c - w * n, y0 + y * s, z + u * n + w * c); R = .31 * s
    for u in (-.5, .5):
        cu = W(u * s, .31); v = []; f = []; S = 26
        for i in range(S):
            t = 2 * math.pi * i / S
            for j in range(6): q = 2 * math.pi * j / 6; rr = R + .02 * s * math.cos(q); v.append(tuple(np.add(cu, (rr * math.cos(t) * c - .02 * s * math.sin(q) * n, rr * math.sin(t), rr * math.cos(t) * n + .02 * s * math.sin(q) * c))))
        for i in range(S):
            for j in range(6): f.append((i * 6 + j, ((i + 1) % S) * 6 + j, ((i + 1) % S) * 6 + (j + 1) % 6, i * 6 + (j + 1) % 6))
        normals(put('tyre', v, f, 'tyre', smooth=True, **k))
        for i in range(10): t = math.pi * i / 10; cyl(tuple(np.add(cu, (R * math.cos(t) * c, R * math.sin(t), R * math.cos(t) * n))), tuple(np.subtract(cu, (R * math.cos(t) * c, R * math.sin(t), R * math.cos(t) * n))), .0016, 'chrome', 4, **k)
    P = lambda *q: pipe([W(u * s, y) for u, y in q], .014 * s, m, 8, **k)
    P((-.5, .31), (-.14, .68), (.30, .68), (.06, .29), (-.5, .31)); P((.06, .29), (-.18, .78)); P((.5, .31), (.36, .82)); P((.30, .68), (.06, .29))
    cyl(W(.36 * s, .82, -.24 * s), W(.36 * s, .84, .24 * s), .012 * s, 'chrome', 8, **k); cyl(W(-.30 * s, .80), W(-.08 * s, .80), .05 * s, 'tyre', 10, r2=.02 * s, **k); cyl(W(.06 * s, .29, -.03), W(.06 * s, .29, .03), .09 * s, 'chrome', 16, **k)
    # basket
    for i in range(7): t = i / 6; cyl(W((.42 + .24 * t) * s, .62, -.13 * s), W((.42 + .24 * t) * s, .62, .13 * s), .003, 'chrome', 4, **k); cyl(W((.42 + .24 * t) * s, .62, .13 * s), W((.40 + .30 * t) * s, .84, .16 * s), .003, 'chrome', 4, **k)
    for y in (.62, .73, .84): pipe([W((.42 - .02 * (y - .62) / .22) * s, y, .14 * s), W((.66 + .04 * (y - .62) / .22) * s, y, .14 * s), W((.66 + .04 * (y - .62) / .22) * s, y, -.14 * s), W((.42) * s, y, -.14 * s)], .004, 'chrome', 4, **k)

# ------------------------------------------------------------------------------------------------ the landing
COOL = (.78, 1.0, .86); WARM = (1.0, .60, .28); NIGHT = (1.0, .46, .16); SKY = (.16, .26, .42)
def landing(storey):
    NUM[0] = storey; DIRT[0] = {19: .55, 16: .8, 13: 1.0, 10: 1.0, 7: 1.3, 4: 1.55}[storey]; S = storey; E = -9.4; LAYER[0] = 'arch'
    box(-1.7, 1.5, -.12, 0, -2.88, -.12, 'tile', 0); box(-.06, 3.2, -.12, -.004, E - .1, -2.88, 'screed', 0)
    box(-1.9, 3.2, 2.6, 2.75, -2.9, -.1, 'ceil', 0); box(-.02, 3.2, 2.6, 2.75, E - .1, -2.9, 'ceil', 0)
    # lift front wall with a steel architrave (we only see its reveal, but it shapes the light)
    box(-1.7, -.60, 0, 2.6, -.16, -.10, 'wall'); box(.60, 1.5, 0, 2.6, -.16, -.10, 'wall'); box(-.60, .60, 2.12, 2.6, -.16, -.10, 'wall')
    for s in (-1, 1): box(s * .565, s * .64, 0, 2.15, -.175, -.09, 'steel')
    box(-.64, .64, 2.085, 2.15, -.175, -.09, 'steel_x')
    box(-1.8, -1.7, 0, 2.6, -2.9, -.1, 'wall', 0); box(1.5, 1.6, 0, 2.6, -2.9, -.1, 'wall', 0)
    box(-1.7, -.99, 0, 2.6, -2.88, -2.62, 'wall'); box(1.2, 1.5, 0, 2.6, -2.88, -2.62, 'wall')
    box(-.99, -.13, 2.36, 4.3, -2.9, -2.66, 'wall', .008)                          # beam over the stair
    box(-.13, .15, 0, 2.6, -2.95, -2.62, 'pier', .012, seg=3)
    box(-.05, .05, 0, 4.3, -6.6, -2.95, 'wall', .006)
    box(-.145, .165, 0, .10, -2.96, -2.612, 'steel_dull', .004)                    # kick band
    # conduits and a small box on the pier edge
    pipe([(.135, 0.10, -2.605), (.135, 2.6, -2.605)], .010, 'pvc'); box(.105, .165, 1.02, 1.12, -2.62, -2.585, 'pvc', .006)
    # stairs
    R, Tz = .17, .26
    for i in range(9): z0 = -2.86 - Tz * i; box(-.95, -.05, -.05, R * (i + 1), z0 - Tz, z0, 'stair', .010, seg=3); box(-.93, -.07, R * (i + 1) - .012, R * (i + 1) + .003, z0 - .045, z0 + .003, 'nosing', .003)
    box(-2.0, -.05, 1.38, 1.53, -6.5, -5.2, 'stair', .01)
    box(-1.05, -.95, 0, 4.3, -4.95, -2.88, 'wall', .006)
    # half landing wall with ventilation blocks
    wy0, wy1, wx0, wx1 = 1.98, 3.12, -.92, -.16
    box(-2.0, wx0, 1.5, 4.3, -6.62, -6.5, 'wall', 0); box(wx1, 0, 1.5, 4.3, -6.62, -6.5, 'wall', 0); box(wx0, wx1, 1.5, wy0, -6.62, -6.5, 'wall', 0); box(wx0, wx1, wy1, 4.3, -6.62, -6.5, 'wall', 0)
    nx, ny = 5, 7; cw, ch = (wx1 - wx0) / nx, (wy1 - wy0) / ny
    for i in range(nx + 1): box(wx0 + cw * i - .016, wx0 + cw * i + .016, wy0, wy1, -6.60, -6.50, 'concrete', .004)
    for j in range(ny + 1): box(wx0, wx1, wy0 + ch * j - .016, wy0 + ch * j + .016, -6.60, -6.50, 'concrete', .004)
    box(-2.0, .0, 4.25, 4.4, -6.6, -2.7, 'ceil', 0); box(-2.1, -2.0, 1.4, 4.3, -6.6, -4.9, 'wall', 0)
    # hand rail up the stair, on the divider
    rx, dy, dz = -.225, 1.53, -2.34; pipe([(rx, .90, -2.78), (rx, .90 + dy, -2.78 + dz), (rx, .92 + dy, -5.42), (rx, .92 + dy, -6.36), (-1.9, .92 + dy, -6.36)], .023, 'railsteel', 12)
    cyl((rx, 0, -2.80), (rx, .90, -2.78), .023, 'railsteel', 12); pipe([(rx, .50, -2.79), (rx, .50 + dy, -2.79 + dz)], .013, 'railsteel', 8)
    for i in range(1, 9): z0 = -2.86 - Tz * i + .13; y0 = R * i; cyl((rx, y0, z0), (rx, .90 + dy * (-2.78 - z0) / 2.34, z0), .010, 'railsteel', 8)
    pipe([(-.90, .96, -2.95), (-.90, .96 + dy, -2.95 + dz)], .019, 'railsteel', 10)
    for t in (.08, .5, .92): cyl((-.90, .94 + dy * t, -2.95 + dz * t), (-.955, .90 + dy * t, -2.95 + dz * t), .009, 'railsteel', 6)
    # corridor: right wall, side passage, parapet, end wall with a flat
    box(1.2, 1.34, 0, 2.6, -5.0, -2.88, 'wall', .008); box(1.2, 3.2, 0, 2.6, -6.86, -6.72, 'wall', .008); box(3.1, 3.2, 0, 2.6, -6.8, -4.9, 'wall', 0); box(1.34, 3.2, 0, 2.6, -5.0, -4.9, 'wall', 0)
    box(1.20, 1.31, 0, 1.02, E, -6.86, 'wall', 0); box(1.17, 1.34, 1.02, 1.07, E, -6.86, 'concrete', .008); box(1.18, 1.33, 2.40, 2.6, E, -6.86, 'concrete', .008)
    dx0, dx1 = .29, 1.09
    box(.05, dx0 - .05, 0, 2.6, E - .14, E, 'wall', 0); box(dx1 + .05, 1.35, 0, 2.6, E - .14, E, 'wall', 0); box(dx0 - .05, dx1 + .05, 2.44, 2.6, E - .14, E, 'wall', 0)
    for a, b in ((dx0 - .05, dx0), (dx1, dx1 + .05)): box(a, b, 0, 2.46, E - .12, E + .02, 'doorframe', .004)
    box(dx0, dx1, 2.09, 2.13, E - .12, E + .02, 'doorframe', .004); box(dx0, dx1, 2.42, 2.46, E - .12, E + .02, 'doorframe', .004)
    for i in range(6): y = 2.15 + i * .045; put('louv', [(dx0, y, E - .02), (dx1, y, E - .02), (dx1, y + .035, E - .06), (dx0, y + .035, E - .06)], [(0, 1, 2, 3)], 'glassdark')
    box(-.05, .05, 0, 2.6, E - .1, -6.6, 'wall', 0)
    quad((dx0 - .05, 0, E), (dx1 + .05, 0, E), (dx1 + .05, 2.46, E), (dx0 - .05, 2.46, E), 'black', layer='proxy'); quad((wx0, wy0, -6.5), (wx1, wy0, -6.5), (wx1, wy1, -6.5), (wx0, wy1, -6.5), 'black', layer='proxy'); quad((1.3, 1.0, E - 1), (1.3, 1.0, -6.7), (1.3, 2.6, -6.7), (1.3, 2.6, E - 1), 'black', layer='proxy')
    for o in COL['proxy']: o.hide_render = True
    LAYER[0] = 'fine'
    # the flat behind the gate
    box(-.3, 1.6, -.1, .0, E - 2.6, E - .1, solidmat('flatfloor', (.30, .22, .13), .35), 0); box(-.3, 1.6, 0, 2.6, E - 2.7, E - 2.6, 'flatwall', 0); box(-.4, -.3, 0, 2.6, E - 2.7, E - .1, 'flatwall', 0); box(1.6, 1.7, 0, 2.6, E - 2.7, E - .1, 'flatwall', 0); box(-.4, 1.7, 2.6, 2.7, E - 2.7, E - .1, 'flatwall', 0)
    opened = S in (19, 13, 10, 4)
    if S == 4:                                            # emptied, light left on, one chair turned to the wall
        chair(.70, E - 2.05, 0, 1.0); lamp('AREA', (.55, 2.45, E - 1.4), WARM, 34, 'W', .5, .5); lamp('POINT', (.62, 1.7, E - .7), WARM, 7, 'W', size=.05)
    elif opened:
        box(.02, .62, 0, .85, E - 2.58, E - 2.2, 'woodoor', .01); box(.10, .52, .86, 1.24, E - 2.5, E - 2.45, 'black', .01); quad((.80, 1.35, E - 2.59), (1.02, 1.35, E - 2.59), (1.02, 1.68, E - 2.59), (.80, 1.68, E - 2.59), pic('calendar', 'calendar.png'))
        cloth(.86, 1.12, 2.2, 2.1, E - 1.3, 'curtain', 3, .03); lathe(.72, E - 1.6, [(.02, 0), (.02, .42), (.20, .43), (.20, .46), (.02, .46)], 'potwhite', 16)
        box(dx1 - .035, dx1, 0, 2.09, E - .86, E - .1, 'woodoor', .004)
        lamp('AREA', (.55, 2.45, E - 1.4), WARM, 34, 'W', .5, .5); lamp('POINT', (.62, 1.7, E - .7), WARM, 9, 'W', size=.12)
    else:
        box(dx0, dx1, 0.01, 2.09, E - .10, E - .06, 'woodoor', .004); cyl((dx1 - .08, 1.02, E - .06), (dx1 - .08, 1.02, E - .01), .022, 'chrome', 12)
        for yy in (.35, 1.2): box(dx0 + .12, dx1 - .12, yy, yy + .62, E - .066, E - .055, 'woodoor', .006)
        lamp('AREA', (.68, 2.3, E - .5), WARM, 9, 'W', .5, .3, aim=(0, 0, 1))
        if S == 16: quad((dx0, 2.13, E - .11), (dx1, 2.13, E - .11), (dx1, 2.42, E - .11), (dx0, 2.42, E - .11), emit('transom', WARM, 2.2, 'W'))
        else:                                              # a dead flat: boarded, taped, numbered
            box(dx0 - .02, dx1 + .02, .02, 2.10, E - .055, E - .035, 'ply', .003)
            for ya, yb in ((.35, 1.95), (1.95, .35)): quad((dx0, ya - .03, E - .030), (dx1, yb - .03, E - .030), (dx1, yb + .03, E - .030), (dx0, ya + .03, E - .030), 'potwhite')
            quad((dx0 + .09, 1.18, E - .026), (dx1 - .09, 1.18, E - .026), (dx1 - .09, 1.18 + .29, E - .026), (dx0 + .09, 1.18 + .29, E - .026), pic('seal', 'seal_0714.png', .7))
    # folding scissor gate
    gz = E + .035; n = 9 if S != 7 else 0
    for i in range(n): x = dx0 + .02 + (dx1 - dx0 - .04) * i / (n - 1); box(x - .0065, x + .0065, .03, 2.05, gz - .012, gz + .006, 'gatepaint', .002)
    w = (dx1 - dx0 - .04) / 8
    for y0 in (.12, .62, 1.12, 1.62):
        for i in range(n - 1):
            x = dx0 + .02 + w * i
            for ya, yb in ((y0, y0 + .32), (y0 + .32, y0)): cyl((x, ya, gz + .010), (x + w, yb, gz + .010), .0045, 'gatepaint', 5)
    if n: box(dx0, dx1, 2.045, 2.075, gz - .02, gz + .02, 'gatepaint', .003); box(dx0, dx1, .005, .03, gz - .02, gz + .02, 'gatepaint', .003); box(dx0 + .37, dx0 + .43, .98, 1.10, gz, gz + .03, 'steel_dull', .004)
    # ceiling pipes, tubes
    for x, r in ((.17, .016), (.225, .012), (.98, .028)): cyl((x, 2.565, -2.9), (x, 2.565, E), r, 'pvc', 8)
    box(.14, .26, 2.54, 2.60, -7.3, -7.15, 'pvc', .006)
    for z in (-5.2, -6.8, -8.4): box(.94, 1.02, 2.53, 2.60, z - .012, z + .012, 'steel_dull', .002)
    tube(-.45, -1.35, .75, -1.35, 2.54, COOL, 11, 'T', 30); tube(.40, -4.5, .40, -5.7, 2.54, COOL, 9, 'R', 13); tube(.38, -7.75, .92, -7.75, 2.54, COOL, 9, 'R', 10); tube(2.0, -5.4, 2.0, -6.4, 2.54, COOL, 9, 'R', 16)
    tube(-1.75, -5.35, -1.75, -6.35, 3.5, COOL, 9, 'S', 46, 'st'); lamp('AREA', (-.5, 3.9, -4.4), COOL, 16, 'S', .8, .5, aim=(0, -1, .12))
    # night outside
    quad((-6, -20, -46), (34, -20, -46), (34, 20, -46), (-6, 20, -46), emit('nextblock', None, .8, 'N', 'nextblock.png'))
    lamp('AREA', (5.0, 1.2, -8.2), NIGHT, 90, 'N', 3, 4, aim=(-1, .12, .0)); lamp('AREA', (-.6, 3.4, -9.5), NIGHT, 60, 'N', 2.0, 2.0, aim=(0, -.22, 1))
    lamp('AREA', (4.0, 4.4, -8.0), SKY, 50, 'N', 2, 4, aim=(-1, -.75, 0))
    # light from the cabin, for the pass where our own lift lights the landing
    lamp('AREA', (0, 2.42, 1.35), (1.0, .93, .72), 26, 'C', 1.1, 1.3)
    for s in (-1, 1): box(s * .56, s * 1.4, 0, 2.7, .02, .06, 'black', 0, layer='mask')
    box(-1.4, 1.4, 2.08, 2.7, .02, .06, 'black', 0, layer='mask')
    # ------------------------------------------------ what each floor's neighbours leave outside
    LAYER[0] = 'prop'
    pz = -2.60; note = lambda f, x, y, w, h, tilt=0: quad(*[(x + (u * math.cos(tilt) - v * math.sin(tilt)), y + (u * math.sin(tilt) + v * math.cos(tilt)), pz - .012) for u, v in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))], pic(f, f + '.png', .75))
    if S == 19:                                                            # somebody still lives here, and is proud of it
        pot(.17, E + .28, .12, .22, 'potgreen'); plant(.17, E + .28, .2, 'snake', 1.25); stool(1.02, E + .62, 1.0); shoe(.42, E + .30, .1, 'shoe2'); shoe(.52, E + .31, -.05, 'shoe2'); shoe(.72, E + .36, .3, 'slip', .24); shoe(.83, E + .33, .1, 'slip', .24)
        rack(.02, pz + .14); pot(-.06, pz + .13, .05, .09, 'potwhite', .52); plant(-.06, pz + .13, .60, 'pandan', .42); note('drawing1', .02, 1.23, .20, .25, .05)
        for i in range(3): z = -7.3 - i * .55; pot(1.25, z, .085, .15, 'terracotta', 1.07); plant(1.25, z, 1.21, ('bush', 'pandan', 'bush')[i], .7)
    if S == 16:                                                            # asleep behind a bicycle
        bike(.70, E + .30, .03, .98); shoe(.40, E + .55, .15, 'shoe1', .28); shoe(.51, E + .54, 0, 'shoe1', .28); cyl((.125, .02, pz + .10), (.115, .74, pz + .03), .020, 'umb', 10, r2=.012); cyl((.115, .74, pz + .03), (.113, .84, pz + .025), .008, 'bamboo', 8)
        for i in range(5): box(-.12, .09, i * .055, i * .055 + .052, pz + .02, pz + .16, 'paperstack', .004)
        cyl((-.125, .279, pz + .09), (.095, .279, pz + .09), .004, 'string', 5)
    if S == 13:                                                            # washing out, and the horn that wakes everybody
        stand(-.62, -1.90, .30); cyl((.12, 2.18, -8.35), (1.18, 2.18, -8.35), .014, 'bamboo', 8); horn(.02, 2.02, pz)
        cloth(.14, .40, 2.19, .74, -8.35, 'cloth1', 1); cloth(.44, .62, 2.19, .50, -8.35, 'cloth2', 2); cloth(.94, 1.15, 2.19, .66, -8.35, 'cloth3', 5)
        shoe(.52, E + .3, .1, 'shoe3'); shoe(.62, E + .3, -.1, 'shoe3'); lathe(.03, pz + .16, [(.10, 0), (.13, .22), (.135, .22), (.12, .02)], 'stool', 18); cyl((.05, .05, pz + .16), (-.02, 1.28, pz + .01), .011, 'bamboo', 8)
    if S == 10:                                                            # Uncle Sim's jungle, and an altar with nothing in it
        for i, (x, z, s, k, m) in enumerate(((.16, E + .25, 1.3, 'bush', 'terracotta'), (.19, -8.55, 1.0, 'pandan', 'potwhite'), (.16, -7.95, .95, 'bush', 'potgreen'), (1.08, -8.75, 1.25, 'bush', 'terracotta'), (1.10, -8.1, .9, 'snake', 'tin'), (.30, -6.9, 1.0, 'bush', 'terracotta'), (.33, -5.6, .8, 'pandan', 'tin'))): r = .11 * s; pot(x, z, r, r * 1.8, m); plant(x, z, r * 1.7, k, s)
        for i in range(4): z = -7.05 - i * .6; pot(1.25, z, .08, .14, ('terracotta', 'potwhite')[i % 2], 1.07); plant(1.25, z, 1.2, ('bush', 'snake', 'bush', 'pandan')[i], .75)
        niche(.01, pz); shoe(.6, E + .3, .1, 'slip', .24); shoe(.7, E + .31, .05, 'slip', .24)
    if S == 7:                                                             # sealed. Somebody sits here all the same
        horn(.02, 2.02, pz); chair(.01, pz + .26, 0, .86); shoe(-.05, pz + .52, 0, 'shoe1', .25); shoe(.06, pz + .52, 0, 'shoe1', .25)
        stand(-.62, -1.45, .32); box(.12, .42, 0, .34, -6.6, -6.2, 'ply', .004); box(.14, .40, .34, .60, -6.55, -6.25, 'paperstack', .006)
        note('seal_0714', .01, 1.26, .23, .107, 0)
    if S == 4:                                                             # wrong. Every tag a door, every shoe turned to the wall
        quad((-.12, .60, pz - .011), (.14, .60, pz - .011), (.14, 1.36, pz - .011), (-.12, 1.36, pz - .011), 'paperalpha'); horn(.02, 2.02, pz)
        for i, m in enumerate(('shoe2', 'shoe3', 'slip')): shoe(-.105 + i * .105, pz + .15, 0, m, .24)
        for i in range(7): z = -3.5 - i * .52; shoe(.26, z, math.pi / 2 + .02, ('shoe1', 'shoe2', 'slip', 'shoe3')[i % 4], .25); shoe(.26, z - .12, math.pi / 2 - .02, ('shoe1', 'shoe2', 'slip', 'shoe3')[i % 4], .25)
        quad((.93, 1.02, -8.9), (1.17, 1.02, -8.9), (1.17, 1.30, -8.9), (.93, 1.30, -8.9), pic('drawing2', 'drawing2.png', .75)) if False else None
        note('drawing2', -.0, 1.86, .19, .235, -.06)
def rack(x, z):                                            # a shoe rack for a family of four
    for s_ in (-1, 1): box(x + s_ * .150, x + s_ * .160, 0, .52, z - .10, z + .10, 'tin', .002)
    for j, y in enumerate((.10, .29, .505)): box(x - .15, x + .15, y, y + .012, z - .10, z + .10, 'tin', .002)
    for j, y in enumerate((.112, .302)):
        for i, m in enumerate((('shoe1', 'shoe1', 'slip', 'slip'), ('shoe2', 'shoe2', 'shoe3', 'shoe3'))[j]): shoe(x - .108 + i * .072, z + .01, math.pi / 2 * 0 + math.pi, m, .19, y0=y)
def horn(x, y, z):                                         # estate loudspeaker: grey horn, bracket, cable
    c, d = (x, y, z + .02), (x - .02, y - .035, z + .25); prof = ((0, .035), (.35, .04), (.6, .058), (.82, .088), (1.0, .128))
    for (t0, r0), (t1, r1) in zip(prof, prof[1:]): cyl(tuple(np.add(c, np.multiply(np.subtract(d, c), t0))), tuple(np.add(c, np.multiply(np.subtract(d, c), t1))), r0, 'hornpaint', 28, r2=r1, caps=False)
    cyl(tuple(np.add(c, np.multiply(np.subtract(d, c), .55))), tuple(np.add(c, np.multiply(np.subtract(d, c), .93))), .030, 'hornpaint', 16, r2=.040); cyl(tuple(np.add(c, np.multiply(np.subtract(d, c), .42))), tuple(np.add(c, np.multiply(np.subtract(d, c), .54))), .060, 'black', 16)
    box(x - .02, x + .02, y - .10, y + .02, z - .01, z + .05, 'steel_dull', .003); pipe([(x + .03, y - .03, z + .008), (x + .03, 2.55, z + .008)], .007, 'pvc')
def chair(x, z, a, s=1):                                   # moulded chair, its back to us
    c, n = math.cos(a), math.sin(a); W = lambda u, y, w: (x + (u * c + w * n) * s, y * s, z + (-u * n + w * c) * s)
    def slab(p, q, t, m='stoolpale'):
        v = [W(*p[0]), W(*p[1]), W(*p[2]), W(*p[3])] + [W(p[i][0] + q[0] * t, p[i][1] + q[1] * t, p[i][2] + q[2] * t) for i in range(4)]; return normals(put('box', v, [(0, 1, 2, 3), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], m, .008))
    slab(((-.19, .43, -.19), (.19, .43, -.19), (.19, .43, .17), (-.19, .43, .17)), (0, 1, 0), .02)
    for u0, u1 in ((-.19, -.135), (-.10, -.045), (-.0275, .0275), (.045, .10), (.135, .19)): slab(((u0, .45, .16), (u1, .45, .16), (u1, .80, .225), (u0, .80, .225)), (0, 0, 1), .014)
    slab(((-.20, .74, .212), (.20, .74, .212), (.18, .86, .235), (-.18, .86, .235)), (0, 0, 1), .018)
    for u in (-1, 1):
        for w in (-1, 1): cyl(W(u * .165, .43, w * .155), W(u * .195, 0, w * .20), .018 * s, 'stoolpale', 8)
def niche(x, z):                                           # a little floor altar, cleared out: dead candles, an empty back, a clean patch where something stood
    box(x - .13, x + .13, 0, .03, z, z + .17, 'altarwood', .004); box(x - .13, x + .13, .40, .435, z, z + .19, 'altarwood', .006); box(x - .13, x + .13, .03, .40, z, z + .012, 'altarback', .002)
    for s_ in (-1, 1): box(x + s_ * .118, x + s_ * .13, .03, .40, z, z + .17, 'altarwood', .003)
    for s_ in (-1, 1): cyl((x + s_ * .075, .03, z + .08), (x + s_ * .075, .12, z + .08), .010, 'potwhite', 10); lathe(x + s_ * .075, z + .08, [(.004, .12), (.014, .135), (.010, .155), (.001, .17)], 'glassbulb', 10)
    lathe(x, z + .10, [(.030, .03), (.038, .085), (.034, .085), (.030, .05)], 'tin', 16)
    for i in range(5): a = i * 1.3; cyl((x + .008 * math.cos(a), .06, z + .10 + .008 * math.sin(a)), (x + .025 * math.cos(a), .12 + .012 * i, z + .10 + .025 * math.sin(a)), .0016, 'bamboo', 4)
    box(x - .11, x + .11, .36, .40, z + .14, z + .15, 'altarwood', .003)
def m_altarback(b):
    x, y, z = b.xyz; k = b.mul(b.math('LESS_THAN', b.math('ABSOLUTE', b.add(x, -.01)), .05), b.mul(b.math('GREATER_THAN', y, .05), b.math('LESS_THAN', y, .27))); return b.out(b.bsdf(b.mix(k, (.045, .032, .022), (.36, .27, .15)), .7))
def _end(): LAYER[0] = 'base'
def solidmat(name, c, r=.6):
    if name not in MATS: MATS[name] = solid(c, r)(M(name))
    return MATS[name]
def umbrella(x, z):
    v = [(x, .46, z)]; f = []; n = 8
    for k_, (rr, y) in enumerate(((.24, .40), (.40, .24), (.47, .06))):
        for i in range(n): a = 2 * math.pi * i / n; v.append((x + rr * math.cos(a) * .82, y + .10 * math.sin(a), z + rr * math.sin(a)))
    for i in range(n): f.append((0, 1 + i, 1 + (i + 1) % n))
    for j in range(2):
        for i in range(n): f.append((1 + j * n + i, 1 + j * n + (i + 1) % n, 1 + (j + 1) * n + (i + 1) % n, 1 + (j + 1) * n + i))
    put('umb', v, f, 'umb'); cyl((x, .44, z), (x + .04, .56, z), .006, 'chrome', 6)
def stand(x, z, a):
    c, n = math.cos(a), math.sin(a); w, h = .17, .62; Q = lambda u, y, d: (x + u * c + d * n, y, z - u * n + d * c)
    for d0, d1, m in ((.13, .01, pic('standpic', 'stand.png')), (-.13, -.01, 'yellow')):
        quad(Q(-w, .02, d0), Q(w, .02, d0), Q(w, h, d1), Q(-w, h, d1), m); 
    for u in (-w, w): cyl(Q(u, 0, .13), Q(u, h + .02, .008), .008, 'steel_dull', 6); cyl(Q(u, 0, -.13), Q(u, h + .02, -.008), .008, 'steel_dull', 6)

# ------------------------------------------------------------------------------------------------ the cabin
def cabin(doors=True):
    H = 2.5; X = 1.05; L = 'cab'; LAYER[0] = 'cab'
    box(-X, X, -.1, 0, .135, 5.0, 'vinyl', 0)
    box(-X, X, -.1, .002, -.10, .10, 'sillmetal', .003); box(-X, X, -.1, .004, .10, .135, 'yellow', .002)
    for s in (-1, 1):
        box(s * .56, s * X, 0, H, .055, .10, 'steel', .008, seg=3); box(s * .555, s * .60, 0, 2.08, .098, .108, 'steel_dull', .003)
        box(s * X, s * (X + .1), 0, H, .05, 5.0, 'steel', 0)
        for z in (.62, 1.18, 1.74, 2.3, 2.9): box(s * (X - .004), s * (X + .01), .16, H, z - .006, z + .006, 'black', .001)
        box(s * (X - .012), s * X, 0, .16, .10, 5.0, 'steel_dull', .004)
        cyl((s * (X - .055), .92, .22), (s * (X - .055), .92, 4.6), .019, 'chrome', 12)
        for z in (.34, 1.3, 2.3): cyl((s * (X - .055), .92, z), (s * X, .90, z), .010, 'chrome', 8)
    box(-.56, .56, 2.08, H, .055, .10, 'steel_x', .006, seg=3); box(-.56, .56, 2.076, 2.10, .05, .112, 'steel_dull', .003)
    box(-X, X, H, H + .1, .05, 5.0, 'ceil', 0)
    # indicator housing
    box(-.27, .27, 2.175, 2.425, .10, .128, 'steel_dull', .008, seg=3); box(-.245, .245, 2.195, 2.405, .126, .130, 'glassdark', .002)
    for sx in (-.255, .255):
        for y in (2.187, 2.413): cyl((sx, y, .128), (sx, y, .1305), .005, 'chrome', 8)
    box(-.985, -.335, 2.185, 2.425, .10, .106, 'plate', .003); quad((-.965, 2.200, .1065), (-.355, 2.200, .1065), (-.355, 2.4135, .1065), (-.965, 2.4135, .1065), etched('lifta', 'lifta.png'))
    # clearance notice, taped over the old frame
    quad((-1.005, 1.605, .112), (-.650, 1.605, .112), (-.650, 2.026, .112), (-1.005, 2.026, .112), pic('notice', 'notice.png', .6))
    for x, y in ((-1.0, 2.02), (-.655, 2.02), (-1.0, 1.61), (-.655, 1.61)): box(x - .03, x + .03, y - .012, y + .012, .1125, .1135, 'tapeold', 0)
    quad((.70, 1.70, .1025), (.98, 1.70, .1025), (.98, 1.98, .1025), (.70, 1.98, .1025), pic('fire', 'fire.png', .4)); quad((.77, 2.20, .1025), (.98, 2.20, .1025), (.98, 2.41, .1025), (.77, 2.41, .1025), pic('cctv', 'cctv.png', .45))
    # intercom: a grille and a bell to push
    box(.36, .70, 2.20, 2.41, .10, .107, 'plate', .004)
    for i in range(7):
        for j in range(6): cyl((.385 + i * .019, 2.245 + j * .024, .1065), (.385 + i * .019, 2.245 + j * .024, .1078), .0058, 'black', 8)
    lathezz(.615, 2.305, .107, [(.066, 0), (.066, .006), (.058, .008), (.057, .004)], 'steel_dull', 32); lathezz(.615, 2.305, .107, [(.055, 0), (.055, .010), (.049, .014), (0, .013)], 'bellyellow', 32); quad((.615 - .036, 2.305 - .036, .1225), (.615 + .036, 2.305 - .036, .1225), (.615 + .036, 2.305 + .036, .1225), (.615 - .036, 2.305 + .036, .1225), etched('bell', 'bell.png'))
    # ceiling light: a diffuser box, one half tired
    box(-.62, .62, H - .035, H + .01, .55, 2.35, 'steel_dull', .004)
    quad((-.58, H - .037, .60), (.58, H - .037, .60), (.58, H - .037, 1.42), (-.58, H - .037, 1.42), emit('diff1', (1.0, .95, .76), .70, 'K')); quad((-.58, H - .037, 1.47), (.58, H - .037, 1.47), (.58, H - .037, 2.30), (-.58, H - .037, 2.30), emit('diff2', (1.0, .88, .62), .17, 'K'))
    for i in range(9): x = -.58 + 1.16 * i / 8; box(x - .003, x + .003, H - .05, H - .036, .58, 2.32, 'steel_dull', 0)
    o = lamp('AREA', (0, H - .06, 1.0), (1.0, .95, .76), 22, 'K', 1.1, .8); o.visible_camera = False; o.visible_glossy = False
    o = lamp('AREA', (0, H - .06, 1.9), (1.0, .90, .66), 5, 'K', 1.1, .8); o.visible_camera = False; o.visible_glossy = False
    # the back of the cabin, behind the camera: what the steel sees
    for o in (box(-X, X, 0, H, 5.0, 5.1, 'steel_dull', 0),): o.visible_camera = False
    lamp('AREA', (0, 2.0, 4.6), (1.0, .93, .74), 6, 'K', 1.7, .9, aim=(0, -.30, -1)).visible_camera = False
    lamp('AREA', (0, 2.44, 3.4), (1.0, .93, .74), 6, 'K', 1.2, .6).visible_camera = False
    if doors: leaves(1.0)
    LAYER[0] = 'base'
m_plate = solid((.50, .51, .49), .38, .25, .5); m_bellyellow = solid((.62, .44, .06), .45, .25); m_tapeold = solid((.46, .42, .30), .6, .3)
def lathezz(cx, cy, z0, prof, m, seg=32):
    o = lathez(cx, cy, [(r_, z0 + z_) for r_, z_ in prof], m, seg); o.name = 'fitting'; return o
def leaves(shut, gap=0):
    LAYER[0] = 'doors'
    for s in (-1, 1):
        o0 = gap; X0, X1 = s * (o0 + .0015), s * (o0 + .60); g0, g1 = s * (o0 + .185), s * (o0 + .345); y0, y1 = .86, 1.80
        for a in ((X0, g0, 0.012, 2.10), (g1, X1, 0.012, 2.10), (g0, g1, 0.012, y0), (g0, g1, y1, 2.10)): box(*a, .005, .035, 'door', 0)
        for a in ((g0 - s * .012, g0, y0 - .012, y1 + .012), (g1, g1 + s * .012, y0 - .012, y1 + .012), (g0, g1, y0 - .012, y0), (g0, g1, y1, y1 + .012)): box(*a, .030, .040, 'steel_dull', .002)
        box(s * o0, s * (o0 + .010), .012, 2.10, .010, .038, 'rubber', .002)
        quad((min(g0, g1), y0, .012), (max(g0, g1), y0, .012), (max(g0, g1), y1, .012), (min(g0, g1), y1, .012), 'glassdark', layer='doorglass')
    LAYER[0] = 'base'

exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'set_more.py')).read())

# ------------------------------------------------------------------------------------------------ rendering
def setup(fr, w, spp, bounces=6):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .03; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = bounces; c.diffuse_bounces = 4; c.glossy_bounces = 4; c.transmission_bounces = 2; c.sample_clamp_indirect = 4; c.caustics_reflective = False; c.caustics_refractive = False; c.blur_glossy = .5
    sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('THREADS', 2)); sc.render.use_persistent_data = True
    tx, yb, yt = fr; sc.render.resolution_x = w; sc.render.resolution_y = int(round(w * (yt - yb) / (2 * tx))); sc.render.resolution_percentage = 100
    cam = bpy.data.objects.get('cam')
    if not cam: cd = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam)
    cd = cam.data; cd.sensor_fit = 'HORIZONTAL'; cd.sensor_width = 36; cd.lens = 18 / tx; cd.shift_y = ((yt + yb) / 2) / (2 * tx); cd.clip_start = .05; cd.clip_end = 200
    cam.location = B(EYE); cam.rotation_euler = (math.pi / 2, 0, 0); sc.camera = cam
    if not sc.world: sc.world = bpy.data.worlds.new('w')
    sc.world.use_nodes = True; bg = sc.world.node_tree.nodes.get('Background')
    if bg: bg.inputs[1].default_value = 0
    sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '16'
def only(groups):
    for g, l in EMIT.items():
        for s, v in l: s.default_value = v if g in groups else 0
    for g, l in LAMPS.items():
        for o in l: o.hide_render = g not in groups
def show(tag, on):
    for o in COL.get(tag, []): o.hide_render = not on
def shoot(path):
    r = bpy.context.scene.render
    if BORDER[0]: r.use_border = True; r.use_crop_to_border = False; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = BORDER[0]; path = path.replace('.exr', '_patch.exr')
    t = time.time(); bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True); print('RENDERED', os.path.basename(path), round(time.time() - t, 1), 's', flush=True)
def clean():
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear(); EMIT.clear(); LAMPS.clear(); COL.clear(); LAYER[0] = 'base'
def geo(tags):                                             # positions in millimetres (Int16) + Uint16 triangles, per tag
    dg = bpy.context.evaluated_depsgraph_get(); V = []; I = []; base = 0
    for t in tags:
        for o in COL.get(t, []):
            me = o.data; me.calc_loop_triangles(); v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); tri = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', tri)
            V.append(np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)); I.append(tri + base); base += len(v)
    return np.concatenate(V), np.concatenate(I)

if __name__ == '__main__':
    a = sys.argv[1:]; opt = {a[i][2:]: a[i + 1] for i in range(len(a) - 1) if a[i].startswith('--')}; cmd = a[0]
    if 'border' in opt: BORDER[0] = tuple(float(v) for v in opt['border'].split(','))      # x0,x1,y0,y1 as fractions, y up: writes <name>_patch.exr
    if cmd == 'render':
        what, passes = a[1], a[2].split(','); clean(); w = int(opt.get('w', 640)); spp = int(opt.get('spp', 48)); RENDER[re_kind(what)](what, passes, w, spp, opt)
    if cmd == 'geo': export_geo()
