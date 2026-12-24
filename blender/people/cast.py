"""Who they are. Ordinary neighbours."""
CAST = {
 'goh': dict(height=1.52, macro=dict(male=0.0, age=64, race=dict(asian=1.0), muscle=.42, weight=.60, height=.35, prop=.45, cup=.45, firm=.3),
   detail={'measure/measure-shoulder-dist': -.35, 'neck/neck-scale-vert': -.2, 'eyes/~eye-height2': .55, 'eyes/~eye-height1': .25, 'eyes/~eye-scale': .15, 'mouth/mouth-angles': .45, 'head/head-age': -.25, 'cheek/~cheek-volume': .25, 'eyebrows/eyebrows-angle': .2, 'eyes/~eye-bag': -.3}),
 'rajan': dict(height=1.76, macro=dict(male=1.0, age=46, race=dict(caucasian=.62, african=.22, asian=.16), muscle=.55, weight=.54, height=.6, prop=.6),
   detail={'eyes/~eye-height2': .25, 'mouth/mouth-angles': .25, 'nose/nose-scale-horiz': .25, 'eyes/~eye-scale': .15}),
 'sim': dict(height=1.64, macro=dict(male=1.0, age=76, race=dict(asian=1.0), muscle=.36, weight=.20, height=.4, prop=.5),
   detail={'measure/measure-shoulder-dist': -.55, 'measure/measure-neck-circ': -.3, 'torso/torso-scale-horiz': -.35, 'eyes/~eye-height2': .45, 'eyes/~eye-height1': .2, 'mouth/mouth-angles': .30, 'head/head-fat': -.55, 'cheek/~cheek-volume': -.45, 'cheek/~cheek-bones': .4, 'ears/~ear-scale': .3, 'eyebrows/eyebrows-angle': .2}),
 'nurul': dict(height=1.60, macro=dict(male=0.0, age=28, race=dict(asian=.72, caucasian=.14, african=.14), muscle=.45, weight=.48, height=.45, prop=.6, cup=.45, firm=.6),
   detail={'measure/measure-shoulder-dist': -.25, 'measure/measure-hips-circ': -.35, 'eyes/~eye-height2': .12, 'eyes/~eye-scale': .15, 'mouth/mouth-angles': .30, 'cheek/~cheek-volume': .15, 'nose/nose-scale-horiz': -.15}),
}
import variants
variants.patch(CAST, 'cast')
