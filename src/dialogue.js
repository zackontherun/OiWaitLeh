// What four neighbours say at a quarter to one in the morning. Nobody here knows they are in a horror story.
// Mdm Goh is bringing porridge down for her daughter. Mr Rajan went to the wrong block first, and now nobody will sign. Uncle Sim is moving plants before the painters come.
// Nurul is taking supper to a friend who is studying at the void deck.
export const NAMES = { goh: 'Mdm Goh', rajan: 'Mr Rajan', sim: 'Uncle Sim', nurul: 'Nurul' };

// ---- calling from the landing. One line per person per ride, whoever, or whatever, is saying it. ----
export const CALL = {
  goh: { first: ['Wait ah.', 'Eh, hold for me.', 'Wait, wait. My wheel.', 'Lift! Wait ah.', 'Slowly close, ah.', 'Coming, coming.'], back: ['Wah, you again.'], back2: ['Third time already, ah.'] },
  rajan: { first: ['Hold the lift, please.', 'Sorry, one minute.', 'Hold, please.', 'Wait, I’m coming in.', 'One more, one more.', 'Boss, hold ah.'], back: ['Eh, same lift.', 'It’s me again.'], back2: ['Please. It’s heavy.'] },
  sim: { first: ['Hold ah. Hold.', 'Slowly, slowly. Coming.', 'Eh, wait for me.', 'Old man coming, ah.', 'Don’t close. Don’t close.', 'Wait, my plant.'], back: ['Aiyo. So many steps.', 'You left without me.'], back2: ['My plants also tired.'] },
  nurul: { first: ['Sorry, sorry! Wait!', 'Wait, I’m coming!', 'One second!', 'Hold it, hold it!', 'Eh, wait! Please!', 'Don’t close first!'], back: ['Okay. I ran.', 'Hi. Me again.'], back2: ['The ice is melting already.'] },
};

// ---- stepping in ----
export const BOARD = {
  goh: { first: ['Thank you ah.', 'Thank you. My knee, you know.', 'Late already, ah.', 'Thank you, thank you.'], back: ['Never mind. Exercise.', 'Next time wait a bit, ah.', 'Down is still okay.'] },
  rajan: { first: ['This is Block 44, right?', 'Thanks. This box is so heavy.', 'Which block is this, ah?', 'Thank you. Almost.'], back: ['It’s okay. Wrong floor anyway.', 'No signal on the stairs.', 'It’s okay, it’s okay.'] },
  sim: { first: ['Careful, the leaves.', 'One plant only. The rest tomorrow.', 'Thank you ah, young one.', 'Mind the pot.'], back: ['You didn’t see me. Never mind.', 'I rest at every floor.', 'Never mind. Slowly also can.'] },
  nurul: { first: ['Thank you, thank you.', 'Thanks. The drink’s still cold.', 'Phew. Okay.', 'Sorry. Thank you.'], back: ['It’s fine. The ice never melt.', 'Nobody else on the stairs.', 'It’s okay. I needed the steps.'] },
};

// ---- small talk while the lift goes down. Each line is said once in a sitting; after that, quiet. ----
export const SMALL = {
  goh: ['My daughter always forgets to eat.', 'This wheel, I changed it myself.', 'The other lift, still not repaired?', 'My daughter says don’t wait up. I still wait.', 'After rain, always so quiet.'],
  rajan: ['Upstairs nobody wants to sign.', 'They said deliver before one.', 'So heavy. I think it’s metal.', 'All the blocks look the same at night.'],
  sim: ['The whole corridor must be cleared, they said.', 'This plant is older than the lift.', 'Downstairs got morning sun.', 'My wife chose this one.'],
  nurul: ['My friend likes less sugar. I always forget.', 'Must reach her before the ice melts.', 'Is it always this slow?', 'My friend says nobody else is down there.'],
};
// From the second night on. They are only tired. Probably.
export const LATE = {
  goh: ['My legs so tired today. Don’t know why.', 'I locked the gate, right?', 'My daughter says I called just now. I never.', 'My photo is in the newspaper. Why, ah?'],
  rajan: ['This box was lighter just now.', 'I think I came here before.', 'Somebody already signed for this.', 'This block is not in my app any more.'],
  sim: ['My sandals wet. I never go out.', 'I thought I brought this down already.', 'The pot is warm. Funny.', 'Everybody on my floor moved out already.'],
  nurul: ['I keep drinking this. It’s still full.', 'My friend texted. She says I’m already downstairs.', 'My phone says 12.43. Just now also 12.43.', 'Why do all the doors have stickers?'],
};

// ---- after a landing where somebody else was standing. Nobody here will say what it was. You are not supposed to. ----
export const NEAR = {
  pontianak: {
    goh: ['You smell flowers? Don’t say.', 'Don’t look. Just press.', 'That one, never wait for her.'],
    rajan: ['Who is crying at this hour?', 'She had no slippers on.', 'I did not see anything. You also.'],
    sim: ['Got no frangipani tree here. They cut it.', 'Don’t turn your head.', 'My mother told me. Don’t answer.'],
    nurul: ['That’s not perfume.', 'Don’t point, okay?', 'Her feet. Did you see her feet?'],
  },
  tall: {
    goh: ['Don’t look up. Just don’t.', 'At night you don’t look up.', 'It heard the button.'],
    rajan: ['That was not a pillar.', 'How high is the ceiling here?', 'It was looking for the light.'],
    sim: ['Eyes down. Always eyes down.', 'Last time, this kind only stay in big trees.', 'Quick quick is better.'],
    nurul: ['Those were legs, right?', 'Can we not stop there again?', 'It only moved when you pressed.'],
  },
};
// ---- you left them upstairs last night, and they know it. No wave this time. ----
export const AGAIN = {
  goh: ['Last night you never wait, ah.', 'Tonight wait, can?'], rajan: ['You were here last night.', 'Same lift. Same you.'],
  sim: ['Last night I walked down.', 'You remember me or not?'], nurul: ['Um. Are you waiting this time?', 'You saw me last night. Right?'],
};
// ---- they have seen who is standing next to you, and they stop ----
export const BALK = { goh: ['Eh. That one is me.'], rajan: ['Who is that, inside?'], sim: ['No, no. You go first.'], nurul: ['I’ll take the stairs. It’s okay.'] };

