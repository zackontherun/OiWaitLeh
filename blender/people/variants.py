"""More neighbours from the same tailor. A variant borrows one neighbour's pattern (hair, garments, things) and changes the person inside it:
body, age, face, skin, hair colour, cloth. Run any step with PEOPLE_AS=<name> and the pattern as who, for example PEOPLE_AS=devi python person.py goh"""
import os
import numpy as np
NAME = os.environ.get('PEOPLE_AS', '')
rgb = lambda *c: np.array(c, float) / 255
F = dict
SPEC = {
 # Mrs Devi, 51. Tall, broad, black hair she still sets every Sunday
 'devi': F(of='goh', seed=11, tag='44-0509',
   cast=F(height=1.63, macro=F(male=0.0, age=48, race=F(caucasian=.62, african=.24, asian=.14), muscle=.48, weight=.74, height=.5, prop=.5, cup=.55, firm=.4)),
   head=F(macro=F(male=0.0, age=50, race=F(caucasian=.62, african=.24, asian=.14), muscle=.44, weight=.70, height=.5, prop=.5, cup=.55, firm=.4),
     detail={'eyes/~eye-trans': .20, 'eyes/~eye-scale': .50, 'eyes/~eye-height2': .35, 'eyes/~eye-bag': .35, 'eyes/~eye-corner2': .15, 'mouth/mouth-scale-horiz': .20, 'mouth/mouth-lowerlip-height': .25, 'head/head-fat': .25, 'head/head-scale-horiz': .20, 'cheek/~cheek-volume': .30, 'nose/nose-scale-vert': .25, 'nose/nose-hump': .30, 'chin/chin-width': .25, 'asym/asym-eye-2-r': .4, 'asym/asym-brown-1-l': .5, 'asym/asym-mouth-1-l': .4}),
   age=F(nl=.62, mar=.35, fore=.35, crow=.40, glab=.40, bag=.80, neck=.55, fine=.40, lipv=.55, pores=.8, spots=.2, vein=.4),
   skin=F(base=rgb(138, 104, 82), warm=rgb(126, 82, 66), cold=rgb(80, 66, 66), deep=rgb(52, 32, 26), lip=rgb(116, 66, 62), white=rgb(156, 120, 94)), brow=F(n=280, col=rgb(24, 20, 20), wide=.030),
   hair=(rgb(20, 18, 20), rgb(58, 52, 52)), root=rgb(26, 22, 22), core=(rgb(14, 12, 14), rgb(44, 40, 42)),
   pal=F(blouse=rgb(128, 48, 78), leafa=rgb(206, 158, 96), leafb=rgb(84, 26, 52), button=rgb(222, 190, 130), collar=rgb(128, 48, 78), trousers=rgb(44, 40, 52), shoe=rgb(74, 50, 38))),
 # Wei Jun, 22. All arms and legs, a shirt from his first job
 'jun': F(of='rajan', seed=12, tag='44-1122',
   cast=F(height=1.82, macro=F(male=1.0, age=22, race=F(asian=1.0), muscle=.42, weight=.26, height=.7, prop=.6)),
   head=F(macro=F(male=1.0, age=23, race=F(asian=1.0), muscle=.42, weight=.26, height=.7, prop=.6),
     detail={'eyes/~eye-trans': .20, 'eyes/~eye-scale': .35, 'eyes/~eye-height2': .10, 'eyes/~eye-bag': .30, 'eyes/~eye-eyefold': -.30, 'mouth/mouth-scale-horiz': -.10, 'mouth/mouth-angles': -.10, 'head/head-oval': .45, 'head/head-scale-vert': .20, 'cheek/~cheek-volume': -.40, 'cheek/~cheek-bones': .30, 'chin/chin-width': -.35, 'ears/~ear-wing': .55, 'ears/~ear-scale': .30, 'asym/asym-eye-3-l': .4, 'asym/asym-jaw-1-l': .5, 'asym/asym-nose-1-r': .4}),
   age=F(nl=.16, mar=.10, fore=.06, crow=.08, glab=.10, bag=.60, neck=.30, fine=.12, lipv=.5, pores=1.0, spots=.0, vein=.5), stubble=.12,
   skin=F(base=rgb(204, 180, 158), warm=rgb(188, 136, 118), cold=rgb(124, 116, 122), deep=rgb(96, 64, 54), lip=rgb(160, 108, 102), white=rgb(214, 192, 170)), brow=F(n=230, col=rgb(34, 28, 28), wide=.032),
   hair=(rgb(16, 15, 17), rgb(40, 36, 38)), root=rgb(26, 23, 24),
   pal=F(shirt=rgb(196, 200, 204), shirtb=rgb(120, 128, 138), collar=rgb(186, 190, 196), trousers=rgb(34, 38, 52), shoe=rgb(28, 27, 28))),
 # Mr Tan, 57. Drives nights. Wide, slow, never without the cap
 'tan': F(of='sim', seed=13, tag='44-0838',
   cast=F(height=1.71, macro=F(male=1.0, age=55, race=F(asian=1.0), muscle=.56, weight=.80, height=.5, prop=.5), detail={'neck/neck-scale-vert': -.2}),
   head=F(macro=F(male=1.0, age=58, race=F(asian=1.0), muscle=.50, weight=.80, height=.5, prop=.5),
     detail={'eyes/~eye-trans': .20, 'eyes/~eye-scale': .15, 'eyes/~eye-bag': .75, 'eyes/~eye-eyefold': -.35, 'eyes/~eye-corner2': -.25, 'mouth/mouth-scale-horiz': .25, 'mouth/mouth-lowerlip-height': .20, 'mouth/mouth-angles': -.20, 'head/head-fat': .45, 'head/head-square': .35, 'cheek/~cheek-volume': .45, 'nose/nose-scale-horiz': .45, 'nose/nose-volume': .30, 'chin/chin-width': .35, 'asym/asym-eye-4-r': .4, 'asym/asym-jaw-2-r': .4, 'asym/asym-mouth-2-l': .5}),
   age=F(nl=.95, mar=.60, fore=.55, crow=.60, glab=.75, bag=1.0, neck=.7, fine=.50, lipv=.6, pores=1.2, spots=.45, vein=.6), stubble=.6,
   skin=F(base=rgb(178, 142, 114), warm=rgb(164, 104, 84), cold=rgb(104, 90, 90), deep=rgb(80, 50, 40), lip=rgb(136, 88, 80), white=rgb(190, 156, 126)), brow=F(n=260, col=rgb(48, 42, 40), wide=.042),
   hair=(rgb(40, 37, 37), rgb(104, 98, 96)), root=rgb(70, 64, 62), scalp=rgb(66, 60, 58),
   pal=F(polo=rgb(52, 84, 72), polob=rgb(206, 202, 190), polod=rgb(40, 62, 54), collar=rgb(34, 58, 50), bermudas=rgb(58, 58, 62), cap=rgb(126, 44, 38), capd=rgb(84, 32, 30))),
 # Kak Yati, 63. Small and round, the best rendang on the block
 'yati': F(of='nurul', seed=14, tag='44-0216',
   cast=F(height=1.51, macro=F(male=0.0, age=62, race=F(asian=.70, caucasian=.15, african=.15), muscle=.38, weight=.76, height=.35, prop=.45, cup=.5, firm=.3)),
   head=F(macro=F(male=0.0, age=66, race=F(asian=.70, caucasian=.15, african=.15), muscle=.38, weight=.74, height=.35, prop=.45, cup=.5, firm=.3),
     detail={'eyes/~eye-trans': .22, 'eyes/~eye-scale': .30, 'eyes/~eye-height2': .10, 'eyes/~eye-bag': .55, 'eyes/~eye-eyefold': -.45, 'eyes/~eye-corner2': -.45, 'mouth/mouth-angles': .15, 'mouth/mouth-scale-horiz': .20, 'mouth/mouth-laugh-lines': .4, 'nose/nose-scale-horiz': .35, 'head/head-fat': .35, 'head/head-round': .45, 'cheek/~cheek-volume': .45, 'chin/chin-width': .20, 'asym/asym-eye-5-l': .4, 'asym/asym-mouth-1-r': .4}),
   age=F(nl=.85, mar=.70, fore=.60, crow=.90, glab=.35, bag=.80, neck=.9, fine=.70, lipv=.7, pores=.7, spots=.6, vein=.4),
   skin=F(base=rgb(168, 134, 108), warm=rgb(152, 102, 86), cold=rgb(98, 84, 86), deep=rgb(74, 46, 38), lip=rgb(136, 84, 80), white=rgb(182, 148, 120)), brow=F(n=200, col=rgb(72, 62, 58), wide=.024),
   hair=(rgb(30, 26, 26), rgb(60, 54, 54)), root=rgb(30, 25, 25),
   pal=F(jacket=rgb(104, 76, 122), tudung=rgb(74, 122, 128), pants=rgb(62, 50, 48), shoe=rgb(120, 96, 88))),
}
# Her. Nobody's neighbour. Her hair is made in src/ghosts/attack.js
SPEC['her'] = F(of='goh', seed=21, tag='44-0000',
   cast=F(height=1.66, macro=F(male=0.0, age=27, race=F(asian=1.0), muscle=.30, weight=.12, height=.6, prop=.6, cup=.4, firm=.6)),
   head=F(macro=F(male=0.0, age=30, race=F(asian=1.0), muscle=.25, weight=.02, height=.6, prop=.6, cup=.4, firm=.6),
     detail={'eyes/~eye-trans': .15, 'eyes/~eye-scale': 1.0, 'eyes/~eye-height2': .55, 'eyes/~eye-bag': 1.0, 'eyes/~eye-push1': -.6, 'mouth/mouth-scale-horiz': .75, 'mouth/mouth-angles': -.35, 'mouth/mouth-upperlip-height': -.5, 'head/head-fat': -1.0, 'head/head-oval': .8, 'head/head-scale-vert': .55, 'cheek/~cheek-volume': -1.0, 'cheek/~cheek-bones': 1.0, 'cheek/~cheek-inner': -1.0, 'chin/chin-width': -.7, 'chin/chin-height': .35, 'forehead/forehead-temple': -1.0, 'nose/nose-scale-horiz': -.35, 'asym/asym-eye-3-l': .9, 'asym/asym-jaw-1-l': .9, 'asym/asym-mouth-1-r': .8}),
   age=F(nl=.55, mar=.5, fore=.05, crow=.3, glab=.5, bag=1.6, neck=1.3, fine=.6, lipv=1.6, pores=.7, spots=.0, vein=2.2),
   skin=F(base=rgb(186, 190, 186), warm=rgb(150, 128, 126), cold=rgb(92, 100, 112), deep=rgb(48, 38, 42), lip=rgb(92, 74, 80), white=rgb(206, 210, 206)), brow=F(n=60, col=rgb(60, 56, 58), wide=.018),
   hair=(rgb(5, 5, 6), rgb(18, 17, 19)), root=rgb(10, 9, 11), core=(rgb(4, 4, 5), rgb(14, 13, 15)),
   pal=F(blouse=rgb(196, 194, 182), leafa=rgb(188, 186, 174), leafb=rgb(186, 184, 172), button=rgb(180, 178, 168), collar=rgb(192, 190, 178), trousers=rgb(190, 188, 176), shoe=rgb(30, 28, 28)))
V = SPEC.get(NAME)
if NAME and not V: raise SystemExit(f'no such neighbour: {NAME}')
def name(who): return NAME or who
def col(k, default): return V['pal'].get(k, default) if V else default
def get(k, default): return V.get(k, default) if V else default
def patch(table, key, new=None, **more):
    """put the variant's row where the pattern's row was"""
    if not V: return
    w = V['of']; row = V.get(key) if new is None else new
    if row is None: return
    if isinstance(table[w], dict): table[w] = {**table[w], **row, **more}
    else: table[w] = row
