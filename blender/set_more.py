# Second half of the set: void deck, lift front, title picture, control panel, render recipes, geometry for the phone. Executed inside set.py.
def re_kind(w): return ''.join(c for c in w if not c.isdigit())
def m_screedv(b):                                          # void deck floor: big cement panels, dry under the block, wet at the edge
    x, y, z = b.xyz
    c = b.mix(b.noise(1.3, 7, .62), (.20, .195, .165), (.34, .33, .285)); c = b.mix(b.mul(b.map(b.noise(24, 4, .7), .55, .75), .4), c, (.09, .08, .06))
    gx = b.math('PINGPONG', b.add(x, .1), .75); gz = b.math('PINGPONG', z, .75); g = b.math('MAXIMUM', b.map(gx, .006, .003), b.map(gz, .006, .003)); c = b.mix(b.mul(g, .8), c, (.04, .04, .03))
    w = b.smooth(b.add(b.noise(.6, 4, .5, dist=.5), b.mul(b.smooth(z, -8.5, -12.6), .42)), .60, .74); w2 = b.smooth(b.add(b.noise(1.9, 3, .5), b.mul(b.smooth(b.math('ABSOLUTE', x), .7, .1), b.smooth(z, -4, -.3))), 1.30, 1.62); w = b.math('MAXIMUM', w, w2)
    c = b.mix(b.mul(w, .5), c, (0, 0, 0)); return b.out(b.bsdf(c, b.n('ShaderNodeMix', {0: w, 2: b.map(b.noise(4, 5), .3, .7, .30, .5), 3: .05}), normal=b.bump(b.mul(b.noise(70, 3), b.math('SUBTRACT', 1, w)), .2, .003)))
def m_tarwet(b):
    c = b.mix(b.noise(60, 4), (.012, .012, .013), (.045, .045, .045)); w = b.smooth(b.noise(.55, 4, .5, dist=.4), .40, .56); return b.out(b.bsdf(c, b.n('ShaderNodeMix', {0: w, 2: .42, 3: .05}), normal=b.bump(b.add(b.mul(b.noise(90, 3), b.math('SUBTRACT', 1, w)), b.mul(b.noise(7, 2), .15)), .3, .006)))
def m_pillar(b): return paintwall(b, (.62, .60, .50), (.17, .27, .235), split=1.05)
def m_vwall(b): return paintwall(b, (.62, .60, .49), (.17, .27, .235), split=1.12)
def m_lbox(b):
    x, y, z = b.xyz; c = b.mix(b.map(b.noise(8, 6, .7), .42, .75), (.40, .44, .42), (.17, .165, .14)); return b.out(b.bsdf(c, .42, .55, normal=b.bump(b.noise(20, 3), .1, .004)))
def table(x, z):
    lathe(x, z, [(.20, 0), (.17, .06), (.11, .12), (.10, .62), (.17, .68)], 'concrete', 24); lathe(x, z, [(.42, .68), (.45, .70), (.45, .745), (.43, .76)], 'concrete', 40); lathe(x, z, [(.425, .755), (.425, .765)], 'mosaic', 40)
    for i in range(4):
        a = .42 + i * math.pi / 2; sx, sz = x + math.cos(a) * .72, z + math.sin(a) * .72
        lathe(sx, sz, [(.13, 0), (.10, .10), (.10, .34), (.155, .40), (.165, .42), (.165, .45), (.15, .462)], 'concrete', 24); lathe(sx, sz, [(.15, .458), (.15, .468)], 'mosaic', 24)
