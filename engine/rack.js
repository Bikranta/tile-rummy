// rack.js — arranging the tiles in a player's rack.
// Sorting doesn't change the rules; it only helps a player see their options.

import { COLORS } from './tiles.js';
import { MAX_NUMBER } from './sets.js';

// Where a tile's color comes in the order red, blue, orange, black (0–3).
// Jokers have no color, so they come after all of them.
function colorRank(tile) {
  return tile.joker ? COLORS.length : COLORS.indexOf(tile.color);
}

// A tile's number (1–13). Jokers come after 13.
function numberRank(tile) {
  return tile.joker ? MAX_NUMBER + 1 : tile.number;
}

// "789" — by color first, then by number. Puts runs next to each other.
// Returns a NEW array: .sort() changes the array it's called on, so we copy first.
export function sortByColor(rack) {
  return [...rack].sort(
    (a, b) => colorRank(a) - colorRank(b) || numberRank(a) - numberRank(b),
  );
}

// "777" — by number first, then by color. Puts groups next to each other.
export function sortByNumber(rack) {
  return [...rack].sort(
    (a, b) => numberRank(a) - numberRank(b) || colorRank(a) - colorRank(b),
  );
}
