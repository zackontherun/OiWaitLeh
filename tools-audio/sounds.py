# Every sound in the lift. python3 sounds.py -> assets/audio/{one,loop,ir}.mp3 + map.json   (needs numpy, scipy, ffmpeg)
import json, os, sys
from kit import *
from pack import OUT, pack
one, loop, ir = {}, {}, {}

# ======================================================================================= the red wheel
def clack(force, heavy=0):
    """A hard replacement wheel with a flat spot. Tyre on tile, hollow hub, thin steel tube above it."""
    s = .34
    x = hit(s, r(1.0, 1.5), .15) * force
    hub = modes(x, [585, 905, 1430, 2210, 3050], [.045, .034, .026, .018, .014], [1.0, .85, .8, .45, .3])
    tube = modes(x, [1790, 2920, 4180, 5650], [.085, .07, .05, .03], [.16, .14, .09, .05])
    floor = modes(hit(s, 5, .05) * force, [128, 205, 318], [.05, .045, .04], [.22 + heavy * .4, .26 + heavy * .5, .3 + heavy * .3])
    tick = band(noise(s) * np.exp(-t(s) / .0025), 1500, 7000) * .05 * force
    return hub + tube + floor + tick
def knock(heavy=0):                              # it goes over the flat (hard), then the hub settles (soft): a small uneven tk-tok
    x = np.zeros(n(.42)); gap = r(.074, .084)
    put(x, clack(1.0, heavy), 0); put(x, clack(r(.42, .5), heavy), gap); put(x, clack(.09), gap + .06)
    return fade(x, .0004, .05)
for i in range(4): one[f'knock{i}'] = knock()
def rattle(sec, count, body):                    # frame and whatever is in the bag
    x = np.zeros(n(sec))
    for _ in range(count): put(x, body(), abs(rng.normal(0, sec * .22)), r(.2, 1))
    return x
def stairdrop():                                 # one tread: both wheels fall 17 cm, not quite together
    x = np.zeros(n(.5)); put(x, clack(1, .9), 0); put(x, clack(.8, .9), r(.012, .02)); put(x, clack(.3, .2), r(.10, .12))
    put(x, rattle(.3, 9, lambda: modes(hit(.1, .8), [1350, 2480, 3900], [.03, .03, .02], [.12, .1, .06])), .01); return fade(x, .0004, .06)
for i in range(3): one[f'drop{i}'] = stairdrop()
def dull():                                      # Uncle Sim's sound black wheel and a clay pot: his own, softer
    x = np.zeros(n(.4)); h = hit(.4, 3.2, .1)
    put(x, modes(h, [210, 340, 520, 880], [.09, .07, .05, .03], [1, .8, .5, .25]), 0); put(x, modes(hit(.4, 1.4, .2), [980, 1630, 2550], [.07, .05, .035], [.2, .16, .08]), .012)
    put(x, band(noise(.3) * env(.3, (0, 0), (.03, 1), (.3, 0)) ** 2 * (rng.random(n(.3)) > .985) * 4, 1800, 8000), .03, .05); return fade(x, .0005, .06)
for i in range(2): one[f'pot{i}'] = dull()

# ======================================================================================= feet
def scuff(sec, lo, hi, a, c, grit=.5):
    x = noise(sec); x = x * (1 - grit) + grit * x * (np.abs(band(noise(sec), None, 90)) * 14).clip(0, 2.4)
    return band(x, lo, hi) * env(sec, (0, 0), (sec * a, 1), (sec * c, .45), (sec, 0)) ** 1.4
def slipper():                                   # rubber slipper: sole on wet tile, then it slaps the heel
    x = np.zeros(n(.36)); put(x, modes(hit(.2, 6, .05), [96, 170, 290, 510], [.03, .028, .022, .014], [.5, .5, .5, .4]), 0, .8)
    put(x, band(noise(.05) * np.exp(-t(.05) / .007), 350, 2600), 0, .22); put(x, scuff(.13, 700, 4200, .3, .6), .012, .09)
    at = r(.15, .19); put(x, band(noise(.06) * np.exp(-t(.06) / .0055), 500, 3400), at, .34); put(x, modes(hit(.1, 2.5), [420, 760], [.02, .015], [.5, .3]), at, .5); return fade(x, .001, .05)