// ---- what it says through the doors when you have shut them in its face ----
export const SHUT = {
  goh: ['You did it again.', 'Same as last time, ah.'], rajan: ['You always press so fast.', 'Sir, I know you can see me.'],
  sim: ['I can hear you inside.', 'Never mind. I know the way down.'], nurul: ['I said wait. I said it very loud.', 'You saw me. I know you saw me.'],
};
// ... and only when the one it looks like really is standing in there with you
export const SHUT_TWO = {
  goh: ['That one inside is not breathing. You check.'], rajan: ['Sir. That one inside is not me.', 'I was here first.'], sim: ['Ask him which floor he stays.'], nurul: ['Look at her feet.'],
};

// ---- just after the doors have closed on somebody with their own face. null is an answer too. ----
export const AFTER = {
  goh: ['So late, still got people.', 'She never wave back.', null, 'I thought I left the light on.', null],
  rajan: ['He can take the next one.', 'Same company, maybe.', null, 'He was holding it wrong.', null],
  sim: ['Nice cap.', 'That one also got plants.', null, 'He looks tired.', null],
  nurul: ['She looked cold.', 'I should call my mother.', null, 'She didn’t spill any.', null],
};

// ---- somebody inside asks you to wait. They are being polite. They may be right. ----
const ABOUT = { goh: { goh: 'that auntie', rajan: 'that man', sim: 'Uncle', nurul: 'that girl' }, rajan: { goh: 'Auntie', rajan: 'that man', sim: 'Uncle', nurul: 'the young lady' }, sim: { goh: 'Mdm Goh', rajan: 'the parcel man', sim: 'that uncle', nurul: 'that girl' }, nurul: { goh: 'Auntie', rajan: 'the parcel guy', sim: 'Uncle', nurul: 'that girl' } };
const Cap = (s) => s[0].toUpperCase() + s.slice(1);
export const SIGNAL = {
  goh: [(x) => `Eh, wait. ${Cap(x)} is coming.`, (x) => `Wait for ${x} lah.`, () => 'Got people. Wait, wait.'],
  rajan: [(x) => `Hold it. ${Cap(x)} is coming.`, (x) => `One more. Wait for ${x}.`, () => 'Can hold a bit more?'],
  sim: [(x) => `Wait ah. ${Cap(x)} is there.`, () => 'No hurry. Let them come.', (x) => `You see ${x}?`],
  nurul: [(x) => `Oh, wait. ${Cap(x)}’s coming.`, () => 'Can we wait? Someone’s there.', (x) => `Hold it for ${x}?`],
};
export const about = (speaker, who) => ABOUT[speaker][who];

// ---- Level 1 ----
export const OUT = {
  goh: ['Just nice. My daughter finishes soon.', 'Aiyo, reached already.', 'Mind the gap, ah. Slowly.'],
  rajan: ['Somebody down here must sign for this.', 'Thanks for waiting, ah.', 'Okay. Not so late today.'],
  sim: ['Here got sun in the morning.', 'Last plant already.', 'Eh, very cool down here.'],
  nurul: ['The drink’s still cold. Good night, ah.', 'Good night, everybody.', 'My friend fell asleep on her books.'],
};
export const HOLD = ['Come. I hold for you.', 'You also. Come.', 'Come, eat. Got extra.'];
export const MISSED = {                                         // the last one out, about somebody who is not there
  goh: { goh: ['Got one more, right?'], rajan: ['That parcel man, where?'], sim: ['Uncle Sim not down yet?'], nurul: ['That girl, how?'] },
  rajan: { goh: ['Auntie is still upstairs?'], rajan: ['One more, right?'], sim: ['Uncle can manage the stairs?'], nurul: ['Someone is still upstairs.'] },
  sim: { goh: ['Mdm Goh not coming?'], rajan: ['That man still got the box.'], sim: ['One more, right?'], nurul: ['That girl can run. She’ll come.'] },
  nurul: { goh: ['Shouldn’t we wait for Auntie?'], rajan: ['I’ll wait. He’s got that box.'], sim: ['Uncle’s still on the stairs?'], nurul: ['One more, right?'] },
};

// Somebody aboard mentions whoever is behind you. Once a night, and nobody explains it
export const FRIEND = [
  ['Your friend, which floor?', 'Your friend never press any button, ah?'],
  ['Ask her to stand properly. So near your neck.', 'She is still behind you. Same dress as yesterday.'],
  ['Why does she keep smelling your hair?', 'Tell your friend don’t stare at me, can?'],
  ['Don’t turn around. She thinks you cannot see her.', 'She is standing on tiptoe now. To see your face.'],
  ['She got in with you. She always gets in with you.', 'You never ask her name, all this while?'],
  ['Your friend is wet. The floor is all wet.', 'She is counting us. Under her breath.', 'She has her hand over your shoulder. Don’t move.', 'When you blink, she comes closer.'],
];
