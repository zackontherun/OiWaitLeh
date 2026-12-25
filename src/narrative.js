// Chooses the words. Same context, same words; and small talk is never said twice in one sitting.
import { SHUT, SHUT_TWO, NAMES, CALL, BOARD, SMALL, LATE, NEAR, AGAIN, BALK, AFTER, SIGNAL, OUT, HOLD, MISSED, about, FRIEND } from './dialogue.js';
import { SWAP, TOLD_BY, FOUND, LAST, afterCopy } from './story.js';
import { person, castFor, rulesFor, SEATS } from './cast.js';
import { HOMECOMING as HOME2, ONE_MISSING as MISSING2, ONE_HOME as HOME1, CALLED, SHE, missedLine } from './dialogue-living.js';
export * from './story.js';

const nth = (a, i) => a[((i % a.length) + a.length) % a.length];
const time = (s) => Math.min(3.6, 1.2 + s.split(' ').length * 0.32);

// First unused line, beginning at a place set by the ride; null when all have been said. memory.said remembers.
function fresh(list, id, from, memory) {
  const said = (memory.said ||= {});
  for (let i = 0; i < list.length; i++) { const k = (from + i) % list.length, tag = id + k; if (!said[tag]) { said[tag] = 1; return list[k]; } }
  return null;
}

// e: { id, who, key, place, n, stop, ride, storey, missed, aboard, about }. A copy is asked for its line in exactly the same way as its neighbour.
export function lineFor(e, memory = {}) {
  const w = e.as || person(e.who), other = person(e.about || e.who), old = (x) => SEATS.includes(x), ride = Math.max(1, e.ride || memory.ride || 1), r = ride - 1; let text = null;
  if (!NAMES[w]) return null;
  switch (e.key) {
    case 'call.first': case 'call.copy': text = e.lastNight === 'left' && !e.missed ? nth(AGAIN[w], r) : nth(CALL[w].first, r * 2 + e.stop); break;      // by the storey, so that nobody says it twice in a night, and a copy says what its neighbour would have
    case 'call.unit': text = nth(UNIT, r + e.stop); break;
    case 'balk': text = nth(BALK[w], r); break;
    case 'call.return': text = nth(CALL[w].back, r); break;
    case 'call.return2': text = nth(CALL[w].back2, r); break;
    case 'shut': text = nth((e.aboard || []).includes(e.who) && !e.as ? [...SHUT[w], ...(SHUT_TWO[w] || [])] : SHUT[w], r + e.stop); break;      // it only talks about "that one inside" when there is one
    case 'board.first': text = ride > 4 && (r + e.stop) % 2 ? null : nth(BOARD[w].first, r); break;
    case 'board.return': text = nth(BOARD[w].back, r); break;
    case 'inside.small':
      if (TOLD_BY[w][ride - 1]) { text = fresh(TOLD_BY[w][ride - 1], `told.${ride}.${w}`, 0, memory); if (text) break; }          // the story first
      if (NEAR[e.ghost]) { text = fresh(NEAR[e.ghost][w], e.ghost + '.' + w, r, memory); if (text) break; }
      if (ride > 5 && (e.stop + r) % 3 === 0) break;             // some floors, nobody has anything to say
      text = (ride > 1 && (e.stop + r) % 2 ? fresh(LATE[w], 'late.' + w, r, memory) : null) || fresh(SMALL[w], 'small.' + w, 0, memory); break;
    case 'inside.after': text = ride === 1 ? ((memory.said ||= {})['after.' + w + 0] = 1, AFTER[w][0]) : fresh(AFTER[w], 'after.' + w, 0, memory); break;
    case 'inside.friend': { const set = FRIEND[Math.min(r, FRIEND.length - 1)]; text = nth(set, e.stop + e.who.length + r); break; }
    case 'inside.swap': text = nth(SWAP[w], ride); break;
    case 'inside.left': text = ride === 3 ? `Where did ${NAMES[other]} go? The ${LEFT[e.about]} is still here.` : nth(GONE, ride); break;      // said out loud once. After that you have to notice
    case 'inside.dont': text = nth(DONT, r + e.stop); break;
    case 'left': text = nth(LEFT_BEHIND, r * 2 + e.stop); break;
    case 'inside.signal': text = nth(SIGNAL[w], r)(old(w) && old(other) ? about(w, other) : other === w ? (SHE[w] ? 'that lady' : 'that man') : CALLED[other]); break;
    case 'l1.out': text = nth(OUT[w], r); break;
    case 'l1.hold': text = e.who === 'goh' ? nth(HOLD, r) : 'Come. I hold for you.'; break;
    case 'l1.missed': text = old(w) && old(other) ? nth(MISSED[w][other], 0) : missedLine[w]; break;
  }
  return text ? { name: e.place === 'out' && !/^l1/.test(e.key) ? null : NAMES[w], text, dur: time(text) } : null;      // through the doors you hear a voice, and nobody tells you whose
}

