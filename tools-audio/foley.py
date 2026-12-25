# python3 foley.py : packs the six sounds Zachary had made with OpenAI Sound (generated/*.flac). See CREDITS.md.
# Two of them were nearly all below 80 Hz, which a phone speaker cannot play. So the rumble nobody would hear is cut, and the old motor stays on top of the new one to carry the pitch.
import json, os, subprocess, numpy as np
import pack as P
from kit import SR
HERE = os.path.dirname(os.path.abspath(__file__))
def read(path, *cut): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', *cut, '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)
def new(name): return read(os.path.join(HERE, 'generated', name + '.flac'))
def above(x, f):                                  # round the seam, so a loop stays a loop
    q = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(np.fft.rfft(x) * (q ** 4 / (q ** 4 + f ** 4)), len(x))
def level(x, db, top=.89): y = x * 10 ** (db / 20) / np.sqrt((x ** 2).mean()); return y if np.abs(y).max() < top else top * np.tanh(y / top)
def motor():
    a = above(new('motor'), 38); at, long = json.load(open(os.path.join(P.OUT, 'map.json')))['loop']['motor']; old = read(os.path.join(P.OUT, 'loop.mp3'))[round(at * SR):round((at + long) * SR)]
    old = np.tile(old, 1 + len(a) // len(old))[:len(a)]; return level(level(a, -24) + level(old, -20), -20.4)
if __name__ == '__main__':
    loops = {'motor': motor(), 'door': level(above(new('door'), 70), -20.4), 'drain': level(above(new('drain'), 60), -20.4), 'roll': level(above(new('roll'), 70), -20.4)}
    ones = {k: above(new(k), 45) for k in ('ceiling', 'chase')}
    json.dump({'foleyloop': P.pack('foleyloop', loops, '96k', 1, .1), 'foley': P.pack('foley', ones, '96k')}, open(os.path.join(P.OUT, 'foley.json'), 'w'), separators=(',', ':'))
    for k, x in {**loops, **ones}.items():
        S = np.abs(np.fft.rfft(x)) ** 2; q = np.fft.rfftfreq(len(x), 1 / SR); print(k, 'rms %.1f peak %.2f, above 200 Hz %d%%' % (20 * np.log10(np.sqrt((x ** 2).mean())), np.abs(x).max(), 100 * S[q > 200].sum() / S.sum()))
