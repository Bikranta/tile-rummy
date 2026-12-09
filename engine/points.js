// points.js — how many points sets are worth, and the initial-meld rule.
// Jokers are always counted at the HIGHEST value they could stand for.

import { isValidRun, isValidGroup, MAX_NUMBER } from './sets.js';

export const INITIAL_MELD_POINTS = 30;

// Points for a valid group: every tile, jokers included, is worth the group's number.
// (Not exported — only setPoints below needs it.)
function groupPoints(tiles) {
  const realTile = tiles.find((tile) => !tile.joker); // the first non-joker tile
  return realTile.number * tiles.length;
}

// Points for a valid run. Jokers fill the gaps first; spare jokers go on top,
// unless that would go past 13, in which case the run slides down.
// (Not exported — only setPoints below needs it.)
function runPoints(tiles) {
  const numbers = tiles
    .filter((tile) => !tile.joker)
    .map((tile) => tile.number);
  const smallest = Math.min(...numbers);
  const length = tiles.length;

  // If the run started at `smallest` and went up, where would it end?
  // But it can never end above 13.
  const highest = Math.min(MAX_NUMBER, smallest + (length - 1));
  const lowest = highest - (length - 1);

  return (length * (lowest + highest)) / 2; // Gauss: length × (lowest + highest) ÷ 2
}

// Points for any set: the best valid way to read it (0 if it isn't valid).
export function setPoints(tiles) {
  let best = 0;
  if (isValidRun(tiles)) {
    best = Math.max(best, runPoints(tiles));
  }
  if (isValidGroup(tiles)) {
    best = Math.max(best, groupPoints(tiles));
  }
  return best;
}

// Is a player's first play worth at least INITIAL_MELD_POINTS?
// `sets` is a list of sets (like a board).
export function meetsInitialMeld(sets) {
  let total = 0;
  for (const set of sets) {
    total += setPoints(set);
  }

  return total >= INITIAL_MELD_POINTS;
}
