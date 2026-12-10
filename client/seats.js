// seats.js — where each player sits around the table, as seen on YOUR screen.
// You are always at the bottom ('south'), and play goes clockwise,
// so the player after you sits on your left ('west').

// Your seat number. (Solo games: always 0. In Phase 3 each phone gets its own.)
export const ME = 0;

// The sides used for each number of players, in turn order starting with you.
const SIDES = {
  2: ['south', 'north'],
  3: ['south', 'west', 'east'],
  4: ['south', 'west', 'north', 'east'],
};

// Which side does `seat` sit on, for the player in seat `me`?
export function sideOf(seat, me, playerCount) {
  // How many turns after you does this seat play? Wraps around the table with %.
  const turnsAfterMe = (seat - me + playerCount) % playerCount;
  return SIDES[playerCount][turnsAfterMe];
}