def workshoe():                                  # heel, then the ball of the foot. Thick sole.
    x = np.zeros(n(.36)); put(x, modes(hit(.2, 4.5, .1), [88, 152, 262, 470], [.045, .04, .03, .02], [.5, .6, .6, .5]), 0); put(x, modes(hit(.1, 1.2, .3), [610, 1120, 1840, 2700], [.012, .011, .009, .008], [.9, .8, .6, .4]), 0, 1.1)
    at = r(.085, .11); put(x, modes(hit(.15, 7, .1), [120, 235], [.04, .03], [.6, .4]), at, .7); put(x, scuff(.09, 500, 3600, .2, .5, .7), at, .13); return fade(x, .001, .05)
def sandal():                                    # short, dragged a little
    x = np.zeros(n(.42)); put(x, scuff(.2, 420, 3000, .5, .8, .6), 0, .17); put(x, modes(hit(.2, 7, .05), [105, 190, 330], [.045, .035, .025], [.8, .7, .3]), .13); put(x, band(noise(.05) * np.exp(-t(.05) / .008), 400, 2400), .13, .26); return fade(x, .004, .06)
def runner():                                    # quick, light, wet rubber
    x = np.zeros(n(.26)); put(x, modes(hit(.15, 5, .05), [118, 225, 390, 640], [.025, .022, .018, .012], [.5, .6, .6, .5]), 0); put(x, band(noise(.05) * np.exp(-t(.05) / .006), 600, 3800), 0, .3); put(x, scuff(.07, 1500, 6000, .2, .5, .3), .03, .10); return fade(x, .001, .04)
for name, f, k in (('slip', slipper, 5), ('shoe', workshoe, 5), ('sandal', sandal, 5), ('run', runner, 5)):
    for i in range(k): one[f'{name}{i}'] = f()
def squeal():                                    # wet sole turning on tile
    s = .12; f = env(s, (0, 1500), (.05, 2050), (s, 1820)); return fade(np.sin(2 * np.pi * np.cumsum(f) / SR + .8 * np.sin(2 * np.pi * np.cumsum(f * .5) / SR)) * env(s, (0, 0), (.02, 1), (.08, .5), (s, 0)) + band(noise(s), 1500, 5000) * .15, .004, .03)
one['squeal'] = squeal()
def boom():                                      # an old lift floor is a drum
    return fade(modes(hit(.5, 4.5, .05), [74, 117, 171, 262, 415], [.10, .09, .08, .06, .04], [.5, .7, .8, .7, .5]), .001, .1)
for i in range(3): one[f'floor{i}'] = boom()
def sill(g=1):                                   # aluminium sill, worn hollow, loose at one screw
    x = np.zeros(n(.4)); put(x, modes(hit(.4, 1.6, .2), [385, 640, 1075, 1690, 2560, 3720], [.09, .08, .07, .055, .04, .03], [1, .9, .8, .5, .35, .2]), 0); put(x, modes(hit(.3, .8, .2), [1075, 1690, 2560], [.05, .04, .03], [.35, .25, .2]), r(.028, .04)); put(x, boom()[:n(.3)], 0, .5); return fade(x, .0005, .06)
for i in range(3): one[f'sill{i}'] = sill()

# ======================================================================================= the machine
def contactor():                                 # relay in the controller, up the shaft
    x = np.zeros(n(.3)); put(x, modes(hit(.3, .9, .2), [820, 1390, 2260, 3480, 4900], [.03, .026, .02, .014, .01], [1, .8, .6, .35, .15]), 0); put(x, modes(hit(.2, .7, .2), [1040, 1810, 2900], [.02, .016, .012], [.6, .5, .3]), r(.016, .024)); put(x, modes(hit(.2, 5), [165, 260], [.05, .04], [.5, .4]), 0); return fade(x, .0004, .04)
