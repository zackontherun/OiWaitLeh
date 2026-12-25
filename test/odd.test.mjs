// The ending counts the quiet things. It must only count what was really there, and never give them all away.
import test from 'node:test'; import assert from 'node:assert/strict';
import { oddCopy, shareCopy } from '../src/narrative.js';
test('nothing wrong, nothing said', () => { assert.equal(oddCopy({ odd: [] }), ''); assert.equal(oddCopy({}), ''); assert.ok(!/quiet/.test(shareCopy({ saved: ['goh'], odd: [] }, 1))); });
test('one hint at a time, and another one next time', () => {
  const end = { saved: ['goh'], odd: ['way', 'glass', 'cctv'] }, a = oddCopy(end, 1), b = oddCopy(end, 2);
  assert.match(a, /^Three quiet things/); assert.notEqual(a, b); assert.match(a, /others\?$/); assert.match(shareCopy(end, 1), /Three quiet things/);
});
import { castFor, guestFor, faceOf, SEATS } from '../src/cast.js';
test('whoever is not on the list has a face that is not on the list', () => {
  for (let n = 1; n < 40; n++) { const g = guestFor(n), seats = castFor(n); if (!g) continue; const listed = SEATS.map((w) => faceOf(seats, w)); assert.ok(!listed.includes(faceOf(seats, g.seat, g.person)), 'night ' + n); }
});
