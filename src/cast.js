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
