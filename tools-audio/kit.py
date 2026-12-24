# Small physical-modelling kit. Everything is synthesised here from nothing: no recordings, no samples from anywhere.
import numpy as np
from scipy.signal import lfilter, butter, sosfilt, fftconvolve

SR = 44100
rng = np.random.default_rng(44)


def n(sec): return int(round(sec * SR))
def t(sec): return np.arange(n(sec)) / SR
def db(x): return 10 ** (x / 20)
def noise(sec): return rng.standard_normal(n(sec))
def r(a, b): return rng.uniform(a, b)


def band(x, lo=None, hi=None, order=2):
    if lo: x = sosfilt(butter(order, lo, 'high', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(order, min(hi, SR * .49), 'low', fs=SR, output='sos'), x)
    return x


def pad(x, sec):
    k = n(sec); return x[:k] if len(x) >= k else np.concatenate([x, np.zeros(k - len(x))])


def put(dst, x, at, g=1.0):                       # add x into dst at a time in seconds
    i = n(at); k = min(len(x), len(dst) - i)
    if k > 0: dst[i:i + k] += x[:k] * g
    return dst


def fade(x, a=.001, b=.01):
    x = x.copy(); i, j = max(1, n(a)), max(1, n(b))
    x[:i] *= np.linspace(0, 1, i); x[-j:] *= np.linspace(1, 0, j) ** 2
    return x


def norm(x, peak=-3.0):
    m = np.max(np.abs(x)); return x * db(peak) / m if m else x


def env(sec, *pts):                               # straight lines through (time, value)
    ts, vs = zip(*pts); return np.interp(t(sec), ts, vs)


def hit(sec, ms, hard=.25):                       # contact force: a half-sine as long as the two things touch, with a little grit
    k = max(3, n(ms / 1000)); w = np.sin(np.pi * np.arange(k) / k) ** 1.5
    x = np.zeros(n(sec)); x[:k] = w * (1 + hard * rng.standard_normal(k)); return x / (k ** .5)


RING = 2.4                                        # the short numbers below are how long it speaks; this is how long it takes to die


def modes(x, fs, t60, amp=None, spread=.012):     # a struck body: parallel two-pole resonators
    out = np.zeros_like(x); amp = amp if amp is not None else [1] * len(fs)
    for f, d, a in zip(fs, np.broadcast_to(t60, len(fs)), amp):
        f = f * r(1 - spread, 1 + spread)
        if f > SR * .45: continue
        p = 10 ** (-3 / (d * RING * SR)); w = 2 * np.pi * f / SR
        out += a * lfilter([np.sin(w) * (1 - p) * 12], [1, -2 * p * np.cos(w), p * p], x)
    return out


def plate(f0, count, stretch=1.0, jitter=.08):    # partials of a loosely held steel sheet
    i = np.arange(1, count + 1); return f0 * i ** stretch * (1 + rng.uniform(-jitter, jitter, count))


# ---- loops: built to be periodic, so there is no seam to hide ---------------------------------------------------------
def pnoise(sec, shape):                           # periodic noise with the spectrum shape(f)
    k = n(sec); f = np.fft.rfftfreq(k, 1 / SR); s = shape(np.maximum(f, 1e-3)) * np.exp(2j * np.pi * rng.random(len(f))); s[0] = 0
    x = np.fft.irfft(s, k); return x / np.sqrt(np.mean(x ** 2))


def bump(f, c, w): return np.exp(-.5 * (np.log2(f / c) / w) ** 2)     # c Hz, w octaves


def psine(sec, f, ph=0.0): return np.sin(2 * np.pi * round(f * sec) / sec * t(sec) + ph)      # snapped to whole cycles


def pconv(x, ir):                                 # circular convolution keeps a loop a loop
    k = len(x); ir = ir[:k]; return np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(ir, k), k)


def pband(x, lo, hi, w=.25):                      # gentle circular band-pass
    f = np.maximum(np.fft.rfftfreq(len(x), 1 / SR), 1)
    g = 1 / (1 + (lo / f) ** (2 / w)) / (1 + (f / hi) ** (2 / w)); return np.fft.irfft(np.fft.rfft(x) * g, len(x))


def lfo(sec, lo, hi, low=.3, high=3.0):           # slow periodic wander between two values
    x = pnoise(sec, lambda f: ((f > low) & (f < high)) * 1.0); x = (x - x.min()) / (x.max() - x.min()); return lo + (hi - lo) * x


