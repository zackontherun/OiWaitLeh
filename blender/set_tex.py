# Small painted plates (signs, scratches, windows). Original wording only. python set_tex.py <outdir>
import sys, os, random, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
out = sys.argv[1]
SB = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'; SR = '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf'
NB = '/usr/share/fonts/truetype/liberation/LiberationSansNarrow-Bold.ttf'
if not os.path.exists(NB): NB = SB
F = lambda p, s: ImageFont.truetype(p, s)
rnd = random.Random(44)

def worn(im, amount=.35, seed=1, blur=1.2):          # knock flakes out of paint
    r = random.Random(seed); w, h = im.size
    n = Image.effect_noise((w // 4 + 1, h // 4 + 1), 90).resize((w, h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(blur))
    m = n.point(lambda v: 0 if v < 128 - 60 * (1 - amount) else 255)
    from PIL import ImageChops
    return ImageChops.multiply(im, m.filter(ImageFilter.GaussianBlur(.6)))

# storey numbers, white = paint
for n in (19, 16, 13, 10, 7, 4, 1):
    im = Image.new('L', (512, 512), 0); d = ImageDraw.Draw(im); f = F(SB, 400 if n > 9 else 440); t = str(n)
    b = d.textbbox((0, 0), t, font=f); x = (512 - (b[2] - b[0])) / 2 - b[0]; y = (512 - (b[3] - b[1])) / 2 - b[1]
    d.text((x, y), t, font=f, fill=255)
    if n > 9: im = im.transform((512, 512), Image.AFFINE, (1.0, 0, 0, 0, 1, 0))
    worn(im, .30, n).save(f'{out}/num_{n}.png')

# keyed scratches: white on black, tileable enough
im = Image.new('L', (1024, 1024), 0); d = ImageDraw.Draw(im)
for _ in range(420):
    x, y = rnd.random() * 1024, rnd.random() * 1024; a = rnd.gauss(1.35, .55); L = abs(rnd.gauss(0, 60)) + 8; c = rnd.randint(25, 120)
    pts = []; 
    for i in range(6): pts.append((x + math.cos(a) * L * i / 5 + rnd.gauss(0, 1.2), y + math.sin(a) * L * i / 5 + rnd.gauss(0, 1.2)))
    d.line(pts, fill=c, width=1)
f = F(SR, 46)
def keyed(pts, w=1, c=170):
    for i in range(len(pts) - 1): d.line([pts[i], pts[i + 1]], fill=c, width=w)
def letter(strokes, x, y, k):
    for st in strokes:
        for _ in range(2): keyed([(x + px * k + rnd.gauss(0, 1.3), y + py * k + rnd.gauss(0, 1.3)) for px, py in st], 1, 150)
letter([[(0, 0), (.05, 1)], [(.6, .02), (.04, .52), (.66, 1.02)]], 240, 610, 56); letter([[(0, .5), (.5, .48)], [(.24, .25), (.27, .78)]], 296, 616, 50); letter([[(.1, .02), (.62, 0)], [(.42, 0), (.45, .8), (.22, 1), (0, .8)]], 340, 606, 56)
for ox in (0, 44): letter([[(.42, 0), (0, .62), (.66, .60)], [(.46, .30), (.44, 1.05)]], 660 + ox, 528, 58)
keyed([(420, 300), (520, 420), (505, 470), (610, 560)]); keyed([(700, 200), (640, 330), (650, 420)])
im.save(f'{out}/scratch.png')

def paper(w, h, tone=(226, 221, 205)):
    im = Image.new('RGB', (w, h), tone); n = Image.effect_noise((w, h), 14).convert('L')
    return Image.blend(im, Image.merge('RGB', (n, n, n)), .10)
# the clearance notice: four things, each big enough to read from the back of the lift
def fit(d, box, t, path, fill, align='l', top=None):     # biggest type that fits the box
    x0, y0, x1, y1 = box; z = 10
    while True:
        b = d.textbbox((0, 0), t, font=F(path, z + 2))
        if b[2] - b[0] > x1 - x0 or b[3] - b[1] > y1 - y0: break
        z += 2
    b = d.textbbox((0, 0), t, font=F(path, z)); w, h = b[2] - b[0], b[3] - b[1]; d.text((x0 - b[0] + (0 if align == 'l' else (x1 - x0 - w) / 2), (y0 + y1 - h) / 2 - b[1]), t, font=F(path, z), fill=fill)
im = paper(540, 640); d = ImageDraw.Draw(im); INK = (30, 32, 30)
d.rectangle((0, 0, 540, 132), fill=(34, 66, 60)); fit(d, (40, 28, 500, 106), 'NOTICE', SB, (236, 232, 218), 'c')
fit(d, (40, 160, 500, 270), 'BLK 44', SB, INK, 'c'); fit(d, (40, 292, 500, 352), 'to be emptied by', SR, INK, 'c'); fit(d, (40, 374, 500, 480), '31 DEC', SB, INK, 'c')
d.rectangle((40, 510, 500, 610), outline=INK, width=7); fit(d, (62, 528, 478, 592), 'No. 44-0744', SB, INK, 'c'); im.save(f'{out}/notice.png')
# in a fire, take the stairs: a picture, no words
im = Image.new('RGB', (420, 420), (224, 222, 210)); d = ImageDraw.Draw(im); G = (30, 58, 52)
d.rounded_rectangle((8, 8, 412, 412), 26, outline=G, width=14)
for i in range(6): d.rectangle((52 + i * 53, 330 - i * 44, 52 + i * 53 + 53, 372), fill=G)
d.ellipse((128, 52, 182, 106), fill=G); d.line((156, 110, 172, 198), fill=G, width=38); d.line((172, 198, 232, 236), fill=G, width=26); d.line((168, 196, 122, 262), fill=G, width=26); d.line((160, 126, 224, 158), fill=G, width=20); d.line((154, 126, 104, 168), fill=G, width=20)
d.polygon([(330, 60), (366, 118), (358, 160), (318, 166), (300, 128), (316, 112)], fill=(196, 128, 28)); im.save(f'{out}/fire.png')
# plate over the door, in the four languages
TB = os.environ.get('TAMIL', '/home/user/htl/art/font/package/NotoSansTamil_700Bold.ttf'); CJ = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
im = Image.new('L', (1200, 420), 0); d = ImageDraw.Draw(im); fit(d, (20, 30, 400, 190), 'LIFT', SB, 255); fit(d, (20, 250, 330, 400), 'LIF', SB, 255)
fit(d, (560, 20, 860, 200), '\u7535\u68af', CJ, 255); fit(d, (560, 240, 1180, 400), '\u0bae\u0bbf\u0ba9\u0bcd\u0ba4\u0bc2\u0b95\u0bcd\u0b95\u0bbf', TB if os.path.exists(TB) else SB, 255); im.save(f'{out}/lifta.png')
im = Image.new('L', (700, 260), 0); d = ImageDraw.Draw(im); fit(d, (20, 20, 680, 240), 'LIFT A', SB, 255); im.save(f'{out}/serves.png')
# camera sticker
im = Image.new('RGB', (420, 420), (206, 160, 40)); d = ImageDraw.Draw(im); K = (22, 22, 20); d.rounded_rectangle((8, 8, 412, 412), 24, outline=K, width=12)
d.polygon([(80, 120), (276, 74), (300, 164), (102, 212)], fill=K); d.polygon([(292, 84), (356, 82), (362, 128), (306, 146)], fill=K); d.line((170, 200, 150, 262), fill=K, width=26); d.line((96, 262, 206, 262), fill=K, width=22); fit(d, (70, 292, 350, 384), 'CCTV', SB, K, 'c'); im.save(f'{out}/cctv.png')
# a bell, for the alarm button
im = Image.new('L', (256, 256), 0); d = ImageDraw.Draw(im); d.pieslice((66, 44, 190, 190), 180, 360, fill=255); d.rectangle((66, 116, 190, 172), fill=255); d.rectangle((48, 168, 208, 188), fill=255); d.ellipse((108, 184, 148, 220), fill=255); im.save(f'{out}/bell.png')
# seals on the dead flats
for n in ('0714', '0402', '1608'):
    im = paper(900, 420, (232, 230, 220)); d = ImageDraw.Draw(im); d.rectangle((0, 0, 900, 420), outline=INK, width=22); fit(d, (50, 50, 850, 300), n, SB, INK, 'c'); d.rectangle((60, 322, 840, 350), fill=INK); d.rectangle((60, 366, 520, 380), fill=(120, 120, 114)); im.save(f'{out}/seal_{n}.png')
# paper tags, dozens, each with its number
im = Image.new('RGBA', (600, 1100), (0, 0, 0, 0)); r = random.Random(4)
for j in range(9):
    for i in range(4):
        if r.random() < .10: continue
        t = Image.new('RGBA', (124, 96), (228, 226, 214, 255)); q = ImageDraw.Draw(t); q.rectangle((0, 0, 123, 95), outline=(90, 90, 84, 255), width=3); fit(q, (10, 22, 114, 80), '%03d' % r.randint(101, 996), SB, INK + (255,), 'c'); q.ellipse((57, 5, 67, 15), fill=(60, 60, 58, 255)); t = t.rotate(r.gauss(0, 5), expand=True, resample=Image.BICUBIC); im.alpha_composite(t, (14 + i * 146 + r.randint(-6, 6), 12 + j * 118 + r.randint(-6, 6)))
im.save(f'{out}/tags.png')
# a child's drawing: home, everybody holding hands. The second one was drawn lower down.
def crayon(d, pts, c, w=9, r=random.Random(2)):
    for k in range(3): d.line([(x + r.gauss(0, 2.2), y + r.gauss(0, 2.2)) for x, y in pts], fill=c, width=w, joint='curve')
def drawing(f, wrong):
    im = paper(420, 520, (234, 230, 214)); d = ImageDraw.Draw(im); BLU, GRN, BRN, YEL, BLK = (52, 84, 150), (60, 128, 70), (120, 78, 44), (214, 168, 40), (24, 22, 24)
    if not wrong:
        crayon(d, [(70, 240), (70, 90), (200, 90), (200, 240), (70, 240)], BLU, 11); crayon(d, [(112, 240), (112, 170), (156, 170), (156, 240)], BRN, 10)
        for x in (90, 130, 170): crayon(d, [(x - 10, 110), (x + 10, 110), (x + 10, 134), (x - 10, 134), (x - 10, 110)], YEL, 8)
        d.ellipse((310, 40, 380, 110), fill=YEL); crayon(d, [(20, 440), (400, 436)], GRN, 16); crowd = ((90, 1.0, BLU), (170, 1.15, GRN), (250, .75, YEL), (320, .6, BRN))
    else: crayon(d, [(20, 470), (400, 468)], BLK, 14); crowd = ((70, .62, BLU), (140, .55, GRN))
    for x, k, c in crowd:
        y = 432; crayon(d, [(x, y), (x + 14 * k, y - 60 * k), (x + 28 * k, y)], c, 9); crayon(d, [(x + 14 * k, y - 60 * k), (x + 14 * k, y - 118 * k)], c, 13); crayon(d, [(x - 22 * k, y - 84 * k), (x + 50 * k, y - 84 * k)], c, 9); d.ellipse((x - 8 * k, y - 160 * k, x + 36 * k, y - 116 * k), outline=c, width=9)
    if wrong:
        crayon(d, [(290, 466), (300, 250), (310, 466)], BLK, 11); crayon(d, [(300, 250), (300, 90)], BLK, 16); crayon(d, [(300, 150), (232, 300), (214, 440)], BLK, 10); crayon(d, [(300, 150), (360, 300), (372, 450)], BLK, 10)
        for i in range(26): crayon(d, [(300 + r.gauss(0, 16), 44), (300 + r.gauss(0, 34), 210 + r.gauss(0, 30))], BLK, 6)
    im.save(f'{out}/{f}')
drawing('drawing1.png', False); drawing('drawing2.png', True)
# repair stand
im = Image.new('RGB', (480, 760), (214, 170, 44)); d = ImageDraw.Draw(im)
n = Image.effect_noise((480, 760), 40).convert('L'); im = Image.blend(im, Image.merge('RGB', (n, n, n)), .08); d = ImageDraw.Draw(im)
d.rectangle((26, 26, 454, 734), outline=(26, 25, 22), width=10); y = 90
for t, s in (('LIFT B', 104), ('UNDER', 92), ('REPAIR', 92)): 
    b = d.textbbox((0, 0), t, font=F(SB, s)); d.text(((480 - b[2]) / 2, y), t, font=F(SB, s), fill=(26, 25, 22)); y += int(s * 1.35)
d.polygon([(240, 470), (340, 650), (140, 650)], outline=(26, 25, 22), fill=(26, 25, 22)); d.polygon([(240, 505), (312, 634), (168, 634)], fill=(214, 170, 44)); d.rectangle((232, 545, 248, 598), fill=(26, 25, 22)); d.rectangle((232, 608, 248, 622), fill=(26, 25, 22)); im.save(f'{out}/stand.png')
# next block at night: few lit windows. Emission picture.
W, H = 1024, 1024; im = Image.new('RGB', (W, H), (7, 9, 12)); d = ImageDraw.Draw(im); r = random.Random(9)
for fy in range(16):
    y = fy * 64
    d.rectangle((0, y, W, y + 14), fill=(20, 21, 22))                      # corridor slab edge
    for fx in range(16):
        x = fx * 64; k = r.random()
        d.rectangle((x, y + 16, x + 60, y + 60), fill=(9, 11, 13))
        if k < .16: d.rectangle((x + 10, y + 22, x + 46, y + 52), fill=(r.randint(170, 235), r.randint(110, 160), r.randint(50, 80)))
        elif k < .24: d.rectangle((x + 10, y + 22, x + 46, y + 52), fill=(150, 175, 160))
        elif k < .27: d.rectangle((x + 14, y + 24, x + 42, y + 50), fill=(60, 90, 140))
        else: d.rectangle((x + 10, y + 22, x + 46, y + 52), fill=(14, 16, 19))
        if k < .27:
            for g in range(3): d.line((x + 10 + g * 12 + 6, y + 22, x + 10 + g * 12 + 6, y + 52), fill=(12, 12, 12), width=2)
    if fy % 1 == 0:
        for fx in (2, 7, 12): d.rectangle((fx * 64 + 20, y + 16, fx * 64 + 40, y + 19), fill=(190, 215, 200))
im.save(f'{out}/nextblock.png')
# multi-storey car park bands
im = Image.new('RGB', (1024, 512), (5, 6, 8)); d = ImageDraw.Draw(im)
for i in range(6):
    y = 20 + i * 82; d.rectangle((0, y, 1024, y + 26), fill=(58, 54, 46)); d.rectangle((0, y + 26, 1024, y + 80), fill=(112, 78, 38))
    for x in range(20, 1024, 86): d.rectangle((x, y + 31, x + 44, y + 35), fill=(255, 214, 140)); d.rectangle((x + 60, y + 26, x + 70, y + 80), fill=(40, 34, 25))
    for x in range(10, 1024, 58):
        if r.random() < .5: d.rounded_rectangle((x, y + 52, x + 46, y + 80), 8, fill=(20, 19, 20))
im.filter(ImageFilter.GaussianBlur(1.2)).save(f'{out}/carpark.png')
# letterbox number strip
im = Image.new('L', (1024, 768), 0); d = ImageDraw.Draw(im)
k = 0
for r_ in range(6):
    for c in range(8):
        t = '%02d-%03d' % (1 + (k // 4), 101 + 2 * (k % 8)); d.text((c * 128 + 22, r_ * 128 + 84), t, font=F(SR, 22), fill=230); k += 1
im.save(f'{out}/letters.png')
im = Image.new('L', (512, 256), 0); d = ImageDraw.Draw(im); d.text((30, 10), '44', font=F(SB, 230), fill=255); worn(im, .25, 5).save(f'{out}/blk44.png')
im = Image.new('L', (900, 200), 0); d = ImageDraw.Draw(im); d.text((14, 10), 'Blk 44', font=F(SB, 110), fill=255); d.text((16, 132), 'Embun Road', font=F(SR, 52), fill=255); im.save(f'{out}/blkname.png')
# calendar with no brand
im = paper(300, 420, (230, 224, 208)); d = ImageDraw.Draw(im); d.rectangle((0, 0, 300, 90), fill=(60, 92, 84)); d.text((96, 110), '19', font=F(SB, 110), fill=(50, 60, 58))
for i in range(6): d.line((30, 270 + i * 24, 270, 270 + i * 24), fill=(150, 146, 134), width=2)
im.save(f'{out}/calendar.png')
# door-open symbol for the big button: < | > pointing out
im = Image.new('L', (512, 512), 0); d = ImageDraw.Draw(im)
d.polygon([(210, 150), (210, 362), (92, 256)], fill=255); d.polygon([(302, 150), (302, 362), (420, 256)], fill=255); d.rectangle((246, 130, 266, 382), fill=255)
im.save(f'{out}/sym_open.png')
im = Image.new('L', (512, 512), 0); d = ImageDraw.Draw(im)
d.polygon([(90, 150), (90, 362), (208, 256)], fill=255); d.polygon([(422, 150), (422, 362), (304, 256)], fill=255); d.rectangle((246, 130, 266, 382), fill=255)
im.save(f'{out}/sym_close.png')
for n in (19, 16, 13, 10, 7, 4, 1):
    im = Image.new('L', (256, 256), 0); d = ImageDraw.Draw(im); f = F(SB, 128); t = str(n); b = d.textbbox((0, 0), t, font=f); d.text(((256 - b[0] - b[2]) / 2, (256 - b[1] - b[3]) / 2), t, font=f, fill=255); im.save(f'{out}/btn_{n}.png')
print('tex ok')
