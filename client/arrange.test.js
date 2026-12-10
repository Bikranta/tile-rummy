import { describe, test, expect } from 'vitest';
import { arrangeRack } from './arrange.js';
import { tile } from '../engine/testHelpers.js';

const r5 = tile('red', 5, 1);
const b7 = tile('blue', 7, 2);
const k9 = tile('black', 9, 3);
const o2 = tile('orange', 2, 4);

describe('arrangeRack', () => {
  test("shows the game's order when you haven't arranged anything", () => {
    expect(arrangeRack([r5, b7, k9], [])).toEqual([r5, b7, k9]);
  });

  test('shows the tiles in the order you chose', () => {
    expect(arrangeRack([r5, b7, k9], [3, 1, 2])).toEqual([k9, r5, b7]);
  });

  test('leaves out tiles that are no longer in your rack', () => {
    // you played b7 (id 2), so it's gone from the rack but still in `order`
    expect(arrangeRack([r5, k9], [3, 2, 1])).toEqual([k9, r5]);
  });

  test('puts a newly drawn tile at the end', () => {
    // o2 (id 4) was just drawn, so it isn't in `order` yet
    expect(arrangeRack([r5, b7, k9, o2], [3, 1, 2])).toEqual([k9, r5, b7, o2]);
  });
});
