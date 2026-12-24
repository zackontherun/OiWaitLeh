// Every line that is spoken aloud, taken from the story itself: node voices.mjs > lines.json
import { setNight } from '../src/cast.js'; import '../src/dialogue-living.js';
import { askCopy, replyCopy, pleadCopy, moreCopy } from '../src/story.js';
const say = new Set(), dark = new Set();
for (let night = 1; night < 13; night++) {
  setNight(night);
  for (let n = 0; n < 3; n++) { dark.add(pleadCopy({ night, n })); dark.add(pleadCopy({ night, n, under: true })); }
  for (const key of ['who', 'count', 'year', 'heard', 'where', 'confess']) for (const about of ['goh', 'rajan', 'sim', 'nurul']) for (let n = 1; n < 5; n++) { say.add(askCopy({ key, about, n }).text); for (const yes of [true, false]) for (const right of [true, false]) say.add(replyCopy({ key, about, n, yes, right, night })); }
}
dark.add('Oi! Wait leh!'); dark.add(askCopy({ key: 'name' }).text); dark.add(replyCopy({ key: 'name', right: false, night: 3 })); say.add(replyCopy({ key: 'name', right: true, night: 3 })); for (let n = 1; n < 5; n++) dark.add(moreCopy({ n }));
console.log(JSON.stringify({ say: [...say], dark: [...dark] }));
