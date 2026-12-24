# python3 meter.py name [t0 t1] -> numbers and /tmp/htl_mix_<name>.png
import sys, json, subprocess, re, numpy as np, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from scipy.signal import stft
name = sys.argv[1]; x = np.fromfile(f'/tmp/htl_mix_{name}.f32', '<f4').reshape(-1, 2); log = json.load(open(f'/tmp/htl_mix_{name}.json'))['log']; SR = 44100
e = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', '44100', '-ac', '2', '-i', f'/tmp/htl_mix_{name}.f32', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
print(name, *[' '.join(l.split()) for l in e.split('Summary:')[1].splitlines() if re.search(r'I:|LRA:|Peak:', l)], '| clipped samples', int((np.abs(x) >= .999).sum()), '| NaN', int(np.isnan(x).sum()))
m = x.mean(1); k = SR // 100; rms = 20 * np.log10(np.sqrt(np.mean((x[:len(x) // k * k] ** 2).reshape(-1, k * 2), 1)) + 1e-7); pk = 20 * np.log10(np.abs(x[:len(x) // k * k]).reshape(-1, k * 2).max(1) + 1e-7)
def win(a, b): return rms[int(a * 100):int(b * 100)], pk[int(a * 100):int(b * 100)]
seen = {}
for t, ty, who, key, st, *_ in log:
    if ty in ('teach', 'say', 'settled', 'gesture', 'appear') and '-v' not in sys.argv: continue
    a, b = win(t, t + .35), win(max(0, t - .35), t - .02); seen.setdefault(ty, []).append((a[1].max(), np.median(b[0]) if len(b[0]) else -99))
print('  event: peak in the next 0.35 s / level just before (dBFS): ' + ' | '.join(f"{k_} {np.mean([v[0] for v in vs]):.0f}/{np.mean([v[1] for v in vs]):.0f}" for k_, vs in seen.items()))
q = np.convolve(10 ** (rms / 10), np.ones(20) / 20, 'same'); print('  quietest 0.2 s', f'{10*np.log10(q[100:-300].min()):.0f}', 'median', f'{np.median(rms):.0f}', 'loudest 0.2 s', f'{10*np.log10(q.max()):.0f}', 'dBFS rms')
nums = [float(v) for v in sys.argv[2:4] if v.replace('.', '').isdigit()]; t0, t1 = (nums + [0, len(m) / SR])[:2] if len(nums) == 2 else (0, len(m) / SR)
f, tt, Z = stft(m[int(t0 * SR):int(t1 * SR)], SR, nperseg=2048, noverlap=1024); L = 20 * np.log10(np.abs(Z) + 1e-8)
fig, ax = plt.subplots(2, 1, figsize=(20, 8), sharex=True); T = np.arange(len(rms)) / 100; s = (T >= t0) & (T <= t1); ax[0].plot(T[s], pk[s], lw=.5, c='#aaa'); ax[0].plot(T[s], rms[s], lw=.7, c='k'); ax[0].set_ylim(-80, 0); ax[0].grid(alpha=.3)
last = -9; h = 0
for t, ty, who, key, st, *_ in log:
    if t0 <= t <= t1 and ty not in ('teach', 'settled', 'hold', 'release'): h = (h + 1) % 5 if t - last < (t1 - t0) / 30 else 0; last = t; ax[0].axvline(t, lw=.4, c='r'); ax[0].text(t, -4 - h * 5, f'{ty} {who} {key}'.replace('door_', 'd.')[:26], fontsize=6, rotation=0)
ax[1].pcolormesh(tt + t0, f, L, vmin=-95, vmax=-30, cmap='magma', rasterized=True); ax[1].set_yscale('symlog', linthresh=200); ax[1].set_ylim(40, 16000); plt.tight_layout(); plt.savefig(f'/tmp/htl_mix_{name}.png', dpi=70)
from scipy.signal import butter, sosfilt                        # what is left on a phone's own speaker: roughly nothing under 400 Hz
ph = sosfilt(butter(4, 420, 'high', fs=SR, output='sos'), m); a = lambda t, s: 20 * np.log10(np.sqrt(np.mean(ph[int(t * SR):int((t + s) * SR)] ** 2)) + 1e-9)
kn = [e for e in log if e[1] == 'travel_start']; op = [e for e in log if e[1] == 'door_open']
print('  phone speaker (>420 Hz): mid travel', [round(a(e[0] + 2, .8)) for e in kn], 'landing', [round(a(e[0] + .3, .6)) for e in op], 'dBFS rms, peak', round(20 * np.log10(np.abs(ph).max())))
