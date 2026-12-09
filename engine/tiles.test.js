// Tests for tiles.js
// Vitest automatically finds and runs any file ending in .test.js

import { describe, test, expect } from 'vitest';
import { createTileBag, COLORS } from './tiles.js';

describe('createTileBag', () => {
  test('makes 106 tiles in total', () => {
    const bag = createTileBag();
    expect(bag.length).toBe(106);
  });

  test('includes exactly 2 jokers', () => {
    const bag = createTileBag();
    const jokers = bag.filter((tile) => tile.joker === true);
    expect(jokers.length).toBe(2);
  });

  test('has exactly two copies of every color and number', () => {
    const bag = createTileBag();
    for (const color of COLORS) {
      for (let number = 1; number <= 13; number++) {
        const matches = bag.filter(
          (tile) => tile.color === color && tile.number === number,
        );
        expect(matches.length).toBe(2);
      }
    }
  });

  test('gives every tile a different id', () => {
    const bag = createTileBag();
    const ids = bag.map((tile) => tile.id);
    const uniqueIds = new Set(ids); // a Set throws away duplicates
    expect(uniqueIds.size).toBe(106);
  });
});
