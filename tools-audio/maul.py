# The run. python3 maul.py -> assets/audio/maul.mp3 + maul.json. Second 0 is when it starts to come (src/ghosts/attack.js, run): it stops in front of you at .13, comes the rest of the way at .56, and everything is cut at .95.
import os, json, subprocess; import numpy as np
from kit import *; import pack as P; import dead as D
un = lambda x: x / np.max(np.abs(x))
def real(name, rate, d):                          # a person at a microphone (see CREDITS.md), faster or slower than they did
    here = os.path.dirname(os.path.abspath(__file__)); raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{here}/recorded/{name}.ogg', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float); on = np.argmax(np.abs(x) > .12 * np.abs(x).max()); x = x[on:]; m = n(d); at = np.arange(m) * rate
    if at[-1] > len(x) * .8: at = np.minimum(at, 2 * len(x) * .8 - at)                             # too short: it turns round and goes back up, without taking a breath
    y = np.interp(at, np.arange(len(x)), x); return un(y) * np.minimum(1, np.arange(m) / n(.004))
def scream(f0, size, seed, take, rates):
    s = 1.0; k = n(s); X = np.zeros((2, k)); at = .06; d = .90; m = n(d)
    for c, (off, sz) in enumerate(((1.0, size), (1.06, size * .95))):                                             # the same throat twice, not in tune with itself
        f = f0 * off * curve(m, ((0, .8), (.07, 1.75), (.44, 1.60), (.50, 2.3), (.62, 2.75), (d, 2.2)))
        v = mouth(folds(f, .48, 1.7, .30, .03, .55, .75, 63 + 9 * c, amp=env(d, (0, 0), (.012, 1), (.46, .80), (.50, 1), (d, 1))), [(0, 'a'), (.45, 'a'), (.55, 'e'), (d, 'a')], sz, 1.2); put(X[c], un(v), at, .22); put(X[1 - c], un(v), at + .0007, .1)
    for (rate, g), wait in zip(rates, (0, .011, .023)):
        a = real(take, rate, d); put(X[0], a, at + wait, g); put(X[1], a, at + wait * 1.4 + .0006, g * .9)      # the same person two or three times, one of them far too deep
    low = un(mouth(folds(np.linspace(118, 62, m), .55, 1.3, .5, .05, .7, .7, 31, amp=env(d, (0, 0), (.02, 1), (d, .9))), [(0, 'o'), (.5, 'a'), (d, 'o')], 1.5)); breath = band(noise(d), 1800, 7000) * env(d, (0, 0), (.02, 1), (.3, .35), (.5, .9), (d, .6)); breath = un(breath)
    steel = un(modes(hit(.9, 5, .3), [71, 113, 168, 247, 391, 640, 1130, 1870, 2900], [.30, .27, .22, .18, .14, .1, .07, .05, .03], [1.2, 1.2, 1.1, 1, .9, .8, .6, .5, .3])); sub = np.sin(2 * np.pi * np.cumsum(np.linspace(92, 34, n(.5))) / SR) * env(.5, (0, 0), (.004, 1), (.5, 0))
    for c in (0, 1):
        put(X[c], low, at, .75); put(X[c], breath, at, .30)
        for a, g in ((.0, .5), (.055, .7), (.11, 1.0)): put(X[c], un(modes(hit(.2, 6, .15), [82, 150, 270, 520], [.05, .04, .03, .02])), a, g * (.8 if c else 1))      # bare feet, three, far too fast
        for a, g in ((.115, 1.0), (.56, 1.25)): put(X[c], steel, a, g); put(X[c], sub, a, 1.1 * g)
    return D.loud(cut2(both(X), .955), 5.0, 7500, -1.0)
def both(X): return D.both(X, .22, .1)
def cut2(X, a): return D.cut(X, a, 9)
def bang():                                       # the leaves are forced: steel, and somebody's weight on it, and the runners screaming
    s = .9; X = np.zeros((2, n(s))); st = un(modes(hit(.8, 3, .4), [58, 97, 143, 221, 358, 577, 940, 1520, 2460], [.3, .28, .24, .2, .16, .12, .09, .06, .04])); k = n(.52); u = np.linspace(0, 1, k); f = 410 * (1 + .5 * u + .12 * wander(k, 14)); sq = un(modes((2 * (np.cumsum(f) / SR % 1) - 1) * np.clip(.5 + .8 * wander(k, 18), 0, 1), [760, 1240, 1980, 3100], [.03, .02, .015, .01]))
    for c in (0, 1): put(X[c], st, 0, 1.2); put(X[c], un(D.rattle(.5, 14, .2)), .01, .8); put(X[c], sq, .05 + .004 * c, .42)
    return D.loud(both(X), 3.0, 7000, -2.0)
def close_():                                     # in the dark, breath, a hand away. In, and held
    s = 1.0; X = np.zeros((2, n(s))); m = n(.75); w = mouth(folds(np.linspace(150, 210, m), .75, .5, 2.4, .05, .4, .3, 38, amp=env(.75, (0, 0), (.3, .7), (.68, 1), (.75, 0))), [(0, 'u'), (.4, 'uh'), (.75, 'e')], .95); w = un(w); put(X[0], w, .02, .35); put(X[1], w, .024, 1.0); return un(X) * db(-3)
def neck():                                       # it turns round, a bone at a time
    s = .8; X = np.zeros((2, n(s)))
    for i, a in enumerate((.0, .09, .15, .20, .24, .27, .295, .315)): j = un(D.joint(.9 + .12 * i)); put(X[0], j, a, .4 + .08 * i); put(X[1], j, a + .0004, .5 + .07 * i)
    return un(X) * db(-2)
def breath(i, d=1.9):                             # somebody behind you, on one side of your head: a real breath, slowed down, dry
    a = real(f'breath{i}', .82, d) * env(d, (0, 0), (.05, 1), (d - .35, 1), (d, 0)); X = np.zeros((2, n(d + .02))); put(X[0], a, 0, .8); put(X[1], a, .0004, .8); return un(X) * db(-4)
if __name__ == '__main__':
    parts = {'run_f': scream(330, .92, 1, 'scream4', ((1.0, 1.3), (.52, .8))), 'run_m': scream(205, 1.08, 2, 'scream3', ((.62, 1.3), (.40, .9))), 'run_her': scream(455, .86, 3, 'scream2', ((1.12, 1.4), (.93, .7), (.48, .8))), 'bang': bang(), 'close': close_(), 'neck': neck(), **{f'breath{i}': breath(i) for i in range(3)}}
    t = P.pack('maul', parts, '144k', 2); json.dump({'maul': t}, open(os.path.join(P.OUT, 'maul.json'), 'w'), separators=(',', ':')); print(t, os.path.getsize(os.path.join(P.OUT, 'maul.mp3')) // 1024, 'K')
    for k, v in parts.items(): e = np.sqrt((v ** 2).mean()); print(k, 'rms %.1f dB' % (20 * np.log10(e)), 'peak %.2f' % np.abs(v).max())
