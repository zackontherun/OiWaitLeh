# python3 voices.py : packs what the neighbours, the intercom and the thing outside say. Performances made with OpenAI Sound by Zachary (generated/voices, one line a file; Dialogue.csv says which). See CREDITS.md.
# The neighbours stay clean: the game puts them where they stand. The intercom gets a bad line, the whispers a landing.
import csv, json, os, subprocess, sys
from kit import *
from pack import pack, OUT
from scipy.signal import butter, sosfilt
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'generated', 'voices')
def read(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(HERE, f), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)
def loud(x): return np.sqrt(np.mean(x[np.abs(x) > .02 * np.abs(x).max()] ** 2))
def level(x, rms, top=.89): y = x * rms / loud(x); return y if np.abs(y).max() < top else top * np.tanh(y / top)
def trim(x, a=.03, b=.12):                           # no waiting before a word: a shout has to land when the mouth does
    k = np.where(np.abs(x) > .02 * np.abs(x).max())[0]; x = x[max(0, k[0] - n(a)):k[-1] + n(b)].copy(); f = n(.01); x[:f] *= np.linspace(0, 1, f); x[-n(b) // 2:] *= np.linspace(1, 0, n(b) // 2 + n(b) % 2)[:len(x[-n(b) // 2:])]; return x
def filt(x, lo, hi, o=3): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def intercom(x):
    x = level(trim(x), .30); x = np.tanh(2.2 * filt(x, 330, 3000)) * .6; k = len(x) + n(.4); y = np.zeros(k); y[n(.15):n(.15) + len(x)] = x; tt = np.arange(k) / SR
    wob = 1 + .05 * np.sin(2 * np.pi * 50 * tt) + .14 * np.interp(tt, np.arange(0, tt[-1] + .2, .09), rng.uniform(-1, 1, len(np.arange(0, tt[-1] + .2, .09))))
    hiss = filt(rng.normal(size=k), 700, 3400) * .035 * (1 + .6 * np.sin(2 * np.pi * 100 * tt)); e = np.minimum(1, np.minimum(tt / .01, (tt[-1] - tt) / .02)); return level(filt(y * wob, 300, 3400, 2) + hiss, .17) * e
def whisper(x):
    x = level(trim(x), .2); k = len(x) + n(.8); y = np.zeros(k); y[:len(x)] = x; y = filt(y, 150, 8000, 2); tail = rng.normal(size=n(.8)) * np.exp(-np.arange(n(.8)) / n(.17))
    wet = np.fft.irfft(np.fft.rfft(y, 2 * k) * np.fft.rfft(tail, 2 * k), 2 * k)[:k]; return level(y + .22 * loud(y) / loud(wet) * filt(wet, 300, 3500, 2), .16) * np.minimum(1, (k - np.arange(k)) / n(.3))
rows = list(csv.reader(open(os.path.join(HERE, 'Dialogue.csv'), encoding='utf-8-sig')))[1:]; who = {}
for f, text, _ in rows: who.setdefault(f.split('/')[0], []).append((f.replace('.wav', '.flac'), text))
SHOUT = 'Oi! Wait leh!'
for w, lines in who.items():
    if w == 'voice': parts = {t: (intercom if i < 39 else level if t == SHOUT else whisper)(*((trim(read(f)), .17) if t == SHOUT else (read(f),))) for i, (f, t) in enumerate(lines)}
    else: parts = {t: level(trim(read(f)), .15) for f, t in lines}
    t = pack(w, {k: np.clip(x, -.9, .9) for k, x in parts.items()}, '40k', hz=24000); json.dump({w: t}, open(os.path.join(OUT, w + '.json'), 'w'), ensure_ascii=False, separators=(',', ':')); print(w, len(parts), 'lines', round(sum(v[1] for v in t.values())), 's', os.path.getsize(os.path.join(OUT, w + '.mp3')) // 1024, 'K')