// ---- the title and the three things the game ever tells you ----------------------------------------------------------------
const TAG = ['If you leave someone behind, they can take the stairs.', 'If they are already inside, who is that outside?'];
export const titleCopy = { title: 'Hold the Lift', tag: TAG, tagline: TAG, start: 'Hold to begin', hint: 'Headphones help. Some scares are sudden.', headphones: 'Headphones help. Some scares are sudden.' };
export const wornCopy = (e = {}) => (e.yes ? 'You lied. One of the lights goes out, and stays out.' : 'Hands off means no. One of the lights goes out, and stays out.');
export const teachCopy = { goal: 'Get at least three neighbours home. All four, if you can.', hold: 'Hold to keep the doors open. Let go to shut them.', rule: 'Nobody gets off before Level 1.', red: 'Red: let go to open, hold to shut.', tall: 'Let go, and it goes back up. It bends only while you hold.', pontianak: 'Shut before she reaches you. Each time the light dips, she is nearer.' };
export const youCopy = { name: null, text: 'Oi! Wait leh!' };
const GONE = ['Eh?', 'I didn’t see anything.', null, 'Don’t look at the empty space.', null];
const DONT = ['Don’t hold.', 'Let go. Please.', 'Don’t look at it.'];
const LEFT_BEHIND = ['Never mind. I take the stairs. See you lower down.', 'Aiyo. I walk down. Wait for me below.', 'Okay, okay. I catch you at the next one.'];
const LEFT = { goh: 'trolley', rajan: 'box', sim: 'plant' };
const UNIT = ['Unit 19-12! Wait ah!', 'Nineteen twelve, right? Wait for me.', 'You stay at 19-12. Hold the lift.'];
const RULE = {
  list: () => 'Only these four tonight. Nobody else, even if you know them.', thirteen: () => 'Nobody gets in at the 13th storey. Not even them.',
  red: () => 'Red button: everything is opposite. Hold to shut, let go to open.', unit: () => 'You never told them your unit number. If they say it, shut.',
};
export const ruleCopy = (n) => rulesFor(n).map((r) => RULE[r](n));

// ---- the nights. The line under the name is the only warning anybody gives you, and it is true ------------------------------------
const NIGHT = [
  ['The Red Wheel', 'If somebody is already inside, that is not them outside.'],
  ['Frangipani', 'If the light dips, do not hold for long.'],
  ['The Tall One', 'It bends only while you hold. If you are called from behind, don’t turn.'],
  ['No Light', 'Remember who is already with you.'],
  ['12.43', '31 December. They all want to go home.'],
];
const CALLED_ = ['Everybody', 'Second Lift', 'Head Count', 'No Such Floor', 'Last Call', 'Wet Stairs', 'Return Trip'];
const EVERYBODY = ['Everybody who is left is coming down.', 'They have your floor now.', 'Count them. Then count again.', 'You know the rules. So do they.'];
export function nightCopy(n) { n = Math.max(1, Math.floor(n) || 1); const [name, line] = NIGHT[n - 1] || [nth(CALLED_, n - 6), nth(EVERYBODY, n - 6)]; return { n, name, line, rules: ruleCopy(n), faces: n > 1 ? SEATS.map((w) => ({ who: castFor(n)[w], name: NAMES[castFor(n)[w]] })) : null }; }

