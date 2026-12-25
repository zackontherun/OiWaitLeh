// Who is standing where tonight. The lift has four places, and a place keeps its walk, its things and its corner of the cabin
// (goh: the trolley with the red wheel; rajan: the long box; sim: the plant; nurul: the iced drink). The person who fills it changes by night:
// four who fell with Lift B, and four who are still alive, know why, and have each kept something that was found in it.
export const SEATS = ['goh', 'rajan', 'sim', 'nurul'];
export const LIVING = { goh: 'devi', rajan: 'jun', sim: 'tan', nurul: 'yati' };
const NEW = { 1: [], 2: ['goh', 'sim'], 3: ['rajan', 'nurul'], 4: SEATS, 5: [] };                  // on the anniversary, only the dead
const LATER = [['goh', 'nurul'], ['rajan', 'sim'], ['goh', 'rajan'], ['sim', 'nurul'], ['rajan'], ['goh', 'sim', 'nurul'], ['goh', 'sim'], ['rajan', 'nurul']];
export function castFor(night) { const on = NEW[night] || LATER[(night - 6) % LATER.length]; return Object.fromEntries(SEATS.map((w) => [w, on.includes(w) ? LIVING[w] : w])); }
let tonight = castFor(1);
export const setNight = (night) => (tonight = castFor(Math.max(1, night || 1)));
export const person = (seat) => tonight[seat] || seat;

// ---- the rules of the lift. One new one a night, posted before the doors open, and always true ---------------------------------------
//   list      only tonight's four. Somebody else you know may ask       thirteen  nobody gets in at the 13th storey
//   red       a red button works backwards                              unit      nobody here knows your unit number. If they say it, shut
const RULES = { 1: [], 2: ['list'], 3: ['thirteen'], 4: ['red'], 5: ['unit'] }, MIXED = [['list', 'thirteen'], ['red', 'unit'], ['thirteen', 'unit'], ['list', 'red'], ['unit', 'list'], ['thirteen', 'red']];
export const rulesFor = (night) => RULES[night] || MIXED[(night - 6) % MIXED.length];
// the one who is not on the list: whoever else that place belongs to. Only one a night, so that only one more has to be kept in memory
export function guestFor(night) { if (!rulesFor(night).includes('list')) return null; const seat = night === 2 ? 'goh' : SEATS[(night * 3) % 4], now = castFor(night)[seat]; return { seat, person: now === seat ? LIVING[seat] : seat }; }
// whose face somebody has. A place takes tonight's face, but whoever is not on the list (`as`) brings their own: the photographs on the notice are the only way to tell
export const faceOf = (seats, who, as = null) => as || seats[who] || who;
export const seatOf = (who) => SEATS.find((w) => w === who || LIVING[w] === who) || 'goh';
