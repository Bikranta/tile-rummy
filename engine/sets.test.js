import { describe, test, expect } from 'vitest';
import { isValidRun, isValidGroup, isValidSet, isValidBoard } from './sets.js';

// Helper: makes a tile quickly, so tests are easy to read.
// tile('red', 6) → { id: 0, color: 'red', number: 6 }
// (The id doesn't matter for these rules, so every tile just gets 0.)
function tile(color, number) {
  return { id: 0, color: color, number: number };
}
function joker() {
  return { id: 104, joker: true };
}

describe('isValidRun', () => {
  test('accepts three consecutive tiles of the same color', () => {
    const run = [tile('red', 6), tile('red', 7), tile('red', 8)];
    expect(isValidRun(run)).toBe(true);
  });
  test('rejects runs shorter than 3 tiles', () => {
    const run = [tile('red', 6), tile('red', 7)];
    expect(isValidRun(run)).toBe(false);
  });
  test('rejects runs with mixed colors', () => {
    const run = [tile('red', 6), tile('blue', 7), tile('red', 8)];
    expect(isValidRun(run)).toBe(false);
  });
  test('valid run with different order', () => {
    const run = [tile('red', 8), tile('red', 7), tile('red', 6)];
    expect(isValidRun(run)).toBe(true);
  });
  test('rejects runs where 13 does not wrap to 1', () => {
    const run = [tile('red', 12), tile('red', 13), tile('red', 1)];
    expect(isValidRun(run)).toBe(false);
  });
  test('rejects runs with duplicate numbers', () => {
    const run = [
      tile('red', 6),
      tile('red', 6),
      tile('red', 7),
      tile('red', 8),
    ];
    expect(isValidRun(run)).toBe(false);
  });
});

describe('isValidGroup', () => {
  test('accepts three tiles of the same number and different colors', () => {
    const group = [tile('red', 7), tile('blue', 7), tile('orange', 7)];
    expect(isValidGroup(group)).toBe(true);
  });
  test('rejects groups shorter than 3 tiles', () => {
    const group = [tile('red', 7), tile('blue', 7)];
    expect(isValidGroup(group)).toBe(false);
  });
  test('rejects groups with different numbers', () => {
    const group = [tile('red', 7), tile('blue', 7), tile('orange', 8)];
    expect(isValidGroup(group)).toBe(false);
  });
  test('rejects groups with duplicate colors', () => {
    const group = [tile('red', 7), tile('red', 7), tile('orange', 7)];
    expect(isValidGroup(group)).toBe(false);
  });
  test('accepts a valid group with 4 tiles', () => {
    const group = [
      tile('red', 7),
      tile('blue', 7),
      tile('orange', 7),
      tile('black', 7),
    ];
    expect(isValidGroup(group)).toBe(true);
  });
  test('rejects a group with 5 tiles', () => {
    const group = [
      tile('red', 7),
      tile('blue', 7),
      tile('orange', 7),
      tile('black', 7),
      tile('red', 7),
    ];
    expect(isValidGroup(group)).toBe(false);
  });
});

describe('isValidRun with jokers', () => {
  test('accepts a run with a joker in the middle', () => {
    const run = [tile('red', 6), joker(), tile('red', 8)];
    expect(isValidRun(run)).toBe(true);
  });
  test('accepts a run with a joker at the start', () => {
    const run = [joker(), tile('red', 7), tile('red', 8)];
    expect(isValidRun(run)).toBe(true);
  });
  test('accepts a run with two separate gaps filled by jokers', () => {
    const run = [
      tile('red', 3),
      joker(),
      tile('red', 5),
      joker(),
      tile('red', 7),
    ];
    expect(isValidRun(run)).toBe(true);
  });
  test('accepts a run with a joker at the end', () => {
    const run = [tile('red', 6), tile('red', 7), joker()];
    expect(isValidRun(run)).toBe(true);
  });
  test('accepts with two jokers fill a 2-tile gap', () => {
    const run = [tile('red', 6), joker(), joker(), tile('red', 9)];
    expect(isValidRun(run)).toBe(true);
  });
  test('accepts a run with mostly jokers', () => {
    const run = [joker(), joker(), tile('red', 5)];
    expect(isValidRun(run)).toBe(true);
  });
  test('rejects the bigger gaps in a run', () => {
    const run = [tile('red', 6), joker(), joker(), tile('red', 10)];
    expect(isValidRun(run)).toBe(false);
  });
  test('rejects a run with more missing spots than jokers', () => {
    const run = [tile('red', 6), joker(), tile('red', 9)];
    expect(isValidRun(run)).toBe(false);
  });
  test('accepts a joker below 12-13 when nothing fits above', () => {
    const run = [tile('red', 12), tile('red', 13), joker()];
    expect(isValidRun(run)).toBe(true);
  });
  test('rejects a run with a joker and number with wrong color', () => {
    const run = [tile('red', 6), joker(), tile('blue', 8)];
    expect(isValidRun(run)).toBe(false);
  });
  // Guards against forgetting the duplicate check: the gap formula alone
  // gives missing = -1 here, which would wrongly look valid.
  test('rejects a run with duplicate real numbers even with a joker', () => {
    const run = [tile('red', 6), tile('red', 6), joker()];
    expect(isValidRun(run)).toBe(false);
  });
  test('rejects a run shorter than 3 tiles even with a joker', () => {
    const run = [tile('red', 6), joker()];
    expect(isValidRun(run)).toBe(false);
  });
  test('rejects a run with all 13 numbers and a joker', () => {
    const run = [];
    for (let n = 1; n <= 13; n++) {
      run.push(tile('red', n));
    }
    run.push(joker());
    expect(isValidRun(run)).toBe(false);
  });
});

