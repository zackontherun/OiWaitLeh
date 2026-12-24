# The intercom and the thing outside. Speech by espeak-ng (a synthesiser: nobody's voice was copied), ruined on purpose.   node voices.mjs > /tmp/lines.json; python3 voices.py /tmp/lines.json
import sys, json, subprocess, wave, os
from kit import *
from pack import pack, OUT
from scipy.signal import resample_poly, butter, sosfilt
NAMES = {'Mdm Goh': 'Madam Go', 'Mr Rajan': 'Mister Rah-jun', 'Uncle Sim': 'Uncle Sim', 'Nurul': 'Noo-rool', 'Mrs Devi': 'Missis Day-vee', 'Wei Jun': 'Way Joon', 'Mr Tan': 'Mister Tahn', 'Kak Yati': 'Kahk Yah-tee'}
def speak(text, voice, speed, pitch):
    for a, b in NAMES.items(): text = text.replace(a, b)
    subprocess.run(['espeak-ng', '-v', voice, '-s', str(speed), '-p', str(pitch), '-g', '4', '-w', '/tmp/say.wav', text.replace('’', "'")], check=True)
    with wave.open('/tmp/say.wav') as w: x = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(float) / 32768; sr = w.getframerate()
    x = resample_poly(x, SR, sr); k = np.where(np.abs(x) > .004)[0]; return x[max(0, k[0] - 400):k[-1] + 2000]
def filt(x, lo, hi, o=3): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def level(x, rms): return x * rms / np.sqrt(np.mean(x[np.abs(x) > .02 * np.abs(x).max()] ** 2))
def intercom(text):
    x = speak(text, 'en-gb', 132, 18); x = level(x, .30); x = np.tanh(3.2 * filt(x, 380, 2500)) * .6; k = len(x) + n(.5); y = np.zeros(k); y[n(.2):n(.2) + len(x)] = x; tt = np.arange(k) / SR
    wob = 1 + .10 * np.sin(2 * np.pi * 50 * tt) + .22 * np.interp(tt, np.arange(0, tt[-1] + .2, .09), rng.uniform(-1, 1, len(np.arange(0, tt[-1] + .2, .09)))); drop = np.ones(k)
    for _ in range(int(tt[-1] / 1.1)): a = rng.integers(0, k - n(.05)); drop[a:a + rng.integers(n(.012), n(.045))] = .12                # the line is bad
    hiss = filt(rng.normal(size=k), 700, 3400) * .045 * (1 + .6 * np.sin(2 * np.pi * 100 * tt)); e = np.minimum(1, np.minimum(tt / .01, (tt[-1] - tt) / .02)); return level(filt(y * wob * drop, 340, 3000, 2) + hiss, .17) * e
def beg(text):
    a = speak(text, 'en-gb+whisper', 104, 30); b = speak(text, 'en-gb+whisperf', 101, 45); k = max(len(a), len(b)) + n(1.0); y = np.zeros(k); y[:len(a)] += a; y[n(.045):n(.045) + len(b)] += .55 * b[:k - n(.045)]
    y = filt(level(y, .2), 170, 6500, 2); tail = rng.normal(size=n(.8)) * np.exp(-np.arange(n(.8)) / n(.17)); wet = np.convolve(y, tail)[:k]; y = level(y, .17) + .28 * level(filt(wet, 300, 3500, 2), .17); return level(np.tanh(1.5 * y), .16) * np.minimum(1, (k - np.arange(k)) / n(.3))
L = json.load(open(sys.argv[1])); parts = {t: np.clip(intercom(t), -.9, .9) for t in L['say']} | {t: np.clip(beg(t), -.9, .9) for t in L['dark']}
import scipy.signal as sg
t = pack('voice', parts, '48k'); json.dump({'voice': t}, open(os.path.join(OUT, 'voice.json'), 'w'), ensure_ascii=False, separators=(',', ':')); print(len(parts), 'lines', round(sum(v[1] for v in t.values())), 's', os.path.getsize(os.path.join(OUT, 'voice.mp3')) // 1024, 'K')
