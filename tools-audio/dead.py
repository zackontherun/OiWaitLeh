# What is not a neighbour. python3 dead.py -> assets/audio/{dead,face}.mp3 + dead.json, and leaves every other sound as it was.
# dead: mono, small, near or far. face: stereo, wet, the few loud ones, each cut to the picture in src/ghosts/close.js and the seconds in TUNING.loss / TUNING.scare.
import json, os, sys, numpy as np
import kit; kit.rng = np.random.default_rng(31)
from kit import *
import pack as P
dead, face = {}, {}
CAR = room(.42, [(1.2, .7), (2.1, .6), (2.6, .5), (3.4, .4), (4.7, .3), (5.6, .22)], .34, .2, 0, ([82, 109, 163, 219, 341, 566], .16, .05), .05)
HALL = room(1.9, [(3.2, .4), (5.2, .4), (9, .3), (17, .22)], 1.7, .7, 0, None, .03, .02)


def both(x, wet=.35, hall=0.0, width=0.0):        # mono or stereo in, a room round it
    x = np.atleast_2d(x); x = np.repeat(x, 2, 0) if len(x) == 1 else x; out = x.copy()
    for c in range(2): out[c] += wet * fftconvolve(x[c], CAR[c])[:x.shape[1]] + (hall * fftconvolve(x[c], HALL[c])[:x.shape[1]] if hall else 0)
    return out
def loud(x, drive=1.6, top=5600, peak=-1.6):      # dense, not sharp: squash, take the needles off above 6 kHz, then a true ceiling
    x = np.stack([band(c, 45, top, 4) for c in np.atleast_2d(x)]); x = np.tanh(x / np.max(np.abs(x)) * drive); x = np.stack([band(c, None, top * 1.15, 4) for c in x]); return x * db(peak) / np.max(np.abs(x))
def cut(x, at, ms=14): x = x.copy(); i, j = n(at), n(ms / 1000); x[..., i:i + j] *= np.linspace(1, 0, j) ** 2; x[..., i + j:] = 0; return x
def pan2(x, p): a = (p + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)]) * 1.41


# ======================================================================================= her, crying. Loud when she is far
def weep_wail(sec, top, end, sobs):               # a long "uu", shaken by the chest, that runs out of air and is caught again
    k = n(sec); u = np.linspace(0, 1, k); f = top * (end / top) ** (u ** .8) * (1 + .035 * np.sin(np.pi * np.minimum(u * 5, 1)))
    beat = np.sin(2 * np.pi * np.cumsum(sobs * (1 + .22 * wander(k, 2))) / SR); shake = np.clip(.5 + .5 * beat, 0, 1) ** .7; deep = np.interp(u, (0, .2, .6, 1), (.1, .35, .8, .95)); f = f * (1 + .05 * deep * (shake - .5))
    a = np.interp(u, (0, .05, .3, .75, 1), (0, .75, 1, .55, 0)) * (1 - deep * (1 - shake)); x = folds(f, .66, 1.0, .10, .010, amp=a)
    return fade(mouth(x, [(0, 'uh'), (sec * .12, 'u'), (sec * .5, 'o'), (sec, 'uh')], .98), .02, .08)
def snatch(sec=.26, f=430):                       # breath caught going in
    k = n(sec); u = np.linspace(0, 1, k); return fade(mouth(folds(f * (1 + .55 * u), .7, .8, .55, .03, amp=np.sin(np.pi * u) ** 1.3), [(0, 'uh'), (sec, 'e')], .98), .01, .03)
def weep():
    x = np.zeros(n(12.0)); at = .15
    for sec, top, end, s in ((2.7, 545, 372, 4.6), (2.1, 500, 330, 5.0), (3.0, 590, 350, 4.3)):
        for i in range(2): put(x, snatch(.24, 420 + 40 * i), at, .32); at += .30
        put(x, weep_wail(sec, top, end, s), at, 1.0); at += sec + .28
    return band(x, 180, 5200)
