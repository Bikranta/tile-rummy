import { describe, test, expect } from 'vitest';
import { placeTiles, takeTiles, NEW_SET } from './draft.js';
import { tile } from '../engine/testHelpers.js';

const r1 = tile('red', 1, 1);
const r2 = tile('red', 2, 2);
const r3 = tile('red', 3, 3);
const r4 = tile('red', 4, 4);
const b9 = tile('blue', 9, 5);
const o9 = tile('orange', 9, 6);
const k9 = tile('black', 9, 7);

describe('placeTiles', () => {
  test('adds a tile from your rack to the end of a set', () => {
    expect(placeTiles([[r1, r2, r3]], [r4], 0)).toEqual([[r1, r2, r3, r4]]);
  });

  test('starts a new set with several tiles at once', () => {
    expect(placeTiles([[r1, r2, r3]], [b9, o9, k9], NEW_SET)).toEqual([
      [r1, r2, r3],
      [b9, o9, k9],
    ]);
  });

  test('moves a tile from one set to another', () => {
    expect(placeTiles([[r1, r2, r3, r4], [b9]], [r4], 1)).toEqual([
      [r1, r2, r3],
      [b9, r4],
    ]);
  });

  test('drops a set that becomes empty, and still puts the tiles in the right set', () => {
    // b9 leaves set 0, which disappears; the old set 1 becomes set 0
    expect(placeTiles([[b9], [r1, r2, r3]], [b9], 1)).toEqual([
      [r1, r2, r3, b9],
    ]);
  });
});

describe('takeTiles', () => {
  test('takes a tile off the board', () => {
    expect(takeTiles([[r1, r2, r3, r4]], [4])).toEqual([[r1, r2, r3]]);
  });

  test('takes several tiles off at once, dropping sets that become empty', () => {
    expect(takeTiles([[r1, r2, r3, r4], [b9]], [4, 5])).toEqual([[r1, r2, r3]]);
  });

  test('never changes the original board (immutability)', () => {
    const board = [[r1, r2, r3, r4]];
    takeTiles(board, [4]);
    expect(board).toEqual([[r1, r2, r3, r4]]);
  });
});
