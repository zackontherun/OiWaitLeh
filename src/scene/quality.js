// Keeps the frame rate honest. 30 a second is fine (a phone saving its battery never does better), so only a long run of worse frames counts.
// Extras go first (finer shadows, the reflection), then up to a third of the pixels. A phone that says it is short of memory starts lower. After a calm stretch it tries the better picture again, and waits longer each time that fails.
export const LEVELS = [{ k: 1, shadow: 1024, refl: true }, { k: 1, shadow: 512, refl: true }, { k: 1, shadow: 512, refl: false }, { k: .90, shadow: 512, refl: false }, { k: .80, shadow: 512, refl: false }, { k: .62, shadow: 256, refl: false }];
export function createGovernor(apply) {
  let level = typeof navigator !== 'undefined' && navigator.deviceMemory && navigator.deviceMemory <= 3 ? 2 : 0, last = 0, sum = 0, n = 0, bad = 0, good = 0, wait = 12, tried = 1e9, off = false; const go = (l) => { level = l; bad = good = 0; apply(LEVELS[l]); }; if (level) apply(LEVELS[level]);
  return {
    get level() { return level; }, stop() { off = true; }, reset() { sum = n = bad = 0; last = 0; }, force(l) { go(l); off = true; },
    frame(dt) {                                            // only trusts a real clock: tests that crank time by hand never change the picture
      const now = performance.now(), real = (now - last) / 1000; last = now; if (off || !(dt > .003 && dt < .099) || Math.abs(real - dt) > dt * .5 + .004) return;
      sum += dt; tried += dt; if (++n < 12 || sum < 1.5) return; const ms = sum / n * 1000; sum = n = 0;
      if (ms > 37.5) { good = 0; if (++bad >= 2 && level < LEVELS.length - 1) { if (tried < 8) wait = Math.min(180, wait * 2.5); go(level + 1); } } else { bad = 0; if (ms < 34.8 && level > 0 && (good += 1.5) >= wait) { tried = 0; go(level - 1); } }
    } };
}
