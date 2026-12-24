// The four who are still alive. Each of them did one small thing that night, or did not do it, and each has kept something out of Lift B.
//   Mrs Devi, 5th storey: heard them shouting and switched off her light.   Has Mdm Goh's trolley.
//   Wei Jun, 11th storey: jammed Lift B's door for fun that afternoon.      Has Mr Rajan's box.
//   Mr Tan, 8th storey: his taxi was downstairs, booked by Uncle Sim. He waited four minutes, then drove off.   Has the plant.
//   Kak Yati, 2nd storey: Nurul's mother. She rang and rang, and Nurul ran.   Has the drink. The ice is still in it.
import { NAMES, CALL, BOARD, SMALL, LATE, NEAR, AGAIN, BALK, SHUT, AFTER, SIGNAL, OUT } from './dialogue.js';
import { TOLD_BY, SWAP } from './story.js';
const add = (table, x) => Object.assign(table, x);
add(NAMES, { devi: 'Mrs Devi', jun: 'Wei Jun', tan: 'Mr Tan', yati: 'Kak Yati' });
export const SHE = { goh: 1, nurul: 1, devi: 1, yati: 1 };
add(CALL, {
  devi: { first: ['One minute! Hold it.', 'Wait, wait. I’m here.', 'Hold the door, please.', 'Don’t shut it on me.', 'Excuse me! Lift!', 'I am coming. Hold it there.'], back: ['You could have waited.'], back2: ['I am not walking again.'] },
  jun: { first: ['Bro, hold the lift!', 'Wait, wait, wait.', 'Eh eh eh, hold!', 'Hold for me, bro.', 'One sec, one sec!', 'Don’t close, bro!'], back: ['Bro. Seriously?'], back2: ['Okay, now it’s not funny.'] },
  tan: { first: ['Eh, boss! One more!', 'Hold ah, boss.', 'Boss, wait for one old driver.', 'Eh, still got space?', 'Going down? Wait, wait.', 'Same way, boss! Hold.'], back: ['Boss, you drive off so fast.'], back2: ['Okay. I deserve that.'] },
  yati: { first: ['Dik! Tunggu! Wait!', 'Please, wait for me!', 'Dik, hold the door!', 'Kejap! One minute!', 'Don’t close, don’t close!', 'I’m running, wait!'], back: ['I can still run, you know.'], back2: ['I will not stop running.'] },
});
add(BOARD, {
  devi: { first: ['Thank you. This wheel is terrible.', 'Very kind of you.'], back: ['Five storeys. In the dark.'] },
  jun: { first: ['Thanks ah. This thing damn heavy.', 'Nice one, thanks.'], back: ['Stairs smell weird, bro.'] },
  tan: { first: ['Thank you, boss. My cab is downstairs.', 'Okay, okay. Can go.'], back: ['Meter still running, you know.'] },
  yati: { first: ['Terima kasih, dik.', 'Thank you. She doesn’t like it melted.'], back: ['Somebody was running beside me.'] },
});
add(SMALL, {
  devi: ['This trolley is not mine. They told me to keep it.', 'I am a light sleeper.', 'Do you ever hear shouting here?', 'My unit faces the lift. Unfortunately.'],
  jun: ['Found this box in the lift. Nobody claimed it.', 'It’s addressed to somebody dead, bro.', 'I used to play in this lift last time.', 'Does this door always close so slow?'],
  tan: ['Night shift. Nobody books from this block now.', 'The uncle left this plant in my cab. I think.', 'I never wait more than four minutes.', 'You going airport?'],
  yati: ['I’m bringing this down to my daughter.', 'I called her eleven times that night.', 'The ice, one year already. Look.', 'She is always running, that girl.'],
});
add(LATE, {
  devi: ['The trolley moved by itself just now.', 'I have started sleeping with the light on.', 'Somebody is standing in your corner. Never mind.'],
  jun: ['The box knocked. From inside.', 'I didn’t press anything, I swear.', 'Bro, who’s that behind you?'],
  tan: ['Got a passenger in my back seat. Never pay, never go.', 'The plant grows toward the lift. Not the window.', 'He still books my cab. 12.43.'],
  yati: ['She called me just now. From this lift.', 'You have the same shoes as somebody.', 'I can hear her drinking it.'],
});
add(TOLD_BY, {
  devi: [[], ['I heard people shouting “wait” that night.', 'I switched off my light. I thought, not my business.'], [], ['They shouted for eleven seconds. I counted. I was awake.', 'This is her trolley. I washed it. It is still wet.'], []],
  jun: [[], [], ['I stuck an ice-cream stick in Lift B’s door. For fun.', 'It opened and closed the whole afternoon. We were laughing.'], ['They said it was the brake. Maybe it was the brake.', 'The box is getting heavier, bro. You hold for a while.'], []],
  tan: [[], ['The uncle booked my cab. 12.45. Never came down.', 'I waited four minutes. Then I drove off.'], [], ['I heard the bang. I thought it was fireworks.', 'If I press horn one time, maybe he takes the stairs.'], []],
  yati: [[], [], ['I’m Nurul’s mother. You’ve seen her?', 'I told her, faster. I said, run.'], ['She said “Mak, somebody will hold the lift.”', 'I only want to know who was inside.'], []],
});
add(SWAP, {
  devi: ['The one outside switched her light on. I never did.', 'You kept the wrong one, dear.'], jun: ['Bro. The other one was me.', 'He’s gonna be so angry.'],
  tan: ['Boss, that one was the driver.', 'He waited. I never wait.'], yati: ['That one outside is still crying. I stopped long ago.', 'She was the one still crying.'],
});
add(NEAR.pontianak, { devi: ['I am switching off the light.', 'Do not answer her.'], jun: ['Bro. Bro. She got no feet.', 'I’m not filming that.'], tan: ['That one, I drove her once. Back seat, empty.', 'Never stop for that one.'], yati: ['Don’t say its name.', 'Look down, dik.'] });
add(NEAR.tall, { devi: ['It bends down to look into my window also.', 'Curtains closed. Always.'], jun: ['That’s not a pillar, right?', 'It went past the ceiling, bro.'], tan: ['I see that one at the junction. Three am.', 'Don’t look up.'], yati: ['Let go when it bends. Let go.', 'It only wants to see you.'] });
add(AGAIN, { devi: ['You shut it on me last night.'], jun: ['Bro, yesterday also you.'], tan: ['Last night you never wait, boss.'], yati: ['You left me also. Like her.'] });
add(BALK, { devi: ['That is me. In there.'], jun: ['Bro, that’s my face.'], tan: ['Never mind. I drive down.'], yati: ['No. That one is not her mother.'] });
add(SHUT, {
  devi: ['I will switch off the light. Then you’ll see.', 'I can hear you breathing in there.'], jun: ['Bro. Open. Open. Open.', 'I left something in the door.'],
  tan: ['Four minutes only. Then I come in.', 'Boss, you owe one fare.'], yati: ['Was it you? Was it you inside?', 'I will run down. I’m always faster.'],
});
add(AFTER, {
  devi: ['She had my curlers in.', null, 'I didn’t see anything. I never do.', null], jun: ['Good cosplay, bro.', null, 'He was laughing. I wasn’t.', null],
  tan: ['He can take a cab.', null, 'My cap. That one is my cap.', null], yati: ['She looked like my mother.', null, 'Her drink was all melted.', null],
});
add(SIGNAL, {
  devi: [(x) => `Wait. ${x[0].toUpperCase()}${x.slice(1)} is coming.`, () => 'Somebody is calling. This time we wait.'], jun: [(x) => `Bro, wait for ${x}.`, () => 'Hold, hold. Got people.'],
  tan: [(x) => `Boss, one more. ${x[0].toUpperCase()}${x.slice(1)}.`, () => 'Wait a while, boss.'], yati: [(x) => `Tunggu. ${x[0].toUpperCase()}${x.slice(1)} is running.`, () => 'Please. Always wait.'],
});
add(OUT, { devi: ['My light is off. I left it on.', 'Good night. Lock your gate.'], jun: ['Okay. Later, bro.', 'Hey. The box is gone.'], tan: ['My cab is still there. Engine still warm.', 'Okay, boss. Take care.'], yati: ['She’s not here yet. I’ll wait.', 'Good night, dik. Call your mother.'] });
export const HOMECOMING = {
  devi: { home: ['She went to sit under the brightest light.', 'She is telling somebody what she heard. At last.'], missed: ['Her light is off. She is standing behind the door.', 'Eleven seconds of shouting, then nothing.'] },
  jun: { home: ['He put the box down. It took him three tries.', 'He is reading the name on the box out loud.'], missed: ['Something is stuck in the door upstairs.', 'He stopped laughing at the eleventh floor.'] },
  tan: { home: ['His cab light is on. Somebody is in the back seat.', 'This time he switched off the engine and waited.'], missed: ['His meter is still running. It says one year.', 'A horn, downstairs. One time.'] },
  yati: { home: ['She has two straws. She is keeping one.', 'Somebody has already drunk half. She is smiling.'], missed: ['She is running. She has not reached a floor yet.', 'Her phone rings on the stairs. The screen says Nurul.'] },
};
export const ONE_MISSING = { devi: 'One window on the fifth floor goes dark.', jun: 'Upstairs a lift door closes, and opens, and closes.', tan: 'The taxi at the porch has nobody in the front.', yati: 'Somebody small is standing at the lift, holding out her hand for a drink.' };
export const ONE_HOME = { devi: 'Mrs Devi stands by the lift and listens.', jun: 'Wei Jun keeps one foot in the lift door, and does not say why.', tan: 'Mr Tan keeps the back door of his cab open.', yati: 'Kak Yati puts the drink on the stone table, and pulls out the other stool.' };
// anybody new, spoken of by anybody
export const CALLED = { goh: 'Auntie', rajan: 'the parcel man', sim: 'Uncle Sim', nurul: 'that girl', devi: 'Mrs Devi', jun: 'that boy', tan: 'the taxi uncle', yati: 'Kak Yati' };
export const missedLine = { goh: 'Got one more, right?', rajan: 'One more, right?', sim: 'One more, right?', nurul: 'Shouldn’t we wait?', devi: 'Somebody was shouting. We should wait.', jun: 'Bro, one more, right?', tan: 'One more passenger, boss.', yati: 'Somebody is still running.' };
