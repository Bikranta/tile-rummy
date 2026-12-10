import { describe, test, expect } from 'vitest';
import { syncSlots, fillSlots, moveTile, SLOTS_PER_ROW } from './slots.js';
import { tile } from '../engine/testHelpers.js';

const r5 = tile('red', 5, 1);
const b7 = tile('blue', 7, 2);
const k9 = tile('black', 9, 3);
const o2 = tile('orange', 2, 4);

// A rack of 2 rows starts as 20 empty slots; `_` makes the tests easier to read.
const _ = null;
const emptyRack = Array(SLOTS_PER_ROW * 2).fill(_);

// Builds a 20-slot rack from the first few slots, e.g. withSlots(1, _, 2).
function withSlots(...first) {
  return [...first, ...emptyRack.slice(first.length)];
}

describe('syncSlots', () => {
  test('a fresh rack fills the first slots in the order of the game', () => {
    expect(syncSlots([r5, b7, k9], [])).toEqual(withSlots(1, 2, 3));
  });

  test('a tile that left your rack leaves a gap where it was', () => {
    // b7 (id 2) was played
    expect(syncSlots([r5, k9], withSlots(1, 2, 3))).toEqual(withSlots(1, _, 3));
  });

  test('a newly drawn tile goes into the first empty slot', () => {
    expect(syncSlots([r5, k9, o2], withSlots(1, _, 3))).toEqual(
      withSlots(1, 4, 3),
    );
  });

  test('adds another row when every slot is full', () => {
    const rack = Array.from({ length: 21 }, (_, i) => tile('red', 1, 100 + i));
    const slots = syncSlots(rack, []);
    expect(slots.length).toBe(SLOTS_PER_ROW * 3);
    expect(slots[20]).toBe(120); // the 21st tile starts the new row
  });
});

describe('fillSlots', () => {
  test('puts tiles in from the top-left, then empty slots', () => {
    expect(fillSlots([k9, r5])).toEqual(withSlots(3, 1));
  });
});

describe('moveTile', () => {
  test('moves a tile into an empty slot', () => {
    expect(moveTile(withSlots(1, 2, _), 0, 2)).toEqual(withSlots(_, 2, 1));
  });

  test('swaps two tiles', () => {
    expect(moveTile(withSlots(1, 2, 3), 0, 2)).toEqual(withSlots(3, 2, 1));
  });

  test('never changes the original slots (immutability)', () => {
    const slots = withSlots(1, 2, 3);
    moveTile(slots, 0, 2);
    expect(slots).toEqual(withSlots(1, 2, 3));
  });
});