dead['weep'] = weep()
def whimper():                                    # the same woman, arm's length away, trying not to be heard
    x = np.zeros(n(9.0)); at = .2
    for sec, f0, f1 in ((1.3, 335, 292), (.9, 352, 310), (1.6, 340, 262)):
        put(x, band(noise(.34), 900, 5200) * env(.34, (0, 0), (.22, 1), (.34, 0)) ** 1.6, at, .035); at += .42; k = n(sec); u = np.linspace(0, 1, k)
        a = np.interp(u, (0, .12, .5, 1), (0, 1, .6, 0)) * (.7 + .3 * np.sin(2 * np.pi * 5.2 * t(sec))); put(x, mouth(folds(f0 * (f1 / f0) ** u, .72, .8, .16, .012, amp=a), [(0, 'm'), (sec * .8, 'm'), (sec, 'uh')], .98), at, 1.0); at += sec + .15
        put(x, band(noise(.7), 500, 3600) * env(.7, (0, 0), (.1, 1), (.7, 0)) ** 1.7, at, .030); at += .95
    return band(x, 120, 5200)
dead['near'] = whimper()
def laugh():                                      # small. Mouth closed. Pleased.
    x = np.zeros(n(1.35)); at = .02
    for i, (f, s) in enumerate(((452, .13), (468, .12), (420, .12), (384, .13), (352, .24))):
        k = n(s); u = np.linspace(0, 1, k); put(x, mouth(folds(f * (1.05 - .14 * u), .74, .7, .34, .014, amp=np.sin(np.pi * u ** .7) ** 1.4), [(0, 'm'), (s, 'uh' if i < 4 else 'm')], .97), at, (.8, 1, .85, .7, .75)[i]); at += s + r(.055, .075)
    return band(x, 170, 5200)
dead['laugh'] = laugh()
dead['gasp'] = band(noise(.42) * env(.42, (0, 0), (.26, 1), (.33, .25), (.42, 0)) ** 1.6, 600, 4600) + .7 * pad(snatch(.3, 300), .42)

# ======================================================================================= the tall one: wood that is not wood
def joint(size=1.0):                              # one dry knuckle, big as a door frame: a snap, then the tube it is made of
    s = .42; x = np.zeros(n(s)); h = hit(s, r(.7, 1.2), .35); put(x, modes(h, np.array([310, 545, 870, 1390, 2240, 3300]) / size, [.030, .026, .020, .014, .010, .007], [1, 1, .9, .7, .4, .2]), 0); put(x, modes(hit(s, 5, .1), np.array([92, 151, 238]) / size, [.07, .055, .04], [.6, .7, .6]), .001)
    put(x, band(noise(.05) * np.exp(-t(.05) / .0022), 700, 5200), 0, .30); put(x, modes(hit(.1, .5, .4), np.array([700, 1230, 2010]) / size, [.012, .010, .008], [.6, .5, .3]), r(.010, .022)); return fade(x, .0004, .08)
for i in range(5): dead[f'joint{i}'] = joint()
def strain():                                     # weight going on to something dry, slowly. A loop: stick, slip, stick
    S = 3.0; x = np.zeros(n(S) + n(.3)); at = 0.0; m = 0
    while at < S - .012: g = .35 + .65 * abs(np.sin(np.pi * 2 * at / S)) ** 2; put(x, modes(hit(.12, .8, .3), [212, 365, 590, 980, 1540], [.05, .04, .03, .018, .010], [1, .9, .8, .5, .25]), at, g * r(.4, 1)); at += r(.6, 1.4) / (16 + 26 * g)
    x[:n(.3)] += x[n(S):]; return x[:n(S)]
LOOP = {'strain': strain()}
S = 8.0; LOOP['low'] = sum(psine(S, f, r(0, 6)) * a for f, a in ((55, .7), (58.3, .55), (110, .5), (116.4, .42), (164.6, .22), (174.4, .20), (233, .10))) * (1 + .25 * psine(S, .25)) + pnoise(S, lambda f: bump(f, 150, .8)) * .28 + pband(pnoise(S, lambda f: bump(f, 540, .25)) * lfo(S, 0, 1, .15, .6), 300, 900) * .22      # later nights: a note and its neighbour that do not agree

