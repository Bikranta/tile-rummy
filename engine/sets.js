// sets.js — rules for what counts as a valid set on the table.
// A "set" is either a RUN (same color, consecutive numbers)
// or a GROUP (same number, different colors).

import { COLORS } from './tiles.ts';

export const MIN_SET_SIZE = 3;
export const MAX_NUMBER = 13; // highest number on a tile

// Is this array of tiles a valid run?
// Rules:
//   - at least MIN_SET_SIZE tiles (jokers count toward this)
//   - at most MAX_NUMBER tiles (a run can't go past 1..13)
//   - all real tiles the same color
//   - no duplicate numbers among the real tiles
//   - jokers can fill any gaps; spare jokers extend the ends
//   - the order the tiles are given in does not matter
export function isValidRun(tiles) {
  // Jokers have no color or number, so set them aside and check the real tiles.
  const jokers = tiles.filter((tile) => tile.joker);
  const realTiles = tiles.filter((tile) => !tile.joker);

  if (tiles.length < MIN_SET_SIZE) {
    return false;
  }

  // A run can't be longer than 1..13, even if jokers would fill it out.
  if (tiles.length > MAX_NUMBER) {
    return false;
  }

  const color = realTiles[0].color;
  for (const tile of realTiles) {
    if (tile.color !== color) {
      return false;
    }
  }

  const numbers = realTiles.map((tile) => tile.number);
  numbers.sort((a, b) => a - b);

  // Gaps are OK (jokers may fill them), but duplicates never are.
  // This must come before the gap math, which can't detect duplicates.
  for (let i = 0; i < numbers.length - 1; i++) {
    if (numbers[i] === numbers[i + 1]) {
      return false;
    }
  }

  // How many spots between the smallest and largest real tile are empty?
  // Jokers must fill them; any spare jokers extend the ends of the run.
  const smallest = numbers[0];
  const largest = numbers[numbers.length - 1];
  const span = largest - smallest + 1;
  const missing = span - numbers.length;
  return missing <= jokers.length;
}

// Is this array of tiles a valid group?
// Rules:
//   - at least MIN_SET_SIZE tiles (jokers count toward this)
//   - at most one tile per color, so no more than COLORS.length tiles
//   - all real tiles the same number
//   - all real tiles different colors (no duplicates)
//   - jokers need no checks: each one becomes a missing color
//   - the order the tiles are given in does not matter
export function isValidGroup(tiles) {
  // Jokers have no color or number, so only the real tiles are checked.
  const realTiles = tiles.filter((tile) => !tile.joker);

  if (tiles.length < MIN_SET_SIZE) {
    return false;
  }

  // Without jokers, a 5th tile always repeats a color. With jokers it
  // might not, so the limit must be checked explicitly.
  if (tiles.length > COLORS.length) {
    return false;
  }

  const number = realTiles[0].number;
  const colors = new Set();

  for (const tile of realTiles) {
    if (tile.number !== number) {
      return false;
    }
    if (colors.has(tile.color)) {
      return false;
    }
    colors.add(tile.color);
  }

  return true;
}

// A valid set is either a run or a group (jokers allowed in both).
export function isValidSet(tiles) {
  return isValidRun(tiles) || isValidGroup(tiles);
}

// Is every set on the board valid? (An empty board is valid.)
export function isValidBoard(board) {
  return board.every((set) => isValidSet(set));
}
