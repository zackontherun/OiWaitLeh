// The story, in the order it comes out. Nobody explains it; it is on the notice board, in the intercom, and in what four tired people let slip.
//
//   31 December last year, 12.43 am. You were tired. Four neighbours called "Wait ah". You saw them, and you pressed the close button.
//   So they took the other lift. Lift B fell from the 13th storey. You heard it go past.
//   Mdm Goh was bringing porridge to a daughter who still waits up. Mr Rajan was carrying the part that Lift B needed, one hour late.
//   Uncle Sim had signed the paper that said Lift B was safe. Nurul held its door open for the other three.
//   Every night at 12.43 you ride down again. What gets in with you is what is left of them. What stands outside is what fell. Only one of each can go home.
//   On the 31st the block is emptied, and there will be nobody left who remembers that they asked.
import { NAMES } from './dialogue.js';
import { person } from './cast.js';

export const VOICE = 'Intercom';
const FEW = ['nobody', 'one', 'two', 'three', 'four'];
const ASK = {
  who: (e) => `Is ${NAMES[person(e.about)]} in there with you?`,
  count: (e) => `I see ${FEW[e.n]} of them with you. Correct?`,
  year: () => 'You took this lift that night also. Yes?',
  heard: () => 'That night, they called you to wait. You heard them?',
  where: () => 'You know which lift I am calling from?',
  confess: () => 'Last time I ask. You saw them running?',
  name: () => 'Eh. It’s me. Turn around.',
};
export const askCopy = (e) => ({ text: ASK[e.key](e), how: e.key === 'name' ? 'It is behind you. Hold to turn around.' : 'Hold for yes. Hands off for no.' });
const TOLD = {
  who: { right: ['Okay. Don’t let anyone else in.', 'Good. You are paying attention.', 'I thought so. Carry on.'], wrong: ['Then who am I looking at?', 'You lie. I can see inside.', 'She heard you say that.'] },
  count: { right: ['Good. Keep counting.'], wrong: ['Count again. It is counting you.', 'Wrong. One of them is not breathing.'] },
  name: { right: ['Good. Never turn around.'], wrong: ['You should not have looked.'] },
  year: { yes: 'And they took the other one.', no: 'The camera says yes.' },
  heard: { yes: 'Then why did you press close that night?', no: 'The camera has sound, you know.' },
  where: { yes: 'Then you know nobody is repairing it.', no: 'Lift B. It is very dark down here.' },
  confess: { yes: 'Thank you. They only wanted you to say.', no: 'Okay. We try again tomorrow.' },
};
export function replyCopy(e) {
  if (e.key === 'count' && e.right && e.yes) return `Okay. And you. So ${MORE[e.n + 1]}.`;
  const x = TOLD[e.key], y = x.right ? x[e.right ? 'right' : 'wrong'] : null; let text = y ? y[((e.night || 1) - 1) % y.length] : x[e.yes ? 'yes' : 'no'];
  if (text.startsWith('She') && (e.about === 'rajan' || e.about === 'sim')) text = 'He heard you say that.'; return text;
}
const MORE = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
export const moreCopy = (e) => `And me. ${MORE[e.n + 2][0].toUpperCase()}${MORE[e.n + 2].slice(1)}.`;             // a child, learning to count. She has been in here since the top
export const trickCopy = { home: (e) => ({ title: 'Everybody came home.', line: 'Well done. You can rest your thumb.' }), still: () => ({ title: 'You are still in the lift.', line: '' }) };
export const underCopy = { cue: 'There is already a finger there. Hands off.', dark: 'Let go. That is not the button.' };
export const hushCopy = { cue: 'No floor here. Keep the button lit.', dark: 'Hold. Don’t let it go dark.' };
// It says whatever will get your thumb off the button.
const PLEAD = [
  ['Wait ah. Let go, let me in.', 'Your thumb must be tired.', 'You let go of us before.'],
  ['Hello? Why your light still on?', 'Let go. I only want to see.', 'I can wait. You cannot.'],
  ['It’s me. It’s only me.', 'Dark is better. Let go.', 'It did not hurt. Let go.'],
  ['We are all out here already.', 'Who do you think is inside?', 'Let go. It is your turn.'],
  ['One year I never sleep.', 'You are still holding. Now you hold.', 'Let go. Come down with us.'],
];
const PRESS = ['Hold the button! Quick!', 'The doors are opening! Hold!', 'Why you never hold for us?'];
export const pleadCopy = (e) => e.under ? PRESS[e.n % 3] : PLEAD[((e.night || 1) - 1) % PLEAD.length][e.n % 3];
export const overCopy = 'Don’t talk about it.';