# ======================================================================================= small things
def nail(s=.14): x = np.zeros(n(s)); put(x, modes(hit(s, .35, .2), [r(1650, 1850), r(2600, 2900), r(3800, 4200)], [.016, .012, .008], [1, .7, .3]), 0); put(x, modes(hit(s, 1.6, .1), [430, 780], [.03, .02], [.7, .6]), 0); return fade(x, .0003, .03)
for i in range(5): dead[f'nail{i}'] = nail()
def screech(sec, f0, f1, seed):                   # a nail drawn down something hard: it sticks and lets go hundreds of times a second
    k = n(sec); u = np.linspace(0, 1, k); f = f0 * (f1 / f0) ** u * (1 + .07 * wander(k, 9) + .03 * wander(k, 40)); saw = 2 * (np.cumsum(f) / SR % 1) - 1; g = np.clip(.55 + .6 * wander(k, 14), 0, 1.2)
    return modes(saw * g * .2 + noise(sec) * g * .05, [1180 * seed, 1730 * seed, 2480 * seed, 3350 * seed], [.03, .025, .018, .012], [1, .9, .5, .22])
def scratch():                                    # five lines (0.065 s apart, all slowing); one after another each of them is the one you hear
    S = 2.3; x = np.zeros(n(S)); v = 1.5 * (1 - np.clip(t(S) * 1.18 / 2.2, 0, 1)) ** .5
    for i in range(5): y = np.zeros(n(S)); put(y, screech(1.95, r(300, 360), r(190, 230), 1 + (i - 2) * .06), i * .065); own = np.exp(-((t(S) - .20 - .39 * i) / .21) ** 2); x += y * v[:n(S)] * (.10 + own); put(x, nail(), i * .065, .5 * np.max(np.abs(y)))
    return fade(band(x, 260, 4800), .002, .1)
dead['scratch'] = scratch()
dead['drag'] = fade(band(screech(.3, 240, 150, .92), 250, 4500) * env(.3, (0, 0), (.04, 1), (.2, .8), (.3, 0)), .002, .05)      # nails leaving steel
def brush(sec):                                   # hair over the plastic cover of the light
    x = np.zeros(n(sec)); e = np.sin(np.pi * np.linspace(0, 1, n(sec))) ** 1.4
    for i in np.nonzero(rng.random(n(sec)) < 900 / SR * e)[0]: j = min(len(x) - i, 60); x[i:i + j] += np.exp(-np.arange(j) / r(4, 14)) * rng.standard_normal(j) * r(.2, 1)
    return fade(modes(x * .1, [620, 1010, 1660], [.02, .015, .01], [1, .8, .4]) + band(x, 1200, 4800) * .35 + band(noise(sec), 700, 3200) * e * .10, .02, .2)
dead['brush0'] = brush(1.5); dead['brush1'] = brush(1.1)
dead['petal'] = fade(band(noise(.3) * np.exp(-t(.3) / .010), 250, 1900) * .5 + modes(hit(.3, 9, .05), [140, 230, 390], [.03, .025, .015], [.8, .7, .4]), .002, .08)      # something soft and wet lands on terrazzo
def sag():                                        # the ballast of an old tube when the light goes: the hum leans over, stops, and has to start again
    s = 1.05; k = n(s); f = np.interp(t(s), (0, .22, .70, .80, .95, s), (100, 58, 58, 92, 100, 100)); a = np.interp(t(s), (0, .02, .20, .26, .68, .72, .86, s), (0, .9, .5, .02, .0, .9, .35, 0)); p = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(h * p + h) * (1 / h ** .8) for h in range(2, 22)) * a * .10; put(x, modes(hit(.3, .5), [2650, 4100], [.05, .03], [.6, .3]), 0, .5); put(x, modes(hit(.3, 3), [240, 390, 610], [.05, .04, .03], [.8, .6, .4]), .004, .5); put(x, modes(hit(.3, .4), [2900, 4400], [.06, .04], [.5, .25]), .70, .45); return fade(band(x, 120, 5200), .0005, .06)
dead['sag'] = sag()