for i in range(3): one[f'relay{i}'] = contactor()
def brake(on):                                   # the drum brake: a heavy lever, then the whole car shivers on its ropes
    s = 1.3 if on else .7; x = np.zeros(n(s)); put(x, modes(hit(s, 8, .1), [62, 98, 143, 214, 322, 507], [.32, .27, .2, .14, .09, .06], [1, 1, .8, .7, .5, .3]), 0); put(x, contactor(), .004, .55)
    if on:
        shiver = np.sin(2 * np.pi * 7.3 * t(s)) ** 2 * np.exp(-t(s) / .3); put(x, modes(noise(s) * .02 * shiver, plate(188, 9, .9), .12, 1 / np.arange(1, 10) ** .5), .03, .9)
        put(x, modes(hit(.5, 2), [410, 655, 1190], [.12, .1, .06], [.25, .2, .12]), .19)
    return fade(x, .0005, .15)
one['brake_on'] = brake(True); one['brake_off'] = brake(False)
def ticking():                                   # floor selector: a roller finds its notch
    x = np.zeros(n(.22)); put(x, modes(hit(.2, .8, .1), [1240, 1980, 3150], [.018, .015, .012], [1, .7, .4]), 0); put(x, modes(hit(.2, 5), [142, 236], [.05, .04], [.55, .45]), .002); put(x, modes(hit(.1, .7), [1520, 2400], [.012, .01], [.4, .3]), r(.03, .042)); return fade(x, .0004, .04)
for i in range(3): one[f'tick{i}'] = ticking()
def creak(sec, f0, f1, bright=2600):             # stick and slip: rope, hinge, trolley handle
    x = np.zeros(n(sec)); at = 0.0
    while at < sec - .02:
        u = at / sec; put(x, modes(hit(.05, .5, .3), [f0 * 7, f0 * 11.3, bright], [.012, .01, .006], [1, .7, .4]), at, np.sin(np.pi * u) * r(.4, 1)); at += 1 / ((f0 + (f1 - f0) * u) * r(.8, 1.25))
    return fade(x, .01, .05)
one['rope'] = creak(.55, 42, 30, 1500); one['grip'] = creak(.30, 95, 60, 2300) + .5 * pad(creak(.2, 130, 100, 3100), .30)
def panel(f0, sec, d): return lambda ms, g=1: modes(hit(sec, ms, .1), plate(f0, 14, .82, .1), d * np.linspace(1, .35, 14), g / np.arange(1, 15) ** .75)
def meet():                                      # two leaves, two rubber edges, then the lock
    x = np.zeros(n(.95)); put(x, modes(hit(.6, 13, .04), [71, 112, 158, 233], [.13, .11, .09, .07], [1, .9, .7, .5]), 0, 1.5); put(x, band(noise(.06) * np.exp(-t(.06) / .012), 180, 1100), 0, .5); put(x, panel(118, .8, .22)(9), .004, .55)
    for i, g in enumerate((.20, .13, .07)): put(x, panel(240, .4, .09)(2), .055 + i * .043 + r(0, .01), g)
    put(x, modes(hit(.3, 1.1, .2), [690, 1150, 1880, 2900], [.05, .04, .03, .02], [.8, .7, .4, .2]), .165, .6); return fade(x, .001, .15)
one['meet0'] = meet(); one['meet1'] = meet()
def unlatch():                                   # lock lifts, belt takes up, leaves jerk
    x = np.zeros(n(.5)); put(x, modes(hit(.3, 1.0, .2), [720, 1210, 2050, 3000], [.045, .035, .025, .018], [.9, .7, .5, .25]), 0, 2.2); put(x, modes(hit(.3, 6), [104, 187, 290], [.09, .07, .05], [.7, .6, .4]), .05); put(x, panel(150, .4, .12)(4), .055, .35); return fade(x, .0005, .1)
