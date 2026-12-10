// tiles.ts — what a tile is, and how to make a full bag of them.
// (The shapes of a tile and a joker are written down in types.ts.)

import type { Color, Tile } from './types.ts';

// The four tile colors. `export` lets other files import this.
export const COLORS: Color[] = ['red', 'blue', 'orange', 'black'];

// Builds and returns an array of all 106 tiles (not shuffled).
export function createTileBag(): Tile[] {
  const tiles: Tile[] = [];
  let nextId = 0;

  COLORS.forEach((color) => {
    for (let number = 1; number <= 13; number++) {
      tiles.push({ id: nextId, color: color, number: number });
      nextId++;
      tiles.push({ id: nextId, color: color, number: number });
      nextId++;
    }
  });
  tiles.push({ id: nextId, joker: true });
  nextId++;
  tiles.push({ id: nextId, joker: true });
  nextId++;
  return tiles;
}
