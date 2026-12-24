# Pictures and numbers of every raw sound: python3 sheet.py out.png name name ...
import os, sys, numpy as np, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from scipy.signal import stft
z = np.load(os.environ.get('NPZ', '/tmp/htl_raw.npz')); names = sys.argv[2:] or list(z.files); SR = 44100
def cent(x): X = np.abs(np.fft.rfft(x)) ** 2; f = np.fft.rfftfreq(len(x), 1 / SR); return (X * f).sum() / X.sum(), X[f > 300].sum() / X.sum()
c = 6; rows = -(-len(names) // c); fig, ax = plt.subplots(rows, c, figsize=(c * 3, rows * 1.9), squeeze=False)
for a, k in zip(ax.flat, names):
    x = z[k]; f, tt, Z = stft(x, SR, nperseg=1024 if len(x) > SR else 256, noverlap=768 if len(x) > SR else 224); L = 20 * np.log10(np.abs(Z) + 1e-9); m = L.max()
    a.pcolormesh(tt, f, L, vmin=m - 65, vmax=m, cmap='magma', rasterized=True); a.set_yscale('symlog', linthresh=200); a.set_ylim(40, 16000); w = a.twinx(); w.plot(np.arange(len(x))[::8] / SR, x[::8] / np.abs(x).max(), 'c', lw=.3, alpha=.6); w.set_yticks([]); w.set_ylim(-1, 4)
    ce, hi = cent(x); a.set_title(f'{k} {ce:.0f}Hz  >300Hz {hi*100:.0f}%', fontsize=7); a.tick_params(labelsize=5)
plt.tight_layout(); plt.savefig(sys.argv[1], dpi=75)
