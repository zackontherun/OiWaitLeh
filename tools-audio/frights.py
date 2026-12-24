# python3 frights.py name ... : after mix.mjs. For every loud moment: how long the quiet before it was, when it starts against the event, how far it stands above the bed, and how sharp it is.
import sys, json, re, subprocess, numpy as np
from scipy.signal import butter, sosfilt
SR = 44100; D = lambda v: 20 * np.log10(v + 1e-9)
for name in sys.argv[1:]:
    x = np.fromfile(f'/tmp/htl_mix_{name}.f32', '<f4').reshape(-1, 2); J = json.load(open(f'/tmp/htl_mix_{name}.json')); log = J['log']
    e = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', '44100', '-ac', '2', '-i', f'/tmp/htl_mix_{name}.f32', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr.split('Summary:')[1]
    k = SR // 100; r = np.sqrt(np.mean((x[:len(x) // k * k] ** 2).reshape(-1, k * 2), 1)); L = D(r); hp = sosfilt(butter(4, 6000, 'high', fs=SR, output='sos'), x.mean(1)); ph = sosfilt(butter(4, 420, 'high', fs=SR, output='sos'), x.mean(1))
    print(f"{name}: I {re.search(r'I:\s*(\S+)', e)[1]} LUFS, true peak {re.search(r'Peak:\s*(\S+)', e)[1]} dBTP, median {np.median(L):.0f} dBFS rms, NaN {int(np.isnan(x).sum())}")
    for t, ty, who, key, st, pt, n in log:
        at = {'loss': {'pontianak': .48, 'tall': .42, 'alone': .75}.get(key, 3.34) if ty == 'loss' else 0, 'scare': {'slam': .55 - .20 if who == 'pontianak' else .055}.get(key)}.get(ty)
        if ty in ('omen',) or (ty == 'scare' and at is None): print(f'   {t:6.2f} {ty} {who} {key}: loudest {L[int(t*100):int((t+2.4)*100)].max():.0f}'); continue
        if at is None: continue
        i = int((t + at) * 100); w = 10; peak = np.sqrt(np.convolve(r[i - 5:i + 90] ** 2, np.ones(w) / w, 'valid')); lead = int((t + (0 if ty == 'scare' or key != 'copy' and who != 'copy' else 0)) * 100)
        start = int((t + (3.2 if ty == 'loss' and at > 3 else 0)) * 100); j = start - 1; floor = np.median(L[max(0, start - 600):start - 120]) if ty == 'scare' or at < 3 else np.median(L[max(0, int(t * 100) - 600):int(t * 100) - 20]); q = 0
        while j - q > 0 and L[j - q] < floor - 6 and q < 300: q += 1
        a, b = int((t + at) * SR), int((t + at + .8) * SR); on = np.argmax(L[start:start + 160] > D(peak.max()) - 9) / 100
        print(f'   {t:6.2f} {ty} {who} {key}: bed {floor:.0f}, quiet before {q/100:.2f} s, first loud 10 ms at +{(start/100 - t) + on:.2f} (wanted +{at:.2f}), loudest 0.1 s {D(peak.max()):.0f} = {D(peak.max()) - floor:+.0f} dB, above 6 kHz {D(np.sqrt(np.mean(hp[a:b]**2))):.0f}, phone speaker {D(np.sqrt(np.mean(ph[a:b]**2))):.0f}')
    dips = [(t, n) for t, ty, who, key, st, pt, n in log if ty == 'dip' and key == 'pontianak']                   # her crying in every stretch of light: loud when she is far
    if dips: print('   crying, stride by stride (dBFS rms, >420 Hz):', ' '.join(f'{n}:' + (f'{D(np.sqrt(np.mean(ph[int((t - .75) * SR):int((t - .05) * SR)]**2))):.0f}' if t > .8 else '-') for t, n in dips))
