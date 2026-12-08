// setup.js — getting a game ready: shuffling the bag and dealing racks.

export const TILES_PER_RACK = 14;

// Returns a NEW array with the same items in a random order (Fisher–Yates shuffle).
// The original array is left untouched.
//
// `random` is a function that returns a number from 0 (inclusive) to 1 (exclusive).
// Normally that's Math.random, but tests can pass in a predictable fake.
export function shuffle(items, random = Math.random) {
  const result = [...items]; // copy, so we don't change the caller's array

  // Walk backwards from the last spot to the second spot.
  for (let i = result.length - 1; i > 0; i--) {
    // Pick a random position j from 0 up to i (the spots not yet placed).
    const j = Math.floor(random() * (i + 1));

    // Swap the items at i and j.
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

// Deals TILES_PER_RACK tiles to each player from the top of the bag.
// Returns { racks, pool }:
//   racks — an array with one rack (array of tiles) per player
//   pool  — the tiles left over, which players draw from during the game
// The bag itself is left untouched.
export function deal(bag, playerCount) {
  const racks = [];

  for (let player = 0; player < playerCount; player++) {
    const start = player * TILES_PER_RACK;
    const end = start + TILES_PER_RACK;

    const rack = bag.slice(start, end);
    racks.push(rack);
  }

  const pool = bag.slice(playerCount * TILES_PER_RACK);
  return { racks, pool };
}