// What you find on the way to your own door.
export const FOUND = [
  'On the notice board: “Lift B fell on 31 December. Our condolences.” Four photographs. You have just said good night to them.',
  'Somebody has slid a newspaper under your door. “Four die in HDB lift. Fifth resident took the other lift.”',
  'There is a letter with your name on it. They have watched the camera in Lift A. They want to know whose thumb that is.',
  'Your phone says 12.43. It said 12.43 when you left the house. It has been saying it for a year.',
];
export const LAST = {
  told: { title: 'You waited.', line: 'You said it, and nobody shouted. Mdm Goh gives you a bowl. It is still hot. Outside it is getting light, for the first time in a year.', next: 'The phone says 12.44. You are still outside the lift. So who went back up?' },
  some: { title: 'You said it.', line: 'They heard you. But not everybody is down here to hear it, and nobody leaves without the rest.', next: 'The phone says 12.43.' },
  hid: { title: 'You said no.', line: 'They look at you the way they looked at you that night, through the gap. Then they get back in the lift.', next: 'The phone says 12.43.' },
};
const AFTER = ['The block is empty now. Somebody still presses the button on the 19th floor.', 'There is a fifth photograph on the board. The glass is too dirty to see who.', 'Lift B is working again. Nobody repaired it.', 'Mr Rajan gave you two dollars for your trouble. In the light, it is the paper kind that people burn.', 'Upstairs somebody is rolling marbles. You live on the top floor.', 'You hear “Wait ah” from the fourth storey. Nobody lives there now.'];
export const afterCopy = (night) => AFTER[(night - 6 + AFTER.length * 9) % AFTER.length];

// What each of them lets slip, night by night. Two lines a night; nobody says the whole thing.
export const TOLD_BY = {
  goh: [
    ['I cooked porridge. My daughter finishes at one.', 'This wheel, I changed it myself. The old one broke that day.'],
    ['My daughter never pick up my calls. One year already.', 'She still leaves the light on for me. Why, ah?'],
    ['The porridge never gets cold. You notice or not?', 'I called you that night. You looked at me.'],
    ['My daughter put my photo beside the oranges.', 'I was not angry. I was only late.'],
    ['If you say sorry, say it loud. My ears full of water.', 'She is downstairs. She cannot see me. You tell her.'],
  ],
  rajan: [
    ['I need Block 46. This is 44.', 'I must deliver before one. Very urgent, they said.'],
    ['You know what is in the box? Lift parts.', 'There is no Block 46. They pulled it down.'],
    ['It says “Lift B, brake”. I was one hour late.', 'If I came earlier, the lift was fixed. If you waited, also.'],
    ['I still have to deliver. Nobody will sign.', 'My wife got the box back. It was not even bent.'],
    ['Tonight you sign for it. Please.', 'It is very light now. I think it was me inside.'],
  ],
  sim: [
    ['Painters coming at eight. I bring my plants down.', 'I used to repair these lifts, you know.'],
    ['Lift B, I checked it myself. I signed the paper.', 'I heard the rope. I thought, tomorrow then I tell them.'],
    ['Thirteenth floor. I counted, all the way down.', 'I told them, take this one, it is safe.'],
    ['This plant was on my grave. I took it back.', 'You pressed close. I signed the paper. Same finger.'],
    ['Nobody asked me either. I also never say.', 'You say it first. Then I say mine.'],
  ],
  nurul: [
    ['My friend is studying downstairs. Exam tomorrow.', 'I held the lift for three people today. Nobody ever says thanks.'],
    ['She waited until morning. Then the police came.', 'I held the door for them. The other lift, I mean.'],
    ['I said, never mind, we take the other one.', 'I was the one who said it. Not you. Me.'],
    ['When it fell, everybody held hands. Even Uncle.', 'The ice was still in the cup. They showed my mother.'],
    ['I saw your face when the doors shut. You were just tired.', 'I would have waited for you, you know.'],
  ],
};

// Said once, by the one who is safely inside, about the one you have just shut out.
export const SWAP = {
  goh: ['That one outside. That one was me.', 'Why you left me upstairs?'],
  rajan: ['You left the right one upstairs. Never mind.', 'He was carrying the real box.'],
  sim: ['He was the real one. I thought you knew.', 'Correct. Leave him there. I like it here.'],
  nurul: ['Aiyo. You kept the wrong one.', 'She still remembers her birthday. I don’t.'],
};