# ---- rooms (stereo impulse responses) ------------------------------------------------------------------------------------
def room(sec, refl, rt_low, rt_high, dens, colour, gain_tail, build=.004):
    k = n(sec); out = np.zeros((2, k)); tt = np.arange(k) / SR
    for c in range(2):
        for d, g in refl: put(out[c], np.array([1.0, .3, -.1]) * g, d * r(.97, 1.03) / 343)
        tail = noise(sec) * (1 - np.exp(-tt / build)); lo, mid, hi = band(tail, None, 500), band(tail, 500, 2200), band(tail, 2200, None); mt = (rt_low + rt_high) / 2
        out[c] += gain_tail * (lo * 10 ** (-3 * tt / rt_low) * 1.1 + mid * 10 ** (-3 * tt / mt) + hi * 10 ** (-3 * tt / rt_high) * .7)
        if colour: out[c] = out[c] * .55 + modes(out[c], colour[0], colour[1], [colour[2]] * len(colour[0]))
        out[c] = fade(out[c], .0002, sec * .25)
    return out / np.sqrt(np.sum(out ** 2) / 2)    # unit energy: a send level means what it says


# ---- a throat: pulses of air, then a mouth that can move -------------------------------------------------------------------
VOWEL = {'a': (850, 1250, 2800, 3900, 4900), 'e': (560, 1900, 2650, 3800, 4900), 'i': (330, 2550, 3200, 3900, 4900), 'o': (560, 900, 2700, 3700, 4800), 'u': (380, 820, 2650, 3700, 4800), 'uh': (680, 1250, 2700, 3800, 4900), 'm': (270, 1050, 2200, 3400, 4600)}
WIDTH = (90, 110, 160, 230, 300)


def curve(k, pts): ts, vs = zip(*pts); return np.interp(np.arange(k) / SR, ts, vs)
def wander(k, hz):                                # slow noise, about -1..1
    m = max(4, int(k / SR * hz * 2) + 4); return np.interp(np.linspace(0, m - 1, k), np.arange(m), rng.standard_normal(m) * .5)
def mouth(x, shape, size=1.0, wide=1.0):          # shape: [(time, vowel)]; a chain of five resonances that glide
    ts = [p[0] for p in shape]; k = 64; pad_ = -len(x) % k; y = np.concatenate([x, np.zeros(pad_)]); at = np.arange(0, len(y), k) / SR
    for i in range(5):
        F = np.interp(at, ts, [VOWEL[p[1]][i] for p in shape]) / size; B = WIDTH[i] * wide * np.ones_like(F); z = np.zeros(2); out = np.empty_like(y)
        for j in range(len(at)):
            q = np.exp(-np.pi * B[j] / SR); c1, c2 = -2 * q * np.cos(2 * np.pi * min(F[j], SR * .45) / SR), q * q; out[j * k:(j + 1) * k], z = lfilter([1 + c1 + c2], [1, c1, c2], y[j * k:(j + 1) * k], zi=z)
        y = out
    return y[:len(x)]
def folds(f0, open_=.62, tense=1.0, air=.12, jit=.012, sub=0.0, rough=0.0, rough_hz=70, amp=None):
    """The cords. f0 per sample. sub: every second pulse weaker, a torn voice. rough: shaken at rough_hz, which is what makes a scream a scream."""
    k = len(f0); f = f0 * (1 + jit * (wander(k, 28) + .6 * wander(k, 7))); ph = np.cumsum(f) / SR; c = ph % 1; u = np.clip(c / open_, 0, 1)
    flow = np.where(c < open_, u * u * (3 - 2 * u) * np.where(u > .72, 1 - (np.maximum(u - .72, 0) / .28) ** (1.4 / tense), 1), 0); g = np.diff(flow, prepend=flow[0]) * SR / np.maximum(f, 60) * .25
    odd = (np.floor(ph) % 2); g = g * (1 - sub * odd) * (1 + .10 * wander(k, 60)); w = rng.standard_normal(k); y = g + air * w * (.35 + flow)
    if rough: y = y * (1 - rough * .5 * (1 + np.sin(2 * np.pi * np.cumsum(rough_hz * (1 + .15 * wander(k, 12))) / SR)))
    return y * (amp if amp is not None else 1)