VW = (1.0, .86, .62)
def level1():
    LAYER[0] = 'lvl1'; H = 3.0; Z1 = -13.0
    box(-7, 7, -.12, 0, Z1, -.12, 'screedv', 0); box(-7, 7, H, H + .2, Z1, -.1, 'ceil', 0)
    for z in (-7.0, -12.9): box(-7, 7, H - .28, H, z - .15, z + .15, 'ceil', .01)
    for x, z in ((-1.50, -4.4), (1.62, -8.6), (-1.12, -12.7), (1.18, -12.7), (3.6, -12.7), (-3.5, -12.7), (3.4, -4.4), (-3.4, -8.6)):
        box(x - .21, x + .21, 0, H, z - .21, z + .21, 'pillar', .025, seg=3); box(x - .225, x + .225, 0, .12, z - .225, z + .225, 'concrete', .01)
    quad((-1.12 - .15, 1.55, -12.485), (-1.12 + .15, 1.55, -12.485), (-1.12 + .15, 1.70, -12.485), (-1.12 - .15, 1.70, -12.485), etched('n44', 'blk44.png', ink=(.045, .095, .085)))
    # letterbox wall
    lz = -7.9; box(-2.35, -.46, 0, 2.05, lz - .18, lz - .02, 'vwall', .01); box(-2.27, -.54, .50, 1.80, lz - .1, lz + .03, 'steel_dull', .01)
    nx, ny = 10, 8; w, h = 1.66 / nx, 1.22 / ny
    for i in range(nx):
        for j in range(ny):
            x = -2.235 + w * i; y = .54 + h * j; box(x + .006, x + w - .006, y + .006, y + h - .006, lz + .025, lz + .045, 'lbox', .004); box(x + .03, x + w - .03, y + h * .62, y + h * .72, lz + .044, lz + .047, 'black', .001); cyl((x + w * .5, y + h * .30, lz + .044), (x + w * .5, y + h * .30, lz + .050), .008, 'chrome', 8)
    quad((-2.235, .54, lz + .0475), (-2.235 + 1.66, .54, lz + .0475), (-2.235 + 1.66, .54 + 1.22, lz + .0475), (-2.235, .54 + 1.22, lz + .0475), etched('lnums', 'letters.png'))
    tube(-1.9, lz + .55, -.8, lz + .55, H - .04, (.92, 1.0, .88), 10, 'V', 15, 'lb')
    table(.78, -6.5); tube(.25, -6.3, 1.35, -6.3, H - .04, VW, 10, 'V', 62, 'tab')
    tube(-.6, -2.2, .6, -2.2, H - .04, (.92, 1.0, .88), 9, 'V', 20, 'lob'); tube(-.2, -10.9, .9, -10.9, H - .04, (.95, 1.0, .85), 9, 'V', 16, 'far')
    bike(.72, -11.9, .12, 1.0); bike(1.62, -11.5, .20, 1.0, 'potgreen')
    for i in range(6): cyl((.2 + i * .38, 0, -12.25), (.2 + i * .38, .42, -12.25), .016, 'chrome', 8)
    cyl((.2, .42, -12.25), (2.1, .42, -12.25), .016, 'chrome', 8)
    # drain, planters, path, car park
    box(-7, 7, -.10, -.02, Z1 - .32, Z1, 'steel_dull', 0)
    for i in range(70): x = -3.5 + i * .1; box(x, x + .03, -.03, -.004, Z1 - .30, Z1, 'steel_dull', 0)
    box(-20, 20, -.2, -.05, -44, Z1 - .32, 'tarwet', 0)
    for x0, x1 in ((-4.2, -1.0), (1.25, 4.5)):
        box(x0, x1, -.05, .34, -15.4, -14.5, 'concrete', .02)
        r = random.Random(int(x0 * 10))
        for i in range(9): plant(x0 + .25 + (x1 - x0 - .5) * i / 8, -14.95 + r.uniform(-.2, .2), .30, 'bush' if i % 3 else 'pandan', r.uniform(1.3, 1.9))
    quad((-16, -.1, -42), (16, -.1, -42), (16, 13, -42), (-16, 13, -42), emit('carpark', None, 1.1, 'V', 'carpark.png'))
    for x, z in ((-1.9, -24), (3.9, -30)):
        cyl((x, 0, z), (x, 5.2, z), .06, 'steel_dull', 8); cyl((x, 5.2, z), (x + .9, 5.35, z), .04, 'steel_dull', 6); box(x + .6, x + 1.1, 5.28, 5.36, z - .1, z + .1, emit('post', (1, .55, .2), 14, 'V'), 0); lamp('SPOT', (x + .85, 5.2, z), (1, .52, .2), 1500, 'V', .12, angle=2.3)
    r = random.Random(5)
    for tx_, tz in ((-3.4, -27), (2.4, -33), (6.5, -28)):                             # trees, mostly silhouette
        cyl((tx_, 0, tz), (tx_ + .3, 6.4, tz), .15, 'bark', 10, r2=.10)
    lamp('AREA', (-2.6, 2.7, -13.75), VW, 26, 'V', 2.6, .3, aim=(0, -1, -.45)); lamp('AREA', (2.8, 2.7, -13.75), VW, 26, 'V', 2.6, .3, aim=(0, -1, -.45))
    lamp('AREA', (0, 7, -30), (1.0, .56, .24), 420, 'V', 14, 8, aim=(0, -.35, 1)); lamp('AREA', (0, 9, -20), SKY, 160, 'V', 12, 12)
    lamp('AREA', (0, 2.42, 1.35), (1.0, .93, .72), 30, 'C', 1.1, 1.3)
    for a in ((-1.4, -.56, 0, 2.7), (.56, 1.4, 0, 2.7), (-1.4, 1.4, 2.08, 2.7)): box(a[0], a[1], a[2], a[3], .02, .06, 'black', 0, layer='mask')
    LAYER[0] = 'base'