one['unlatch'] = unlatch()
def stopend():
    x = np.zeros(n(.6)); put(x, band(noise(.05) * np.exp(-t(.05) / .008), 260, 1500), 0, .45); put(x, modes(hit(.4, 5, .06), [88, 139, 205, 345], [.06, .055, .05, .035], [.6, .7, .7, .5]), 0); put(x, panel(165, .5, .14)(6), .002, .45); put(x, panel(310, .3, .06)(2), .06, .16); return fade(x, .001, .1)
one['stopend'] = stopend()
one['btn_down'] = fade(modes(hit(.16, .9, .1), [870, 1520, 2450, 3900], [.02, .016, .012, .008], [1, .7, .5, .2]) + modes(hit(.16, 4), [190, 310], [.03, .025], [.7, .5]) + pad(np.concatenate([np.zeros(n(.013)), modes(hit(.1, .6), [2100, 3300], [.01, .008], [.35, .2])]), .16), .0004, .03)
one['btn_up'] = fade(modes(hit(.16, .7, .1), [1150, 1960, 3100], [.018, .014, .01], [.8, .6, .3]) + pad(np.concatenate([np.zeros(n(.02)), modes(hit(.1, .5), [2600, 3900], [.012, .008], [.25, .15])]), .16), .0004, .03)
def buzzer():                                    # a mains coil slapping a tin plate a hundred times a second
    s = .95; x = np.zeros(n(s)); at = 0.0
    while at < s - .05: put(x, hit(.004, .55, .5), at + r(0, .0006), r(.7, 1)); at += .01
    y = modes(x, [318, 742, 1130, 1685, 2390, 3260, 4400], [.02, .016, .014, .012, .01, .008, .006], [.7, 1, .9, .9, .7, .5, .25]); y += .5 * band(np.tanh(6 * np.sin(2 * np.pi * 100 * t(s))), 250, 1600) * np.std(y)
    return fade(np.tanh(y / np.max(np.abs(y)) * 2.2) * env(s, (0, 0), (.025, .85), (.07, 1), (.78, .92), (.86, .25), (s, 0)), .002, .05)
one['buzzer'] = buzzer()
def tink():                                      # a tube trying to start, and failing
    x = np.zeros(n(.5)); put(x, modes(hit(.4, .4), [3350, 5120, 7300], [.09, .06, .04], [1, .5, .25]), 0, .5); b = .12; put(x, band(np.tanh(4 * np.sin(2 * np.pi * 100 * t(b))), 300, 5000) * env(b, (0, 0), (.01, 1), (.08, .7), (b, 0)), .01, .10); return fade(x, .0004, .08)
one['tink0'] = tink(); one['tink1'] = tink()

# ======================================================================================= what people carry
def scrape(sec):                                 # long carton along stainless steel
    c = np.abs(band(noise(sec), 6, 34)); c = (c / c.max()) ** 1.3; x = noise(sec) * c
    return fade((band(x, 650, 3600) * .8 + modes(x * .03, [182, 268, 395, 610], .05, [1, 1, .8, .5]) * .8) * env(sec, (0, 0), (.08, .8), (sec * .55, 1), (sec, 0)), .01, .1)
one['scrape'] = scrape(.95)
def carton():
    x = np.zeros(n(.5)); put(x, modes(hit(.4, 7, .15), [109, 176, 262, 388, 560], [.06, .055, .05, .035, .025], [1, 1, .8, .5, .3]), 0); put(x, band(noise(.08) * np.exp(-t(.08) / .014), 400, 2800), 0, .22); put(x, modes(hit(.2, 6), [130, 220], [.04, .03], [.4, .3]), .11); return fade(x, .001, .08)
