// sets.js — rules for what counts as a valid set on the table.
// A "set" is either a RUN (same color, consecutive numbers)
// or a GROUP (same number, different colors).

export const MIN_SET_SIZE = 3;

// Is this array of tiles a valid run?
// Rules (no jokers yet):
//   - at least MIN_SET_SIZE tiles
//   - all the same color
//   - consecutive numbers with no gaps or duplicates (13 does NOT wrap to 1)
//   - the order the tiles are given in does not matter
export function isValidRun(tiles) {
  if (tiles.length < MIN_SET_SIZE) {
    return false;
  }

  const color = tiles[0].color;
  for (const tile of tiles) {
    if (tile.color !== color) {
      return false;
    }
  }

  const numbers = tiles.map((tile) => tile.number);
  numbers.sort((a, b) => a - b);
  for (let i = 0; i < numbers.length - 1; i++) {
    if (numbers[i] + 1 !== numbers[i + 1]) {
      return false;
    }
  }

  return true;
}

// Is this array of tiles a valid group?
// Rules (no jokers yet):
//   - at least MIN_SET_SIZE tiles
//   - all the same number
//   - all different colors (no duplicates)
//   - the order the tiles are given in does not matter
export function isValidGroup(tiles) {
  if (tiles.length < MIN_SET_SIZE) {
    return false;
  }
  const number = tiles[0].number;
  const colors = new Set();
  for (const tile of tiles) {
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