def front(shut):                                           # the lift front, seen from the void deck by whoever is sitting there
    LAYER[0] = 'front'; H = 2.95; XA, XB, hw = -.70, 1.02, .50
    box(-6, 6, -.12, 0, -.3, 9, 'screedv', 0); box(-6, 6, H, H + .2, -.3, 9, 'ceil', 0)
    for a in ((-6, XA - hw - .08, 0, 2.2), (XA + hw + .08, XB - hw - .08, 0, 2.2), (XB + hw + .08, 6, 0, 2.2), (-6, 6, 2.20, H)): box(*a, -.25, 0, 'vwall', .004)
    for X in (XA, XB):
        for s in (-1, 1): box(X + s * (hw), X + s * (hw + .085), 0, 2.10, -.06, .022, 'steel', .005)
        box(X - hw - .085, X + hw + .085, 2.10, 2.2, -.06, .022, 'steel_x', .005); box(X - hw, X + hw, -.05, .003, -.25, .02, 'sillmetal', .002)
    if shut:
        for s in (-1, 1):
            a, b_, g0, g1 = XA + s * .002, XA + s * hw, XA + s * .16, XA + s * .32
            for q in ((a, g0, .01, 2.12), (g1, b_, .01, 2.12), (g0, g1, .01, .86), (g0, g1, 1.80, 2.12)): box(*q, -.06, -.035, 'door', 0)
            quad((min(g0, g1), .86, -.05), (max(g0, g1), .86, -.05), (max(g0, g1), 1.80, -.05), (min(g0, g1), 1.80, -.05), emit('fglass', (1.0, .93, .72), .10, 'V'))
    else:                                                  # Lift A's cabin, lit and empty
        box(XA - 1.05, XA + 1.05, -.1, 0, -2.6, -.25, 'vinyl', 0)
        for s in (-1, 1): box(XA + s * 1.05, XA + s * 1.15, 0, 2.5, -2.7, -.25, 'steel', 0); cyl((XA + s * .995, .92, -.3), (XA + s * .995, .92, -2.5), .019, 'chrome', 10)
        you()
        box(XA - 1.1, XA + 1.1, 0, 2.5, -2.7, -2.6, 'steel', 0); box(XA - 1.1, XA + 1.1, 2.5, 2.6, -2.7, -.25, 'ceil', 0)
        for x in (-.52, 0, .52): box(XA + x - .004, XA + x + .004, 0, 2.5, -2.602, -2.592, 'black', 0)
        cyl((XA - 1, .92, -2.545), (XA + 1, .92, -2.545), .019, 'chrome', 10)
        lamp('AREA', (XA, 2.45, -1.5), (1.0, .93, .70), 30, 'C', 1.1, 1.3); box(XA - .55, XA + .55, 2.47, 2.49, -2.1, -.9, emit('fdiff', (1, .93, .70), 1.0, 'C'), 0)
    # Lift B, boarded
    box(XB - hw, XB + hw, 0, 2.12, -.09, -.05, 'ply', .003)
    for y in (.30, 1.05, 1.85): box(XB - hw - .02, XB + hw + .02, y, y + .10, -.05, -.022, 'ply', .004)
    for x in (-.4, .4):
        for y in (.35, 1.10, 1.90): cyl((XB + x, y, -.022), (XB + x, y, -.018), .010, 'steel_dull', 8)
    quad((XB - .22, 1.24, -.020), (XB + .22, 1.24, -.020), (XB + .22, 1.76, -.020), (XB - .22, 1.76, -.020), pic('notice', 'notice.png'))
    # call plate, floor directory, block name
    cx = (XA + XB) / 2; box(cx - .055, cx + .055, .98, 1.24, 0, .012, 'steel_dull', .004); cyl((cx, 1.10, .012), (cx, 1.10, .022), .024, emit('callb', (1.0, .72, .36), 2.4, 'V'), 20); torus((cx, 1.10, .013), .032, .006, 'chrome', 'z', 24, 8)
    box(XA - .30, XA + .30, 2.28, 2.45, 0, .014, 'steel_dull', .004); box(XA - .10, XA + .10, 2.30, 2.43, .012, .018, 'glassdark', .002)
    box(cx - .13, cx + .13, 1.42, 1.78, 0, .010, 'potwhite', .004); quad((cx - .115, 1.565, .0115), (cx + .115, 1.565, .0115), (cx + .115, 1.645, .0115), (cx - .115, 1.645, .0115), etched('serves', 'serves.png'))
    quad((-3.05, 1.45, .002), (-1.75, 1.45, .002), (-1.75, 1.45 + .29, .002), (-3.05, 1.45 + .29, .002), etched('blkname', 'blkname.png', ink=(.045, .095, .085)))
    standz(1.30, .75, -.25)
    table(-1.55, 3.05)
    pot(1.72, .30, .15, .28, 'terracotta'); plant(1.72, .30, .26, 'bush', 1.6); pot(-1.55, .24, .12, .22, 'potgreen'); plant(-1.55, .24, .2, 'snake', .8)
    pipe([(-1.42, 0, .02), (-1.42, H, .02)], .022, 'pvc')
    tube(-.85, 1.5, .45, 1.5, H - .03, (.90, 1.0, .87), 8, 'V', 40, 'fr'); tube(-2.6, 3.4, -1.4, 3.4, H - .03, VW, 8, 'V', 16, 'fr2')
    lamp('AREA', (4.5, 2.2, 7), (1.0, .56, .24), 40, 'V', 3, 2, aim=(-.7, -.15, -1))
    LAYER[0] = 'base'