// ---- after a loss: the plain fact first, and only later the way it feels ------------------------------------------------------
const LOSS = {
  goh: { line: ['You let in a second Mdm Goh. The real one was already with you.', 'There are two of her now.', 'Two red wheels. They stopped together.'], evidence: 'The same red wheel, outside and inside.' },
  rajan: { line: ['You let in a second Mr Rajan. The real one was already with you.', 'There are two of him now.', 'Two parcels, one address.'], evidence: 'The same taped corner, outside and inside.' },
  sim: { line: ['You let in a second Uncle Sim. The real one was already with you.', 'There are two of him now.', 'Two plants. Every leaf the same.'], evidence: 'The same plant, outside and inside.' },
  nurul: { line: ['You let in a second Nurul. The real one was already with you.', 'There are two of her now.', 'Two drinks. Neither one is melting.'], evidence: 'The same drink, outside and inside.' },
  pontianak: { line: ['The doors were open too long. She got in.', 'One more dip of the light. That was enough.', 'She was never walking. You only saw her standing.'], evidence: 'Every time the light dipped, she was nearer.' },
  tall: { line: ['You held too long. It bent all the way down.', 'It wanted to see who was pressing.', 'It has found the height of the door.'], evidence: 'It bends while you hold. Let go and it goes back up.' },
  between: { line: ['You let the light go out. It was standing right there.', 'It asked you to let go. You did.', 'It only needed four steps.'], evidence: '' },
  under: { line: ['There was a finger on the button already. You held its hand.', 'It wanted you to hold. You did.', 'It said quick. You were quick.'], evidence: '' },
  list: { line: ['That one was not on the list.', 'You knew the face. The list did not.'], evidence: 'Four names tonight. Not this one.' },
  thirteen: { line: ['You opened up at the 13th storey.', 'That is where Lift B fell from. Nobody lives there now.'], evidence: 'Look at the number above the door.' },
  unit: { line: ['It knew your unit number. You never told anybody.', 'Now it knows the way to your door.'], evidence: 'It called you by your unit number.' },
  alone: { line: ['You left everybody. She does not mind.', 'Nobody was with you. Somebody is now.', 'She only takes people who ride alone.'], evidence: 'Hair, hanging from the light. You were riding alone.' },
};
const PROP = { goh: 'red wheel', rajan: 'taped corner', sim: 'plant', nurul: 'drink' };
for (const [seat, w] of Object.entries(castFor(4))) LOSS[w] = { line: [`You let in a second ${NAMES[w]}. The real one was already with you.`, `There are two of ${SHE[w] ? 'her' : 'him'} now.`], evidence: `The same ${PROP[seat]}, outside and inside.` };
const told = new WeakMap(), losses = {};
export function lossCopy(loss) {
  const k = loss && (loss.cause === 'rule' ? loss.rule : loss.cause && loss.cause !== 'copy' ? loss.cause : person(loss.who)), c = LOSS[k === 'between' && loss.under ? 'under' : k];
  if (!c) return { line: 'They were already inside.', evidence: 'Look at who is already inside.' };
  if (!told.has(loss)) told.set(loss, (losses[k] = (losses[k] || 0) + 1) - 1);
  return { line: nth(c.line, told.get(loss)), ...(k === 'between' ? { retry: 'Back to the last floor' } : {}), evidence: c.evidence };
}