# ======================================================================================= the loud ones. Second 0 is written beside each
def rattle(sec, count, die):                      # two leaves loose in their groove
    x = np.zeros(n(sec)); at = 0.0
    for i in range(count): put(x, modes(hit(.3, r(1.2, 2.6), .2), [r(150, 175), r(255, 300), r(420, 480), r(690, 760), r(1130, 1250), r(1900, 2100)], [.07, .06, .05, .035, .025, .015], [1, 1, .9, .7, .5, .25]), at, np.exp(-at / die) * r(.6, 1)); at += r(.030, .052)
    return x
def glass(ms, body, bright):                      # flesh on laminated glass: no ring, a dead panel and the door behind it
    x = np.zeros(n(.7)); put(x, modes(hit(.6, ms, .06), [58, 87, 134, 205, 318, 470], [.16, .15, .12, .09, .06, .04], np.array([1, 1.2, 1.2, 1, .8, .5]) * body), 0); put(x, modes(hit(.4, 1.6, .15), [410, 660, 1040, 1610, 2300], [.035, .03, .022, .015, .01], np.array([1, 1, .8, .5, .25]) * bright), 0); put(x, band(noise(.06) * np.exp(-t(.06) / .006), 450, 3400), 0, bright * .55); return x
def slam():                                       # 0 = the scare begins. The palm is there at .055, the forehead behind it at .09; at .50 the wet skin slides
    s = 1.55; L, R, M = np.zeros(n(s)), np.zeros(n(s)), np.zeros(n(s)); put(R, glass(5, .8, 2.3), .055, 1.1); put(L, glass(5, .8, 1.5), .055, .45); put(M, glass(11, 1.6, 1.0), .090, 1.3); put(M, rattle(.9, 16, .26), .075, .95); put(L, rattle(.7, 9, .2), .09, .5); put(R, rattle(.7, 9, .2), .10, .5)
    k = n(.42); u = np.linspace(0, 1, k); f = 330 * (150 / 330) ** u * (1 + .10 * wander(k, 12)); sq = modes((2 * (np.cumsum(f) / SR % 1) - 1) * np.clip(.4 + .8 * wander(k, 9), 0, 1) * .2, [640, 1080, 1720], [.02, .016, .01], [1, .8, .35]); put(M, fade(sq, .02, .12), .50, .13 * np.max(np.abs(M)) / np.max(np.abs(sq)))
    out = mouth(folds(np.linspace(150, 96, n(.5)), .7, .6, 1.4, .05, .5, amp=env(.5, (0, 0), (.06, 1), (.5, 0)) ** 1.3), [(0, 'uh'), (.5, 'uh')], .9); put(M, out, .12, .26 * np.max(np.abs(M)) / np.max(np.abs(out)))       # the breath knocked out of it
    return loud(both(np.stack([L + M, R + M]), .34), 4.0)
face['slam'] = slam()
def shriek(sec, pts, sub, rough, hz, size, seed_shape):
    k = n(sec); return mouth(folds(curve(k, pts), .5, 1.6, .16, .022, sub, rough, hz, amp=env(sec, (0, 0), (.018, 1), (sec * .8, .9), (sec, .7))), seed_shape, size, 1.25)
def pont():                                       # 0 = the loss. Breath and hair to .48, then her mouth (frame 5 at .50) until the picture changes at 1.27; cut at 1.44
    s = 1.95; k = n(s); inn = .47; m = n(inn); e = np.linspace(0, 1, m) ** 1.7; w = noise(inn); air = mouth(folds(np.linspace(190, 420, m), .7, .7, 1.8, .05, .3, amp=e), [(0, 'u'), (inn * .6, 'uh'), (inn, 'a')], .96)
    hair = brush(inn + .1)[:m] * np.linspace(.4, 1, m); metal = modes(w * e * .02, [330, 540, 905, 1480, 2350], [.12, .1, .08, .05, .03], [1, .9, .8, .5, .25]); X = np.zeros((2, k))
    un = lambda x: x / np.max(np.abs(x)); put(X[0], un(air), .0, .42); put(X[1], np.roll(un(air), n(.007)), .0, .42); put(X[1], un(hair), 0, .20); put(X[0], un(metal), 0, .22)
    sh = [(0, 'uh'), (.05, 'a'), (.5, 'a'), (.95, 'e')]; a = shriek(.97, ((0, 640), (.06, 1080), (.35, 1190), (.60, 930), (.72, 1010), (.97, 700)), .55, .55, 74, .90, sh); b = shriek(.97, ((0, 560), (.09, 985), (.35, 1105), (.58, 880), (.75, 905), (.97, 520)), .35, .7, 58, 1.02, sh); a, b = un(a), un(b)
    low = un(mouth(folds(np.linspace(205, 128, n(.97)), .55, 1.2, .4, .04, .6, .4, 44), [(0, 'a'), (.97, 'o')], 1.15))      # and under both, one that is not a woman's
    for c, (g1, g2) in enumerate(((1, .55), (.55, 1))): put(X[c], a, .475, g1); put(X[c], b, .497, g2); put(X[c], low, .485, .42)
    X[:, :n(1.44)] = cut(X, 1.43)[:, :n(1.44)]; X[:, n(1.45):] = 0; return loud(both(X, .28, .22), 2.0)
