import { describe, test, expect } from 'vitest';
import { setPoints, meetsInitialMeld } from './points.js';
import { tile, joker } from './testHelpers.js';

// Expected values worked out by hand using the "highest value" rule for jokers.
describe('setPoints', () => {
  test('adds up a plain run', () => {
    const run = [tile('red', 10), tile('red', 11), tile('red', 12)];
    expect(setPoints(run)).toBe(33);
  });

  test('adds up a plain group', () => {
    const group = [
      tile('red', 7),
      tile('blue', 7),
      tile('black', 7),
      tile('orange', 7),
    ];
    expect(setPoints(group)).toBe(28);
  });

  test('counts a joker filling a gap as the missing number', () => {
    const run = [tile('red', 5), joker(), tile('red', 7)];
    expect(setPoints(run)).toBe(18); // 5 + 6 + 7
  });

  test('puts a spare joker below when there is no room above 13', () => {
    const run = [joker(), tile('red', 12), tile('red', 13)];
    expect(setPoints(run)).toBe(36); // 11 + 12 + 13
  });

  test('puts a spare joker at the top of a run', () => {
    const run = [tile('red', 1), tile('red', 2), joker()];
    expect(setPoints(run)).toBe(6); // 1 + 2 + 3
  });

  test('counts a joker in a group as the group number', () => {
    const group = [tile('red', 10), tile('blue', 10), joker()];
    expect(setPoints(group)).toBe(30);
  });

  test('picks the higher-scoring reading when a set could be a run or a group', () => {
    const set = [joker(), joker(), tile('red', 13)];
    expect(setPoints(set)).toBe(39); // group of 13s (39) beats run 11-12-13 (36)
  });

  test('gives 0 points for an invalid set', () => {
    const notASet = [tile('red', 1), tile('blue', 5), tile('black', 9)];
    expect(setPoints(notASet)).toBe(0);
  });
});

describe('meetsInitialMeld', () => {
  test('accepts one set worth more than 30', () => {
    const sets = [[tile('red', 10), tile('red', 11), tile('red', 12)]];
    expect(meetsInitialMeld(sets)).toBe(true); // 33
  });

  test('rejects sets worth less than 30', () => {
    const sets = [[tile('red', 1), tile('red', 2), tile('red', 3)]];
    expect(meetsInitialMeld(sets)).toBe(false); // 6
  });

  test('adds up several sets, and exactly 30 is enough', () => {
    const sets = [
      [tile('red', 1), tile('red', 2), tile('red', 3)], // 6
      [tile('blue', 8), tile('black', 8), tile('orange', 8)], // 24
    ];
    expect(meetsInitialMeld(sets)).toBe(true); // 30
  });

  test('uses the highest joker value to reach 30', () => {
    const sets = [[joker(), tile('red', 9), tile('red', 10)]];
    expect(meetsInitialMeld(sets)).toBe(true); // 9 + 10 + 11 = 30 (not 8 + 9 + 10 = 27)
  });

  test('rejects playing nothing', () => {
    expect(meetsInitialMeld([])).toBe(false);
  });
});
