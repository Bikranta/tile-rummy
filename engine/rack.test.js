import { describe, test, expect } from 'vitest';
import { sortByColor, sortByNumber, orderSet } from './rack.js';
import { tile, joker } from './testHelpers.js';

// Color order is the same as COLORS: red, blue, orange, black.
const r2 = tile('red', 2, 1);
const r5 = tile('red', 5, 2);
const r7 = tile('red', 7, 3);
const r9 = tile('red', 9, 4);
const b3 = tile('blue', 3, 5);
const b7 = tile('blue', 7, 6);
const o7 = tile('orange', 7, 7);
const k1 = tile('black', 1, 8);
const j = joker(104);

describe('sortByColor (789: helps you spot runs)', () => {
  test('groups tiles by color, then puts each color in number order', () => {
    expect(sortByColor([b3, r5, k1, r2])).toEqual([r2, r5, b3, k1]);
  });

  test('puts jokers last', () => {
    expect(sortByColor([j, b3, r2])).toEqual([r2, b3, j]);
  });
});

describe('sortByNumber (777: helps you spot groups)', () => {
  test('orders tiles by number, then by color for equal numbers', () => {
    expect(sortByNumber([r9, o7, b7, r7])).toEqual([r7, b7, o7, r9]);
  });

  test('puts jokers last', () => {
    expect(sortByNumber([j, r9, k1])).toEqual([k1, r9, j]);
  });
});

describe('both sorts', () => {
  test('never change the original rack (immutability)', () => {
    const rack = [b3, r5, j, k1, r2];
    const before = [...rack];
    sortByColor(rack);
    sortByNumber(rack);
    expect(rack).toEqual(before);
  });

  test('handle an empty rack', () => {
    expect(sortByColor([])).toEqual([]);
    expect(sortByNumber([])).toEqual([]);
  });
});

describe('orderSet (how a set is shown on the table)', () => {
  const k7 = tile('black', 7, 20);
  const r10 = tile('red', 10, 21);
  const r11 = tile('red', 11, 22);
  const r12 = tile('red', 12, 23);
  const r13 = tile('red', 13, 24);

  test('shows a run in number order, wherever the tiles were added', () => {
    expect(orderSet([r10, r11, r12, r9])).toEqual([r9, r10, r11, r12]);
  });

  test('shows a joker in the gap it fills', () => {
    expect(orderSet([r5, r7, j])).toEqual([r5, j, r7]);
  });

  test('shows a spare joker below 12-13, since nothing goes above 13', () => {
    expect(orderSet([r12, r13, j])).toEqual([j, r12, r13]);
  });

  test('shows a group in color order (red, blue, orange, black), jokers last', () => {
    expect(orderSet([k7, j, b7, r7])).toEqual([r7, b7, k7, j]);
  });

  test('leaves an unfinished set exactly as placed', () => {
    expect(orderSet([r9, b3])).toEqual([r9, b3]);
  });
});