m_bark = solid((.16, .13, .10), .9, .5)
def you():                                                 # whoever is still in there: seen from behind, at the back of Lift A, not turning round
    import struct
    A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/'); kept = ART + '/you.bin'; buf = open(kept if os.path.exists(kept) else A + 'people_rajan.bin', 'rb').read(); n = struct.unpack('<I', buf[:4])[0]; head = json.loads(buf[4:4 + n]); base = 4 + n; T = {'u2': '<u2', 'i2': '<i2', 'u1': 'u1', 'i1': 'i1'}      # you.bin: a whole body, head and all, from commit 990edfd (the game's own bodies now carry their heads apart)
    arr = {k: np.frombuffer(buf, T[t], l, base + o) for k, t, o, l in head['arrays']}; lo, hi = np.array(head['lo']), np.array(head['hi']); v = lo + arr['position'].reshape(-1, 3) / 65535 * (hi - lo); idx = arr['index'].reshape(-1, 3)
    k = .96; v = v * k; nod = np.clip((v[:, 1] - 1.42) / .12, 0, 1) * .28; dz = v[:, 1] - 1.45; v[:, 2] += np.sin(nod) * np.maximum(dz, 0); v[:, 1] -= (1 - np.cos(nod)) * np.maximum(dz, 0)
    w = np.stack([-.70 + .10 - v[:, 0], v[:, 1], -1.72 - v[:, 2]], 1); put('you', [tuple(q) for q in w], [tuple(int(i) for i in t) for t in idx], 'you', smooth=True)