for i in range(2): one[f'carton{i}'] = carton()
def rustle(sec, dens):                           # thin plastic: thousands of tiny buckles, a few big ones
    k = n(sec); x = np.zeros(k); e = env(sec, (0, 0), (sec * .25, 1), (sec * .6, .5), (sec, 0))
    for i in np.nonzero(rng.random(k) < dens / SR * e)[0]: j = min(k - i, 90); x[i:i + j] += min(rng.pareto(1.7), 14) * np.exp(-np.arange(j) / r(4, 22)) * rng.standard_normal(j)
    return fade(np.tanh(band(x, 1300, 9500) / (3 * np.std(x) + 1e-9)), .005, .05)
for i in range(4): one[f'bag{i}'] = rustle(r(.24, .42), 900)
def icy():                                       # ice in a drink packet
    x = np.zeros(n(.45)); at = 0
    for i in range(int(r(3, 5.9))): put(x, modes(hit(.2, .35, .1), [r(2500, 3100), r(3900, 4700), r(6100, 7000)], [.035, .024, .015], [1, .6, .3]), at, r(.3, 1)); at += r(.03, .10)
    put(x, band(noise(.3), 250, 900) * env(.3, (0, 0), (.1, 1), (.3, 0)), .02, .010); return fade(x, .0005, .08)
for i in range(3): one[f'ice{i}'] = icy()
def breath(k):                                   # stairs, sixty-something knees: in through the mouth, out longer
    x = np.zeros(n(2.6)); at = .02
    for c in range(2):
        for (sec, lo, hi, g, f) in ((.46 * r(.9, 1.1), 700, 5200, .5, (980, 1900, 3100)), (.68 * r(.9, 1.1), 320, 3400, .8, (620, 1420, 2500))):
            e = env(sec, (0, 0), (sec * .22, 1), (sec * .6, .6), (sec, 0)) ** 1.5; w = band(noise(sec), lo, hi); y = w * .35 + sum(band(w, q * k * .86, q * k * 1.16) for q in f); put(x, y * e, at, g * (1 - .2 * c)); at += sec + .05
    return fade(x, .01, .2)
one['breath0'] = breath(1.0); one['breath1'] = breath(.86)

# ======================================================================================= the rest of the block, out of sight
def gate():                                      # scissor gate, somebody else going to bed
    s = 2.5; x = np.zeros(n(s)); at, gap = .05, .085
    while at < 1.75: put(x, modes(hit(.25, .8, .2), [r(760, 840), r(1450, 1600), r(2250, 2500), r(3500, 3900)], [.05, .04, .03, .02], [1, .8, .5, .25]), at, r(.25, .7) * (1.0 if at < 1.2 else .8)); at += gap * r(.65, 1.35); gap *= .985
    put(x, pad(band(noise(1.8), 300, 2200) * env(1.8, (0, 0), (.2, .6), (1.4, 1), (1.8, 0)), 1.8), .02, .035); put(x, modes(hit(.6, 3, .2), [310, 540, 930, 1510, 2400], [.2, .17, .13, .08, .05], [1, 1, .8, .5, .3]), 1.83, 1.6); put(x, contactor(), 2.08, .5); return fade(x, .01, .2)
one['gate'] = gate()
def firedoor():                                  # stairwell door on a tired closer
    s = 2.3; x = np.zeros(n(s)); put(x, modes(hit(.3, 1.6, .2), [540, 890, 1480], [.06, .05, .03], [.8, .6, .3]), 0, .5); put(x, creak(.8, 24, 38, 900), .15, .22); put(x, modes(hit(1, 12, .08), [58, 91, 134, 197, 280, 420], [.3, .26, .2, .15, .1, .07], [1, 1, .9, .7, .5, .3]), 1.25, 1.5); put(x, modes(hit(.3, 1.4, .2), [620, 1010, 1720], [.06, .05, .03], [.8, .6, .3]), 1.33, .5); return fade(x, .001, .25)