face['pont'] = pont()
def tallrun():                                    # 0 = the loss. The spine lets go from the top, .02 to .34, the face is there at .42; then all of it settles on the roof of the lift
    s = 2.0; X = np.zeros((2, n(s))); at = .02; gap = .058
    for i in range(11): x = joint(1.0 + .07 * i); q = pan2(x, r(-.6, .6)); [put(X[c], q[c], at, .55 + .06 * i) for c in (0, 1)]; at += gap * r(.75, 1.2); gap *= .90
    heavy = modes(hit(1.2, 16, .08), [44, 63, 91, 127, 182, 266, 395, 560], [.30, .28, .24, .2, .16, .12, .08, .05], [1, 1.1, 1.2, 1.1, 1, .8, .6, .35]); heavy /= np.max(np.abs(heavy)); M = np.zeros(n(s)); put(M, heavy, .42, 1.9); put(M, joint(1.9), .42, 1.6); put(M, joint(2.2), .455, 1.2); put(M, rattle(.5, 7, .16), .44, .35)
    k = n(.85); groan = mouth(folds(np.interp(np.linspace(0, 1, k), (0, .25, 1), (92, 74, 51)), .6, 1.1, .5, .05, .65, .5, 23, amp=env(.85, (0, 0), (.09, 1), (.6, .7), (.85, 0))), [(0, 'o'), (.4, 'a'), (.85, 'u')], 1.55); put(M, groan / np.max(np.abs(groan)), .50, .95)
    for a, z in ((.871, 1.5), (1.101, 1.7), (1.351, 2.0)): put(M, joint(z), a, .9)                      # the picture cuts here too
    return loud(both(X * .8 + M, .32, .12), 2.4)
face['tallrun'] = tallrun()
def above():                                      # 0 = the loss. Something soft comes down behind you; hair; at .75 she breathes in, in both your ears
    s = 1.95; X = np.zeros((2, n(s))); soft_ = modes(hit(.7, 22, .05), [52, 76, 118, 171, 262, 415], [.14, .13, .11, .09, .06, .04], [1, 1.1, 1, .9, .6, .3]); soft_ /= np.max(np.abs(soft_)); puff = band(noise(.25) * env(.25, (0, 0), (.02, 1), (.25, 0)) ** 2, 160, 1500); puff /= np.max(np.abs(puff)); foot = modes(hit(.3, 7, .05), [96, 170, 290, 510], [.03, .028, .022, .014], [.5, .5, .5, .4]); foot /= np.max(np.abs(foot))
    for c in (0, 1): put(X[c], soft_, .01, .42); put(X[c], puff, .015, .18); put(X[c], foot, .16, .18)
    h = brush(.55); h /= np.max(np.abs(h)); put(X[0], h, .15, .16); put(X[1], h[::-1], .24, .20)
    for c in (0, 1):
        sec = .60; k = n(sec); u = np.linspace(0, 1, k); y = mouth(folds((255 + 9 * c) * (1 + 1.15 * u ** 1.6), .62, 1.2, 1.15, .04, .45, .55, 62, amp=env(sec, (0, 0), (.025, .9), (.42, 1), (.57, .8), (sec, 0))), [(0, 'o'), (.12, 'uh'), (sec, 'e')], .92 + .05 * c, 1.1); y /= np.max(np.abs(y)); lowbody = band(noise(sec), 110, 420) * env(sec, (0, 0), (.03, 1), (sec, 0)); lowbody /= np.max(np.abs(lowbody))
        put(X[c], y, .745 + .006 * c, 1.0); put(X[c], lowbody, .745, .30); w = 'uh'; ex = mouth(folds(np.linspace(168, 120, n(.42)), .75, .6, 1.9, .05, .4, amp=env(.42, (0, 0), (.07, 1), (.42, 0)) ** 1.4), [(0, 'a'), (.42, w)], .95); put(X[c], ex / np.max(np.abs(ex)), 1.385 + .009 * c, .36)
    return loud(both(X, .16), 2.0)
