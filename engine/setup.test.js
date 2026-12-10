import { describe, test, expect } from 'vitest';
import { createTileBag } from './tiles.ts';
import { shuffle, deal, TILES_PER_RACK } from './setup.js';

describe('shuffle', () => {
  // --- Property tests: true no matter what order comes out ---

  test('keeps the same number of tiles', () => {
    const bag = createTileBag();
    expect(shuffle(bag).length).toBe(106);
  });

  test('keeps every tile (nothing lost or duplicated)', () => {
    const bag = createTileBag();
    const shuffled = shuffle(bag);
    const originalIds = bag.map((t) => t.id).sort((a, b) => a - b);
    const shuffledIds = shuffled.map((t) => t.id).sort((a, b) => a - b);
    expect(shuffledIds).toEqual(originalIds);
  });

  test('does not change the original bag', () => {
    const bag = createTileBag();
    const before = [...bag];
    shuffle(bag);
    expect(bag).toEqual(before);
  });

  test('actually changes the order', () => {
    // With real randomness, the chance of 106 tiles staying in the
    // exact same order is so tiny it will never happen in practice.
    const bag = createTileBag();
    expect(shuffle(bag)).not.toEqual(bag);
  });

  // --- Determinism test: a fake "random" makes the result predictable ---

  test('gives a predictable result with a fake random function', () => {
    const alwaysZero = () => 0;
    expect(shuffle(['a', 'b', 'c', 'd'], alwaysZero)).toEqual([
      'b',
      'c',
      'd',
      'a',
    ]);
  });
});

describe('deal', () => {
  test('gives each of 4 players a rack of 14 tiles', () => {
    const { racks } = deal(createTileBag(), 4);
    expect(racks.length).toBe(4);
    for (const rack of racks) {
      expect(rack.length).toBe(TILES_PER_RACK);
    }
  });

  test('leaves the rest in the pool (4 players: 106 - 56 = 50)', () => {
    const { pool } = deal(createTileBag(), 4);
    expect(pool.length).toBe(50);
  });

  test('works for 2 players (106 - 28 = 78 left in the pool)', () => {
    const { racks, pool } = deal(createTileBag(), 2);
    expect(racks.length).toBe(2);
    expect(pool.length).toBe(78);
  });

  test('every tile ends up in exactly one place', () => {
    const { racks, pool } = deal(createTileBag(), 3);
    const allIds = [...racks.flat(), ...pool].map((t) => t.id);
    expect(allIds.length).toBe(106);
    expect(new Set(allIds).size).toBe(106);
  });

  test('does not change the original bag', () => {
    const bag = createTileBag();
    deal(bag, 4);
    expect(bag.length).toBe(106);
  });
});