one['firedoor'] = firedoor()
def shutter():                                   # kopitiam, last job of the night
    s = 3.2; x = np.zeros(n(s)); at, gap = .05, .075
    while at < 2.35: put(x, modes(hit(.3, 1.4, .3), plate(r(205, 225), 9, .88, .06), .07, 1 / np.arange(1, 10) ** .6), at, r(.35, .8)); gap = max(.034, gap * .975); at += gap * r(.85, 1.15)
    put(x, modes(hit(.9, 5, .2), plate(140, 12, .85), .3, 1 / np.arange(1, 13) ** .6), 2.4, 2.2); return band(fade(x, .02, .25), 120, 2600)
one['shutter'] = shutter()
def drip():                                      # the bubble under a drop is the note
    s = .28; f0 = r(720, 1900); f = f0 * (1 + r(.15, .5) * t(s) / .06); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t(s) / r(.012, .028)); y = np.zeros(n(s)); put(y, band(noise(.02) * np.exp(-t(.02) / .0015), 1800, 9000), 0, .35); put(y, x[:n(.2)], r(.004, .012)); return fade(y, .0003, .05)
for i in range(6): one[f'drip{i}'] = drip()

# ---- two quiet notes, used at most twice in a ride ---------------------------------------------------------------------
def warm():                                      # four neighbours, one chord. Reedy, far off, like a harmonica two blocks away
    s = 11.0; x = np.zeros(n(s))
    for i, (f, at) in enumerate(((146.83, 0), (220.0, .9), (293.66, 1.9), (369.99, 3.0))):
        d = s - at; e = env(d, (0, 0), (1.8, 1), (d - 3.6, .75), (d, 0)) ** 1.5; v = 1 + .0016 * np.sin(2 * np.pi * r(4.2, 5.1) * t(d)) * env(d, (0, 0), (2, 1), (d, 1)); p = 2 * np.pi * np.cumsum(f * v) / SR
        put(x, sum(np.sin(p * h + r(0, 6)) * a for h, a in ((1, 1), (2, .5), (3, .34), (4, .16), (5, .09), (6, .04))) * e, at, (1, .8, .7, .5)[i])
    return fade(band(x, 120, 2400) + band(noise(s), 500, 1800) * .012 * env(s, (0, 0), (3, 1), (s, 0)), .3, .8)
def shaft():                                     # air moving across the top of a tall empty shaft
    s = 7.5; x = noise(s); y = sum(band(band(x, f * .97, f * 1.03, 2), f * .97, f * 1.03, 2) * a for f, a in ((86, .8), (131, .9), (174, .8), (263, .8), (392, .5), (526, .25))); return fade(y * env(s, (0, 0), (2.6, 1), (4.4, .8), (s, 0)) ** 1.4 * (1 + .25 * np.sin(2 * np.pi * .4 * t(s))), .3, .8)
one['warm'] = warm(); one['shaft'] = shaft()

