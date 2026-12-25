# Writes the packs: many short sounds in one mp3, and a table of where each begins.
import os, subprocess, wave
from kit import *
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'audio')


def wav(path, x):
    x = np.atleast_2d(x); y = (np.clip(x, -1, 1) * 32767).astype('<i2').T
    with wave.open(path, 'wb') as w: w.setnchannels(x.shape[0]); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())
def pack(name, parts, rate, channels=1, tail=0.0, hz=SR):
    """One file per kind. A click at 0.25 s lets the player find out how much delay a phone's mp3 decoder adds."""
    lead = np.zeros((channels, n(.5))); k = n(.003); lead[:, n(.25) - k // 2:n(.25) - k // 2 + k] = np.hanning(k) * .9; rows, at, table = [lead], .5, {}
    for k, x in parts.items():
        x = np.atleast_2d(x); L = x.shape[1]; body_ = np.concatenate([x[:, -n(tail):], x, x[:, :n(tail)]], 1) if tail else x
        gap = np.zeros((channels, n(.06))); rows += [body_, gap]; table[k] = [round(at + tail, 5), round(L / SR, 5)]; at += (body_.shape[1] + gap.shape[1]) / SR
    x = np.concatenate(rows, 1); raw = f'/tmp/htl_{name}.wav'; wav(raw, x); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-ar', str(hz), '-c:a', 'libmp3lame', '-b:a', rate, '-map_metadata', '-1', '-id3v2_version', '0', os.path.join(OUT, name + '.mp3')], check=True); return table
