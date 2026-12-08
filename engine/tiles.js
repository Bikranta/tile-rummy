// tiles.js — what a tile is, and how to make a full bag of them.
//
// A normal tile looks like:  { id: 23, color: 'red', number: 7 }
// A joker looks like:        { id: 104, joker: true }

// The four tile colors. `export` lets other files import this.
export const COLORS = ['red', 'blue', 'orange', 'black'];

// Builds and returns an array of all 106 tiles (not shuffled).
export function createTileBag() {
  const tiles = [];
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
