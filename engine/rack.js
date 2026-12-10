// rack.js — arranging tiles: in a player's rack, and within a set on the table.
// Arranging doesn't change the rules; it only helps players see what's there.

import { COLORS } from './tiles.js';
import { MAX_NUMBER, isValidRun, isValidGroup } from './sets.js';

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

// The natural way to show a set on the table: a run in number order (each
// joker in the spot it stands for), a group in color order. A set that isn't
// valid yet (you're still building it) stays exactly as you placed it.
export function orderSet(set) {
  if (isValidRun(set)) {
    const realTiles = set.filter((tile) => !tile.joker);
    const jokers = set.filter((tile) => tile.joker); // a fresh list we may change

    // Which numbers does the run cover? Same as runPoints: start at the
    // smallest real number, but slide down if that would go past 13.
    const smallest = Math.min(...realTiles.map((tile) => tile.number));
    const highest = Math.min(MAX_NUMBER, smallest + (set.length - 1));
    const lowest = highest - (set.length - 1);

    const ordered = [];
    for (let n = lowest; n <= highest; n++) {
      const real = realTiles.find((tile) => tile.number === n);
      ordered.push(real ?? jokers.shift()); 
    }
    return ordered;
  }
  if (isValidGroup(set)) {
    return sortByColor(set);
  }
  return set;
}