def m_you(b):
    x, y, z = b.xyz; c = b.mix(b.math('GREATER_THAN', y, .93), (.012, .013, .016), (.030, .034, .040)); c = b.mix(b.math('GREATER_THAN', y, 1.475), c, (.17, .10, .07)); c = b.mix(b.math('GREATER_THAN', y, 1.525), c, (.008, .007, .007)); hand = b.mul(b.math('LESS_THAN', y, .84), b.math('GREATER_THAN', b.math('ABSOLUTE', b.add(x, .60)), .215)); c = b.mix(hand, c, (.17, .10, .07)); return b.out(b.bsdf(c, .75))
def standz(x, z, a): stand(x, z, a)

def trolley(x, z, yaw):                                    # Mdm Goh's own trolley, read back from the packed game asset, for the title picture
    import struct
    A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/'); buf = open(A + 'people_things.bin', 'rb').read(); n = struct.unpack('<I', buf[:4])[0]; head = json.loads(buf[4:4 + n]); base = 4 + n; T = {'u2': '<u2', 'i2': '<i2', 'u1': 'u1', 'i1': 'i1'}
    m = bpy.data.materials.new('things'); m.use_nodes = True; nt = m.node_tree; p = nt.nodes['Principled BSDF']; im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(A + 'people_things.webp'); nt.links.new(im.outputs[0], p.inputs['Base Color']); r = nt.nodes.new('ShaderNodeTexImage'); r.image = bpy.data.images.load(A + 'people_things_r.webp'); r.image.colorspace_settings.name = 'Non-Color'; nt.links.new(r.outputs[0], p.inputs['Roughness'])
    G = {e['name']: e for e in head['groups']}; c, s_ = math.cos(yaw), math.sin(yaw)
    for name, ox, spin in (('trolley_goh', 0, 0), ('wheel_red', -.15, .35), ('wheel_black', .15, 0)):
        e = G[name]; arr = {k: np.frombuffer(buf, T[t], l, base + o) for k, t, o, l in e['arrays']}; lo, hi = np.array(e['lo']), np.array(e['hi']); v = lo + arr['position'].reshape(-1, 3) / 65535 * (hi - lo)
        if spin: y, zz = v[:, 1].copy(), v[:, 2].copy(); v[:, 1] = y * math.cos(spin) - zz * math.sin(spin); v[:, 2] = y * math.sin(spin) + zz * math.cos(spin)
        X, Z = v[:, 0] + ox, v[:, 2]; w = np.stack([x + X * c + Z * s_, v[:, 1] + .095, z - X * s_ + Z * c], 1); idx = arr['index'].reshape(-1, 3); uv = arr['uv'].reshape(-1, 2) / (65535 if arr['uv'].dtype == np.uint16 else 32767)
        o = put('things', [tuple(q) for q in w], [tuple(int(i) for i in t) for t in idx], m, smooth=True, uvs=[tuple(uv[i]) for t in idx for i in t])

# ---- the control panel. Unit = button radius = 0.1 m. Seen straight on.
def m_panelsteel(b):
    x, y, z = b.xyz; br = b.noise(5, 4, .6, stretch=(.6, 70, 70)); fine = b.noise(20, 3, .6, stretch=(.5, 60, 60)); c = b.mix(b.add(b.mul(br, .6), b.mul(fine, .4)), (.34, .35, .335), (.60, .61, .585))
    smear = b.map(b.noise(7, 6, .62, dist=.8), .42, .72); r = b.add(b.add(.36, b.mul(smear, .16)), b.mul(fine, .06)); c = b.mix(b.mul(smear, .35), c, (.20, .19, .165))
    d = b.n('ShaderNodeVectorMath', {0: b.pos}, operation='LENGTH', out=1); hand = b.mul(b.smooth(d, .30, .11), b.map(b.noise(9, 4, .6), .3, .6)); c = b.mix(b.mul(hand, .5), c, (.82, .81, .76)); r = b.add(r, b.mul(hand, -.10))
    s = b.img('scratch.png', b.mul(x, 1.7), b.add(b.mul(y, 1.7), .3), clip=False, raw=True); c = b.mix(b.mul(s, .55), c, (.9, .9, .85)); n = b.bump(b.add(b.mul(fine, .6), b.mul(s, -1.6)), .12, .0015); n = b.bump(b.noise(5, 2, .4), .06, .015, normal=n); return b.out(b.bsdf(c, r, .85, normal=n, Anisotropic=.4))
