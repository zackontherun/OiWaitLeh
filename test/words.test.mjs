// The lines have to make sense where they are said.
import test from 'node:test'; import assert from 'node:assert/strict';
import { play, solve } from './lib.mjs'; import { lineFor } from '../src/narrative.js'; import { setNight } from '../src/cast.js'; import { SHUT_TWO, NAMES } from '../src/dialogue.js'; import { SWAP } from '../src/story.js';
test('nobody outside talks about "that one inside" unless that one is inside', () => {
  const two = new Set(Object.values(SHUT_TWO).flat()); let heard = 0;
  for (let ride = 1; ride < 9; ride++) for (let seed = 1; seed < 13; seed++) {
    setNight(ride); const memory = { ride, said: {} };
    for (const e of play({ ride, seed }, solve).log.events) if (e.type === 'say' && e.key === 'shut') { const l = lineFor(e, memory); assert.ok(l && l.text); if (two.has(l.text)) { heard++; assert.ok(e.aboard.includes(e.who) && !e.as, `night ${ride} seed ${seed}: ${l.text}`); } }
  }
  assert.ok(heard > 0); setNight(1);
});
test('nobody inside says you kept the wrong one', () => { for (const w of Object.keys(NAMES)) assert.doesNotMatch(SWAP[w].join(' '), /wrong one|real one|right one upstairs/); });

test('a recorded line is a line somebody still says', async () => {      // rewrite a caption and its voice goes quiet without a word: this is the word
  const { readFileSync } = await import('node:fs'), at = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), said = ['dialogue', 'dialogue-living', 'story', 'narrative'].map((f) => at(`src/${f}.js`)).join('\n');
  for (const w of ['goh', 'rajan', 'sim', 'nurul', 'devi', 'jun', 'tan', 'yati']) for (const line of Object.keys(JSON.parse(at(`assets/audio/${w}.json`))[w])) assert.ok(said.includes(line), `${w}: ${line}`);
});
