import { describe, test, expect } from 'vitest';
import { syncSlots, fillSlots, moveTilesTo, SLOTS_PER_ROW } from './slots.js';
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

describe('moveTilesTo', () => {
  test('moves a tile into an empty slot', () => {
    expect(moveTilesTo(withSlots(1, 2, _), [1], 2)).toEqual(withSlots(_, 2, 1));
  });

  test('moves several tiles into the empty slots from there onward', () => {
    expect(moveTilesTo(withSlots(1, 2, 3), [1, 3], 5)).toEqual(
      withSlots(_, 2, _, _, _, 1, 3),
    );
  });

  test('skips slots that are taken', () => {
    // 1 lands in slot 2; slot 3 holds tile 2, so 3 goes on to slot 4
    expect(moveTilesTo(withSlots(1, 3, _, 2, _), [1, 3], 2)).toEqual(
      withSlots(_, _, 1, 2, 3),
    );
  });

  test('places tiles coming back from the board', () => {
    expect(moveTilesTo(withSlots(1, _), [9], 1)).toEqual(withSlots(1, 9));
  });

  test('wraps around to the first gap when it runs out of room at the end', () => {
    // A full rack (tiles 100–119), except the first and last slots are empty.
    const slots = emptyRack.map((_, i) => 100 + i);
    slots[0] = null;
    slots[19] = null;
    const result = moveTilesTo(slots, [5, 6], 19);
    expect(result[19]).toBe(5); // 5 takes the last slot...
    expect(result[0]).toBe(6); // ...so 6 wraps around to the first gap
  });

  test('never changes the original slots (immutability)', () => {
    const slots = withSlots(1, 2, 3);
    moveTilesTo(slots, [1], 5);
    expect(slots).toEqual(withSlots(1, 2, 3));
  });
});