def m_btnface(b):
    x, y, z = b.xyz; d = b.n('ShaderNodeVectorMath', {0: b.pos}, operation='LENGTH', out=1); c = b.mix(b.noise(26, 5, .6), (.50, .50, .46), (.70, .69, .64)); worn = b.mul(b.smooth(d, .085, .02), b.map(b.noise(18, 4, .6), .3, .55)); c = b.mix(b.mul(worn, .7), c, (.92, .90, .84))
    sy = b.img('sym_open.png', b.add(b.mul(x, 7.0), .5), b.add(b.mul(y, 7.0), .5), raw=True); ink = b.mul(sy, b.map(b.noise(60, 4, .7), .30, .44)); c = b.mix(b.mul(ink, .94), c, (.018, .018, .017))
    s = b.img('scratch.png', b.mul(x, 3.1), b.mul(y, 3.1), clip=False, raw=True); c = b.mix(b.mul(s, .4), c, (.95, .95, .9)); return b.out(b.bsdf(c, b.map(b.noise(30, 4), .3, .7, .26, .42), b.math('SUBTRACT', .85, b.mul(ink, .8)), normal=b.bump(b.add(b.mul(sy, -1), b.mul(s, -.3)), .5, .002)))
def panel():
    LAYER[0] = 'panel'; X = .50
    # console body: rounded top edge, a lip, falls away below
    o = box(-X, X, -.40, .172, -.06, 0, 'panelsteel', .028, seg=6)
    for x in (-.468, .468): cyl((x, .125, 0), (x, .125, .004), .009, 'chrome', 14); cyl((x, .125, .004), (x, .125, .0045), .0045, 'black', 6)
    for x in (-.33, .33): cyl((x, .125, 0), (x, .125, .003), .006, 'chrome', 14)
    # the big button: escutcheon ring, lamp ring, cap
    torus((0, 0, .001), .131, .010, 'chrome', 'z', 64, 12); lathez(0, 0, [(.128, -.03), (.128, .001), (.120, .001)], 'black', 64)
    lathez(0, 0, [(.1205, -.02), (.1205, .004), (.105, .004), (.105, -.02)], emit('ring', (1.0, .56, .22), 1.5, 'L'), 64)
    lathez(0, 0, [(.103, -.03), (.103, .010), (.099, .0145), (.092, .0155), (.05, .0135), (.0, .013)], 'btnface', 64)
    names = [(-.285, .052, 19), (-.195, .052, 16), (-.285, -.052, 13), (-.195, -.052, 10), (.195, .052, 7), (.285, .052, 4), (.195, -.052, 1), (.285, -.052, 0)]
    for x, y, n in names:
        lathez(x, y, [(.036, -.02), (.036, .002), (.032, .003), (.031, .0005)], 'steel_dull', 32); lathez(x, y, [(.030, -.02), (.030, .004), (.027, .006), (0, .0055)], 'smallbtn', 32)
        s = .030; f = f'btn_{n}.png' if n else 'sym_close.png'; quad((x - s, y - s, .0068), (x + s, y - s, .0068), (x + s, y + s, .0068), (x - s, y + s, .0068), etched(f'b{n}', f))
    for x in (-.40, .40):
        for i in range(5):
            for j in range(4): cyl((x - .024 + i * .012, -.022 + j * .012, -.001), (x - .024 + i * .012, -.022 + j * .012, .0006), .0028, 'black', 8)
    lamp('AREA', (0, .75, .55), (1.0, .95, .78), 5.6, 'K', .9, .35, aim=(0, -.75, -.62)); lamp('AREA', (0, .1, 1.6), (1.0, .93, .78), 1.0, 'K', 1.6, 1.0, aim=(0, 0, -1)); lamp('AREA', (0, 1.1, -.35), (.80, 1.0, .88), .7, 'K', .7, .2, aim=(0, -.9, .42))
    LAYER[0] = 'base'
