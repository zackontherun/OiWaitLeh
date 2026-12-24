"""The woman in white as the game camera sees her: one card per pose, three lamps in three channels (landing tube, light from behind, cabin). usage: cards.py [spp] [poses]"""
from figure import *
from PIL import Image
W, Hh, X0, Y0, WM, HM = 320, 576, -.55, -.03, 1.10, 1.98
AT = dict(back=(.55, -4.6), backturn=(.5, -4.2), side=(.6, -4.4), front=(.3, -1.9), one=(.2, -1.4), reach=(.12, -1.0), sill=(0., -.40), glimpse=(.6, -5.))
POSES['glimpse'] = dict(face=8, head=(10, -6, 3), arm=(-42, 0), elbow=2, hair='front')
def shifted(D, res):                                        # looks straight ahead like the game: only the picture slides
    s = bpy.context.scene; c = bpy.data.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.angle_y = 2 * math.atan(HM / 2 / D); c.shift_y = (Y0 + HM / 2 - 1.42) / HM; c.shift_x = (X0 + WM / 2) / HM; o = bpy.data.objects.new('c', c); s.collection.objects.link(o); s.camera = o; o.rotation_euler = (math.pi / 2, 0, 0); return o
def calib():
    reset((8, 8), 64); light('POINT', (0, 2, 0), (0, 0, 0), 100, .1); mesh('p', np.array([[-1, 0, 1], [1, 0, 1], [1, 0, -1], [-1, 0, -1.]]), [[0, 1, 2, 3]], flat('w', (1, 1, 1), 1, spec=0)); camera((0, 1.5, .01), (0, 0, 0), 10); a = shoot(WORK + '/cal'); return a[3:5, 3:5, :3].mean() * math.pi * 4 / 100       # candela per watt
if __name__ == '__main__':
    spp = int(sys.argv[1]) if len(sys.argv) > 1 else 24; names = sys.argv[2:] or list(AT); cd = calib(); print('cd per W', cd)
    for n in names:
        k_ = 1.75 if n == 'sill' else 1; reset((int(W * k_), int(Hh * k_)), spp, film=True); d = figure(n, 11000); a = math.radians(d['face']); x, z = AT[n]; D = 6 - z
        for o in d['objs']: o.rotation_euler = (0, 0, a); o.location = B((0, .035, 0))
        shifted(D, None).location = B((0, 1.42, D)); lamps = []
        for k, p, s in (('T', (.1, 2.52, -1.35), .22), ('R', (.5, 2.45, -5.6 if z > -4 else -7.0), .22), ('C', (0, 2.0, 1.2) if n != 'sill' else (-.25, 1.62, 1.6), .30)): lamps.append((k, light('POINT', np.array(p) - [x, 0, z], (0, 0, 0), 1 / cd, s)))
        out = {}
        for k, l in lamps:
            for _, m in lamps: m.hide_render = m is not l
            out[k] = shoot(f'{WORK}/card_{n}_{k}')
        np.savez_compressed(f'{WORK}/card_{n}.npz', **out); print(n, {k: round(float(np.percentile(v[..., :3].mean(-1)[v[..., 3] > .5], 98)), 5) for k, v in out.items()}, flush=True)