# ======================================================================================= loops
S = 4.0                                          # hoist motor: worm gear, guide shoes, the mains
wob = 1 + .10 * psine(S, 2.75) + .06 * psine(S, 5.5, 1)
gear = sum(psine(S, f + k * 2.75, r(0, 6)) * a * b for f, a in ((153, 1), (306, .8), (459, .42), (612, .5), (918, .24), (1224, .14)) for k, b in ((-1, .22), (0, 1), (1, .22)))
shoes = pband(pnoise(S, lambda f: bump(f, 520, .9)) * lfo(S, .35, 1, 2, 9), 200, 1900); low = pnoise(S, lambda f: bump(f, 95, .6))
loop['motor'] = gear * wob * .30 + shoes * .42 + low * .65 + sum(psine(S, f, r(0, 6)) * a for f, a in ((100, .4), (200, .16)))
fanm = 1 + .16 * psine(3.0, 6.33); loop['fan'] = pnoise(3.0, lambda f: (f / 260) ** .4 / (1 + (f / 620) ** 2.2)) * fanm * .6 + sum(psine(3.0, f, r(0, 6)) * a for f, a in ((100, .22), (133, .16), (266, .10), (400, .05)))
tube = np.zeros(n(2.0))
for h in range(1, 40): tube += psine(2.0, 100 * h, r(0, 6)) * (1 / h ** .85) * (1.0 if h % 2 else .55) * (1 + 1.2 * bump(100 * h, 2300, .5))
loop['hum'] = tube * (1 + .07 * psine(2.0, 1.5)) + pnoise(2.0, lambda f: bump(f, 4200, .5)) * .10
S = 2.4                                          # door leaves: nylon rollers on a gritty track, gib in the sill groove, belt motor
rum = pband(pnoise(S, lambda f: bump(f, 210, .9)) * lfo(S, .5, 1, 4, 16), 90, 900); hiss = pnoise(S, lambda f: bump(f, 2300, .6)) * lfo(S, .15, 1, 3, 14); b = np.zeros(n(S) + n(.3))
for i in range(12): put(b, modes(hit(.28, 3), [172, 265, 418, 733], [.05, .04, .03, .02], [1, .8, .6, .3]), i * S / 12 + r(0, .012), r(.4, 1))
b[:n(.3)] += b[n(S):]; loop['door'] = rum * .9 + hiss * .17 + b[:n(S)] * 1.5 + sum(psine(S, f, r(0, 6)) * a for f, a in ((187, .3), (374, .22), (561, .1)))
S = 2.5; loop['roll'] = pband(pnoise(S, lambda f: bump(f, 640, 1.1)) * (lfo(S, .3, 1, 5, 28)), 150, 3600) + .3 * pnoise(S, lambda f: bump(f, 170, .5)) + .16 * pnoise(S, lambda f: bump(f, 2700, .5)) * lfo(S, 0, 1, 8, 40)
S = 1.8                                          # Uncle Sim: three wheel turns of an unhurried squeak. Smooth, almost cheerful
u = (t(S) * 3 / S) % 1; f = 1480 * (1 + .11 * np.sin(2 * np.pi * u)) ; f *= round(np.sum(f) / SR) / (np.sum(f) / SR); p = 2 * np.pi * np.cumsum(f) / SR
g = np.exp(-((u - .32) / .13) ** 2) + .55 * np.exp(-((u - .74) / .10) ** 2); loop['squeak'] = (np.sin(p) + .42 * np.sin(2 * p + .6) + .16 * np.sin(3 * p)) * g * (1 + .25 * pnoise(S, lambda f: bump(f, 90, .5))) + pnoise(S, lambda f: bump(f, 2900, .4)) * g * .06
S = 10.0                                         # a wet road a few hundred metres off, one taxi
swell = np.exp(-(((t(S) - 5.2) / 1.25) ** 2)); loop['road'] = pnoise(S, lambda f: 1 / (1 + (f / 420) ** 1.5) * (f > 60)) * lfo(S, .55, .9, .1, .5) + pnoise(S, lambda f: bump(f, 1100, .7)) * swell * .85
S = 7.0; drain = np.zeros(n(S) + n(.4))          # water still finding its way down a pipe
for _ in range(120):
    f0, d = r(480, 1500), r(.012, .05); e = np.exp(-t(.2) / d) * (1 - np.exp(-t(.2) / .003)); put(drain, np.sin(2 * np.pi * f0 * (t(.2) + r(1, 4) * t(.2) ** 2)) * e, r(0, S), r(.1, 1) ** 2)
drain[:n(.4)] += drain[n(S):]; loop['drain'] = pband(drain[:n(S)], 300, 2600) + pnoise(S, lambda f: bump(f, 900, .8)) * .035
def telly(S):                                    # a late drama through one wall: two voices and nothing you can make out
    x = np.zeros(n(S) + n(1)); at = .2; who = 0
    while at < S - 1.1:
        f0 = (118, 205)[who]; k = int(r(4, 10)); drop = r(.82, .95)
        for i in range(k):
            d = r(.10, .21); F1, F2 = r(330, 760), r(950, 2000); p0 = f0 * (1.12 - (1 - drop) * i / k) * r(.94, 1.08); ph = np.cumsum(p0 * (1 + .04 * np.sin(np.pi * t(d) / d))) / SR; src = 2 * (ph % 1) - 1
            y = band(src, F1 * .8, F1 * 1.25, 1) + .5 * band(src, F2 * .85, F2 * 1.15, 1); put(x, y * env(d, (0, 0), (d * .25, 1), (d * .7, .8), (d, 0)), at); at += d * r(.85, 1.15)
        at += r(.18, .75); who = 1 - who if r(0, 1) < .7 else who
    x[:n(1)] += x[n(S):]; x = pband(x[:n(S)], 110, 560); return x / np.std(x) + .16 * sum(psine(S, f, r(0, 6)) * lfo(S, 0, 1, .15, .6) for f in (174.6, 220, 261.6, 329.6))