def m_smallbtn(b): return b.out(b.bsdf(b.mix(b.map(b.noise(40, 4, .7), .4, .7), (.42, .41, .37), (.20, .19, .165)), .42, .3))
def lathez(cx, cy, prof, m, seg=32):                       # turned about z: prof [(r, z)]
    v = []; f = []
    for r, zz in prof:
        for i in range(seg): a = 2 * math.pi * i / seg; v.append((cx + max(r, 1e-4) * math.cos(a), cy + max(r, 1e-4) * math.sin(a), zz))
    for j in range(len(prof) - 1):
        for i in range(seg): i2 = (i + 1) % seg; f.append((j * seg + i, j * seg + i2, (j + 1) * seg + i2, (j + 1) * seg + i))
    o = put('lz', v, f, m); 
    for p in o.data.polygons: p.use_smooth = True
    return normals(o)

# ---------------------------------------------------------------------------------------------- recipes
FR['title'] = (.34, -.52, .50); FR['front'] = (.40, -.50, .50)
def unseen(tag):
    for o in COL.get(tag, []): o.visible_camera = False
def r_land(what, passes, w, spp, opt):
    landing(int(what[4:])); setup(FR['land'], w, spp); unseen('mask')
    for p in passes: show('mask', p == 'C'); show('prop', not (p in 'SN' and what != 'land7')); only(p); shoot(f'{ART}/raw/{what}_{p}.exr')
def r_wet(what, passes, w, spp, opt):
    MASK[0] = True; landing(19); setup(FR['land'], w, 4); show('mask', False); show('prop', False); only(''); bpy.context.scene.cycles.use_denoising = False; shoot(f'{ART}/raw/wet.exr'); MASK[0] = False
def r_cab(what, passes, w, spp, opt):
    cabin(); landing(19); setup(FR['cab'], w, spp); show('mask', False)
    for p in passes:
        k = p == 'K'; show('doors', k); show('doorglass', k)
        for t in ('arch', 'fine', 'prop'): show(t, not k); unseen(t)
        only('K' if k else 'TRWN'); shoot(f'{ART}/raw/cab_{p}.exr')
def figure(x, z):                                          # far off, in white, her back to us
    H = 1.62; lathe(x, z, [(.20, .06), (.185, .4), (.15, .8), (.125, 1.0), (.15, 1.22), (.17, 1.32), (.10, 1.39), (.05, 1.42)], 'whitedress', 24, layer='prop'); lathe(x, z, [(.05, 1.38), (.085, 1.46), (.092, 1.53), (.07, 1.60), (.01, 1.625)], 'hairblack', 20, layer='prop')
    for i in range(26): a = math.pi * i / 25; X = x + math.cos(a) * .065; m_ = (x + math.cos(a) * .080, 1.31, z + .035 + math.sin(a) * .165); cyl((x + math.cos(a) * .085, 1.56, z + .02 + math.sin(a) * .07), m_, .017, 'hairblack', 6, layer='prop'); cyl(m_, (X, .70 + .06 * math.sin(i * 2.1), z + .05 + math.sin(a) * .15), .018, 'hairblack', 6, r2=.007, layer='prop')
    for s_ in (-1, 1): cyl((x + s_ * .155, 1.30, z), (x + s_ * .19, .78, z + .02), .034, 'whitedress', 10, r2=.026, layer='prop')