face['above'] = above()
def two(f0, size, seed):                          # 0 = the second knock is over (.14 in the picture). One word begun by two throats, and neither of them shuts
    s = 1.35; X = np.zeros((2, n(s))); d = 1.0; k = n(d)
    for c, (bend, sz) in enumerate(((((0, 1.0), (.12, 1.18), (.5, 1.12), (d, .62)), size), (((0, 1.0), (.12, 1.18), (.5, 1.27), (d, 1.72)), size * .94))):      # they begin as one and go apart
        x = mouth(folds(f0 * curve(k, bend), .56, 1.5, .22, .02, .5, .5, 47 + 11 * c, amp=env(d, (0, 0), (.022, 1), (.8, .95), (d, .8))), [(0, 'uh'), (.10, 'a'), (.45, 'a'), (d, 'i' if c else 'o')], sz, 1.15); x /= np.max(np.abs(x)); x = cut(x, .955); put(X[c], x, 0, 1.0); put(X[1 - c], x, .0006, .26)
    return loud(both(X, .30, .10), 2.0)
face['two_f'] = two(300, .98, 1); face['two_m'] = two(172, 1.10, 2)
def swell():                                      # softer scares: nothing lands. It comes up like water and goes down again
    s = 3.0; X = np.zeros((2, n(s)))
    for c in (0, 1): e = env(s, (0, 0), (1.15, 1), (1.5, .95), (s, 0)) ** 1.8; X[c] = (sum(np.sin(2 * np.pi * f * (1 + .001 * c) * t(s) + r(0, 6)) * a for f, a in ((73.4, .8), (110, .7), (116.5, .6), (164.8, .4), (220, .5), (233, .45), (330, .34), (349, .30), (466, .26), (494, .22), (622, .14))) + band(noise(s), 180, 900) * .9) * e
    return np.stack([fade(band(x, 50, 2400), .05, .5) for x in both(X, .2, .3)]) * db(-3) / np.max(np.abs(X))
x = swell(); face['swell'] = x * db(-3) / np.max(np.abs(x))

if __name__ == '__main__':
    even = lambda x, p=-4: x * db(p) / np.max(np.abs(x)); OUT = P.OUT
    table = {'dead': P.pack('dead', {k: even(np.nan_to_num(v)) for k, v in dead.items()}, '88k'), 'face': P.pack('face', face, '144k', 2), 'low': P.pack('low', {k: v / np.sqrt(np.mean(v ** 2)) * min(db(-20), db(-1.5) / np.max(np.abs(v)) * np.sqrt(np.mean(v ** 2))) for k, v in LOOP.items()}, '64k', tail=.12)}
    json.dump(table, open(os.path.join(OUT, 'dead.json'), 'w'), separators=(',', ':')); tot = 0
    for f in sorted(os.listdir(OUT)): b = os.path.getsize(os.path.join(OUT, f)); tot += b; print(f, b // 1024, 'K')
    print('total', tot // 1024, 'K', {k: round(sum(v[1] for v in x.values()), 1) for k, x in table.items()}); np.savez('/tmp/htl_dead.npz', **dead, **{k: v.mean(0) for k, v in face.items()}, **LOOP); np.savez('/tmp/htl_face.npz', **face)
