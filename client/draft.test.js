import { describe, test, expect } from 'vitest';
import { placeTile, takeTile, NEW_SET } from './draft.js';
import { tile } from '../engine/testHelpers.js';

const r1 = tile('red', 1, 1);
const r2 = tile('red', 2, 2);
const r3 = tile('red', 3, 3);
const r4 = tile('red', 4, 4);
const b9 = tile('blue', 9, 5);

describe('placeTile', () => {
  test('adds a tile from your rack to the end of a set', () => {
    expect(placeTile([[r1, r2, r3]], r4, 0)).toEqual([[r1, r2, r3, r4]]);
  });

  test('starts a new set', () => {
    expect(placeTile([[r1, r2, r3]], b9, NEW_SET)).toEqual([
      [r1, r2, r3],
      [b9],
    ]);
  });

  test('moves a tile from one set to another', () => {
    expect(placeTile([[r1, r2, r3, r4], [b9]], r4, 1)).toEqual([
      [r1, r2, r3],
      [b9, r4],
    ]);
  });

  test('drops a set that becomes empty, and still puts the tile in the right set', () => {
    // b9 leaves set 0, which disappears; the old set 1 becomes set 0
    expect(placeTile([[b9], [r1, r2, r3]], b9, 1)).toEqual([[r1, r2, r3, b9]]);
  });
});

describe('takeTile', () => {
  test('takes a tile off the board', () => {
    expect(takeTile([[r1, r2, r3, r4]], 4)).toEqual([[r1, r2, r3]]);
  });

  test('drops a set that becomes empty', () => {
    expect(takeTile([[r1, r2, r3], [b9]], 5)).toEqual([[r1, r2, r3]]);
  });

  test('never changes the original board (immutability)', () => {
    const board = [[r1, r2, r3, r4]];
    takeTile(board, 4);
    expect(board).toEqual([[r1, r2, r3, r4]]);
  });
});
