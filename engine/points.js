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

// ---------------------------------------------------------------------------
// End-of-game scoring

export const JOKER_PENALTY = 30;

// What the tiles left in a rack cost at the end of the game.
// Each tile costs its number; a joker costs JOKER_PENALTY.
export function rackPenalty(rack) {
  let total = 0;
  for (const tile of rack) {
    total += tile.joker ? JOKER_PENALTY : tile.number;
  }
  return total;
}

// Final scores for a finished game, one per player, in seat order.
// Losers score minus their rack penalty; the winner scores the total
// of everyone else's penalties, so all the scores add up to zero.
export function finalScores(game) {
  if (game.winner === null) {
    throw new Error('Cannot score a game that is not over yet');
  }

  // First, everyone except the winner loses their rack penalty.
  const scores = game.players.map((player, i) =>
    i === game.winner ? 0 : -rackPenalty(player.rack),
  );

  // Then the winner gains what everyone else lost.
  let lost = 0;
  for (const score of scores) {
    lost += score; // adds up the negative scores, e.g. -14 + -42 = -56
  }
  scores[game.winner] = -lost;

  return scores;
}