m_whitedress = solid((.74, .75, .72), .9, .15); m_hairblack = solid((.006, .006, .007), .5, .2)
def r_title(what, passes, w, spp, opt):
    cabin(doors=False); leaves(0, gap=.075); had = set(bpy.context.scene.objects); landing(19); shift = -.60
    figure(.60 + shift * 0 - .035, -8.62)
    for o in bpy.context.scene.objects:
        if o in had or (o.type == 'MESH' and max(v.co.y for v in o.data.vertices) < .22): continue        # our own door frame stays where it is
        o.location.x += shift
    setup(FR['title'], w, spp, 7); show('mask', False); trolley(-.115, .98, 2.22)
    lamp('SPOT', (0, 2.45, -1.55), (.80, 1.0, .88), 420, 'X', .035, aim=(0, -2.45, 2.6), angle=1.1)
    w = (-.115 + .091, .10, .98 + .12); q = (.55, 1.3, 3.4)
    lamp('SPOT', q, (1.0, .90, .80), 34, 'X', .03, aim=tuple(a - b for a, b in zip(w, q)), angle=.17, blend=1); lamp('SPOT', q, (1.0, .95, .88), 9, 'X', .05, aim=(.04 - q[0], .60 - q[1], .85 - q[2]), angle=.20, blend=1); lamp('AREA', (-1.3, 1.9, 4.4), (.62, .80, .74), 10, 'X', 1.6, 1.0, aim=(.55, -.45, -1))
    d = bpy.context.scene.camera.data.dof; d.use_dof = True; d.focus_distance = 5.3; d.aperture_fstop = bpy.context.scene.camera.data.lens / 1000 / .036; only('TRWNX'); shoot(f'{ART}/raw/title_A.exr')
def r_level(what, passes, w, spp, opt):
    level1(); setup(FR['lvl1'], w, spp); unseen('mask')
    for p in passes: show('mask', p == 'C'); only(p); shoot(f'{ART}/raw/level1_{p}.exr')
def r_front(what, passes, w, spp, opt):
    for p in passes: clean(); front(p == 'A'); setup(FR['front'], w, spp); only('VC'); shoot(f'{ART}/raw/front_{p}.exr')
def r_panel(what, passes, w, spp, opt):
    panel(); setup((.5, -.5, .5), w, spp); sc = bpy.context.scene; sc.render.resolution_y = int(w * .56 / 1.04); cam = sc.camera; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.04; cam.data.shift_y = 0; cam.location = B((0, -.08, 2))
    for p in passes: only(p); shoot(f'{ART}/raw/panel_{p}.exr')
RENDER = {'land': r_land, 'wet': r_wet, 'cab': r_cab, 'title': r_title, 'level': r_level, 'front': r_front, 'panel': r_panel}

def export_geo():
    out = {}; V = []; I = []; vo = io = 0
    def add(name, v, i):
        nonlocal vo, io
        out[name] = [vo, len(v), io, len(i)]; V.append(np.round(v * 1000).clip(-32767, 32767).astype('<i2')); I.append(i.astype('<u2')); vo += len(v); io += len(i); print(name, len(v), 'verts', len(i) // 3, 'tris')
    clean(); landing(19); add('arch', *geo(['arch', 'proxy']))
    for s in (19, 16, 13, 10, 7, 4):
        clean(); landing(s); COL['near'] = [o for o in COL['prop'] if max(-v.co.y for v in o.data.vertices) > -3.4]
        if COL['near']: add(f'p{s}', *geo(['near']))
    clean(); cabin(doors=False); keep = [o for o in COL['cab'] if o.visible_camera and (max(o.dimensions) > .25 or len(o.data.vertices) == 8)]; COL['cab'] = keep; add('cab', *geo(['cab']))
    clean(); level1(); COL['l'] = [o for o in COL['lvl1'] if (o.name.split('.')[0] in ('box', 'quad', 'lathe', 'cyl') and (o.dimensions.length > .5)) or o.name.startswith('tyre')]; v, i = geo(['l']); add('level1', v, i)
    import struct
    vb = np.concatenate(V).tobytes(); vb += b'\0' * (-len(vb) % 4); ib = np.concatenate(I).tobytes(); head = json.dumps({'groups': out, 'v': vo, 'i': io}).encode(); head += b' ' * (-(len(head) + 4) % 4)
    open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/set/geo.bin'), 'wb').write(struct.pack('<I', len(head)) + head + vb + ib); print('geo.bin', 4 + len(head) + len(vb) + len(ib))