// ---- who came home ------------------------------------------------------------------------------------------------------------------
const HOMECOMING = {
  goh: { home: ['She sits down beside her daughter, who does not look up.', 'She counted everybody twice before she sat down.', 'She put out four bowls. Then one more.', 'She is keeping one bowl for you.'],
    missed: ['She asked you to wait. She is on the stairs.', 'Her gate is open. The light is on.', 'You can hear one wheel, very far up.'] },
  rajan: { home: ['Somebody has signed for the box. It is your handwriting.', 'The label says “Lift B”. He is standing in front of it.', 'He says the box is empty. He is still carrying it.', 'He is still looking for somebody to sign.'],
    missed: ['Still carrying the box. Still nobody to sign.', 'His van is still here, with the door open.', 'The box is on the landing. Nobody is holding it.'] },
  sim: { home: ['By eight the plants will have sun.', 'He turned the pot, so that it faces the light.', 'He took off his cap. You see how tired he is.', 'He asked you which day it is.'],
    missed: ['The painters come at eight. The plants are still upstairs.', 'One wet sandal, by the stairs.', 'Somebody has painted over his door already.'] },
  nurul: { home: ['She puts the drink down beside the books.', 'Her friend is not at the table. The books are.', 'She has not let go of the bag.', 'She called home. Somebody with her voice picked up.'],
    missed: ['The ice has melted. She is still walking.', 'Her phone is ringing in the stairwell.', 'The bag is on the steps. Both drinks are gone.'] },
};
const ONE_MISSING = {
  goh: 'Mdm Goh’s daughter is at the stone table, looking at the lift.',
  rajan: 'Somewhere above, a long box bumps against the stair rail.',
  sim: 'There is a space by the pillar, just right for a plant.',
  nurul: 'A girl looks up from her books, then back at the stairs.',
};
const ONE_HOME = {
  goh: 'Mdm Goh sits down with four bowls and faces the stairs.',
  rajan: 'Mr Rajan reads the block number again, and does not leave.',
  sim: 'Uncle Sim puts his plant down and does not go back up.',
  nurul: 'Nurul stands by the lift until the ice has gone.',
};
const PAIR = {                                                   // the two who are not there
  'goh rajan': 'Four stools at the stone table. Two of them are wet with rain.',
  'goh sim': 'Two sets of wheels, somewhere on the stairs. They do not get closer.',
  'goh nurul': 'Two people are waiting for supper. Nobody has brought any.',
  'rajan sim': 'Things are being carried down, slowly, a long way up.',
  'nurul rajan': 'Somebody runs down two floors. Then stops to help with something heavy.',
  'nurul sim': 'A leaf comes down the stairwell. Then, for a long time, nothing.',
};
const TITLE = ['Nobody came home.', 'One came home.', 'Two came home.', 'Three came home.', 'All four came home.'];
const NEXT = {                                                   // what you notice on the way to your own door. Tomorrow night's, already
  none: ['On the stairs, four people. Then five.'],
};
// the quiet things, counted. One of them is given away, and it is not the same one next time
const NUMBER = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
const HINT = { stays: 'Everybody had left. The CCTV still showed them.', glass: 'One was in the door glass.', cctv: 'One was only on the CCTV.', way: 'Somebody moved over for nobody.', gone: 'Somebody left, but not their things.', stands: 'Somebody ran for the lift, and then only stood there.' };
export function oddCopy(end, plays = 1) {
  const o = (end && end.odd) || [], n = o.length; if (!n) return '';
  return n === 1 ? `One quiet thing was wrong tonight. ${HINT[o[0]].replace(/^One was/, 'It was')}` : `${NUMBER[n]} quiet things were wrong tonight. ${HINT[o[Math.max(0, plays - 1) % n]]} Did you see the other${n > 2 ? 's' : ''}?`;
}
export function endingCopy(end, memory = {}) {
  const saved = (end && end.saved) || [], missed = SEATS.filter((w) => !saved.includes(w)), all = { ...ONE_MISSING, ...MISSING2 }, one = { ...ONE_HOME, ...HOME1 }, lives = { ...HOMECOMING, ...HOME2 }, known = missed.every((w) => person(w) === w), n = saved.length, stuck = memory.stuck && n < 3, r = Math.max(0, (memory.ride || 1) - 1), last = n && r === 4 ? LAST[end.told ? (n === 4 ? 'told' : 'some') : 'hid'] : null, next = last ? last.next : !n ? nth(NEXT.none, r) : stuck ? 'The lift will not let you off. It wants three home.' : FOUND[r] || afterCopy(r + 1);
  const line = n === 4 ? nth([`${NAMES[person('goh')]} is holding the door. This time she is waiting for you.`, 'They could have gone home. They are all waiting for you.', 'They asked you to wait. This time, you did.'], r)
    : n === 0 ? 'The doors open. The void deck is swept and empty.' : missed.length === 1 ? all[person(missed[0])] : n === 1 ? one[person(saved[0])] : known ? PAIR[missed.slice().sort().join(' ')] : 'Four stools at the stone table. Two people sit down, and then look at the other two.';
  const people = Object.fromEntries(SEATS.map((w) => [w, { name: NAMES[person(w)], home: saved.includes(w), line: r === 0 && saved.includes(w) ? '' : nth(lives[person(w)][saved.includes(w) ? 'home' : 'missed'], r) }]));
  const count = n && r % 2 === 1 && r < 4 ? ` ${['', 'One neighbour', 'Two neighbours', 'Three neighbours', 'Four neighbours'][n]} plus you makes ${['', 'two', 'three', 'four', 'five'][n]}. The camera counted ${['', 'three', 'four', 'five', 'six'][n]}.` : '';      // somebody else was in there
  return { title: last ? last.title : TITLE[n], line: last ? last.line : (r < 4 && n && !stuck ? next : line) + count, people, odd: oddCopy(end, memory.plays), next: r === 0 && n === 4 ? '' : r < 4 && n && !stuck ? line : last && stuck ? 'It wants three home.' : next, again: 'Go back up' };
}

// ---- something a person would really paste into the family group -----------------------------------------------------------------
export function shareCopy(end, night = 1) {
  const n = ((end && end.saved) || []).length, x = nightCopy(night);
  const said = ['I took the lift down and left everybody upstairs. You try, see if you are nicer than me.', 'Four neighbours asked me to hold the lift. I brought down one. You try.', 'I brought down two neighbours and left two on the stairs. I feel quite bad actually. You try.', 'Got three out of four neighbours home. One small mistake only. You try.', 'Got all four neighbours home. Now I look twice before I hold any lift.'][n];
  const o = ((end && end.odd) || []).length, dare = o > 1 ? ` ${NUMBER[o]} quiet things were wrong on my ride. See how many you can spot on yours.` : '';
  return `Hold the Lift, night ${x.n}: ${x.name}. ${said}${dare}`;
}

// ---- when the signal goes -------------------------------------------------------------------------------------------------------------
export const LOST_LINE = 'The connection dropped. Check your signal, then try again.';
// the person's own name, whichever place they stand in
export const nameOf = (who) => NAMES[who] || '';