loop['tv'] = telly(9.0)
S = 11.0; cr = np.zeros(n(S) + n(3))             # night insects at the edge of the car park: each keeps its own bad time, none of them close
for f0, on, off, rate, g in ((4650, .34, .5, 33, .8), (4480, .3, .85, 30, .45), (5350, .12, .34, 47, .3), (3700, .9, 2.6, 24, .22), (6200, 1.6, 3.1, 61, .12)):
    at = r(0, 1)
    while at < S:
        d = on * r(.6, 1.5); e = np.sin(np.pi * np.linspace(0, 1, n(d))) ** .6; w = np.clip(np.sin(2 * np.pi * rate * r(.96, 1.04) * t(d) + r(0, 6)), 0, 1) ** 1.6; f = f0 * r(.985, 1.015) * (1 + .006 * np.linspace(0, 1, n(d)))
        put(cr, np.sin(2 * np.pi * np.cumsum(f * np.ones(n(d))) / SR) * e * w, at, g * r(.25, 1)); at += d + off * r(.35, 2.2)
cr[:n(3)] += cr[n(S):]; cr = cr[:n(S)]
loop['night'] = cr * .8 + pnoise(S, lambda f: bump(f, 4900, .45)) * lfo(S, .5, 1, .1, .6) * .07 + pnoise(S, lambda f: bump(f, 330, 1.3)) * lfo(S, .6, 1, .1, .5) * .22

# ======================================================================================= rooms (stereo)
ir['car'] = room(.42, [(1.2, .7), (2.1, .6), (2.6, .5), (3.4, .4), (4.7, .3), (5.6, .22)], .34, .2, 0, ([82, 109, 163, 219, 341, 566], .16, .05), .05)
ir['landing'] = room(1.25, [(2.4, .5), (3.2, .45), (5.2, .4), (7.7, .3), (11, .25), (17, .18)], 1.15, .62, 0, None, .035)
ir['stair'] = room(2.7, [(4.5, .4), (6.4, .35), (9, .32), (13.5, .3), (18, .26), (26, .2)], 2.7, 1.1, 0, ([97, 146, 193, 288], .5, .03), .03, .02)
ir['deck'] = room(1.0, [(5.2, .5), (9, .35), (14, .25), (38, .16), (55, .1)], .8, .42, 0, None, .018)

# ======================================================================================= write
if __name__ == '__main__':
    table = {'one': pack('one', {k: norm(v, -4) for k, v in one.items()}, '96k'), 'loop': pack('loop', {k: v / np.sqrt(np.mean(v ** 2)) * min(db(-20), db(-1.5) / np.max(np.abs(v)) * np.sqrt(np.mean(v ** 2))) for k, v in loop.items()}, '80k', tail=.12), 'ir': pack('ir', {k: v / np.max(np.abs(v)) * .8 for k, v in ir.items()}, '112k', 2)}
    json.dump(table, open(os.path.join(OUT, 'map.json'), 'w'), separators=(',', ':'))
    for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(os.path.join(OUT, f)) // 1024, 'K')
    print({k: round(sum(v[1] for v in x.values()), 1) for k, x in table.items()}); np.savez('/tmp/htl_raw.npz', **{'one_' + k: v for k, v in one.items()}, **{'loop_' + k: v for k, v in loop.items()})