describe('isValidGroup with jokers', () => {
  test('accepts mostly jokers in a group', () => {
    const group = [joker(), joker(), tile('red', 5)];
    expect(isValidGroup(group)).toBe(true);
  });
  test('rejects a group with a joker and same number and color', () => {
    const group = [tile('red', 6), joker(), tile('red', 6)];
    expect(isValidGroup(group)).toBe(false);
  });
  test('rejects a short group even with jokers', () => {
    const group = [tile('red', 6), joker()];
    expect(isValidGroup(group)).toBe(false);
  });
  // All 4 colors are taken, so there's no color left for the joker.
  test('rejects a 5-tile group even with a joker', () => {
    const group = [
      tile('red', 7),
      tile('blue', 7),
      tile('black', 7),
      tile('orange', 7),
      joker(),
    ];
    expect(isValidGroup(group)).toBe(false);
  });
});

describe('isValidSet', () => {
  test('accepts a run', () => {
    const run = [tile('red', 6), tile('red', 7), tile('red', 8)];
    expect(isValidSet(run)).toBe(true);
  });
  test('accepts a group', () => {
    const group = [tile('red', 7), tile('blue', 7), tile('orange', 7)];
    expect(isValidSet(group)).toBe(true);
  });
  test('rejects a non-set', () => {
    const notASet = [tile('red', 6), tile('blue', 7), tile('black', 8)];
    expect(isValidSet(notASet)).toBe(false);
  });
  test('accepts a run with jokers', () => {
    const run = [tile('red', 7), tile('red', 8), joker()];
    expect(isValidSet(run)).toBe(true);
  });
  test('accepts a group with jokers', () => {
    const group = [tile('red', 7), tile('blue', 7), joker()];
    expect(isValidSet(group)).toBe(true);
  });
});
describe('isValidBoard', () => {
  const board = [
    [tile('red', 6), tile('red', 7), tile('red', 8)],
    [tile('red', 7), tile('blue', 7), tile('orange', 7)],
  ];

  test('accepts empty board', () => {
    expect(isValidBoard([])).toBe(true);
  });
  test('accepts a valid board with a valid run', () => {
    const board = [[tile('red', 6), tile('red', 7), tile('red', 8)]];
    expect(isValidBoard(board)).toBe(true);
  });
  test('accepts a valid board with a valid run and a valid group', () => {
    const board = [
      [tile('red', 6), tile('red', 7), tile('red', 8)],
      [tile('red', 7), tile('blue', 7), tile('orange', 7)],
    ];
    expect(isValidBoard(board)).toBe(true);
  });
  test('rejects a board with an valid run and invalid set', () => {
    const board = [
      [tile('red', 6), tile('red', 7), tile('red', 8)],
      [tile('red', 7), tile('blue', 7), tile('blue', 7)],
    ];
    expect(isValidBoard(board)).toBe(false);
  });
  test('rejects a board with a valid group and two tile set', () => {
    const board = [
      [tile('red', 6), tile('blue', 6), tile('orange', 6)],
      [tile('red', 7), tile('blue', 7)],
    ];
    expect(isValidBoard(board)).toBe(false);
  });
});
