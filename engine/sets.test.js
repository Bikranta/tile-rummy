import { describe, test, expect } from 'vitest';
import { isValidRun, isValidGroup } from './sets.js';

// Helper: makes a tile quickly, so tests are easy to read.
// tile('red', 6) → { id: 0, color: 'red', number: 6 }
// (The id doesn't matter for these rules, so every tile just gets 0.)
function tile(color, number) {
  return { id: 0, color: color, number: number };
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
