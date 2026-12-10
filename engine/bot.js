// bot.js — a simple rule-based computer player.
// Each turn it: finds runs and groups in its rack, plays them (if they make a
// big enough first meld), adds single tiles to sets on the table, or draws.
// It doesn't rearrange the table or use jokers yet — that's for a smarter bot later.

import { COLORS } from './tiles.ts';
import { MIN_SET_SIZE, MAX_NUMBER, isValidSet } from './sets.js';
import { meetsInitialMeld } from './points.js';
import { playTurn, drawTile } from './game.js';

// All the groups in a rack: for each number, one tile per color, if 3 or more.
export function findGroups(rack) {
  const groups = [];
  for (let number = 1; number <= MAX_NUMBER; number++) {
    const colorsSeen = new Set();
    const group = [];
    for (const tile of rack) {
      if (tile.number === number && !colorsSeen.has(tile.color)) {
        group.push(tile);
        colorsSeen.add(tile.color);
      }
    }
    if (group.length >= MIN_SET_SIZE) {
      groups.push(group);
    }
  }
  return groups;
}

// All the runs in a rack: for each color, the longest stretches of numbers in a row.
export function findRuns(rack) {
  const runs = [];
  for (const color of COLORS) {
    const tiles = rack.filter((tile) => tile.color === color);
    // Each number once, smallest first (a Set drops the second red 7).
    const numbers = [...new Set(tiles.map((tile) => tile.number))].sort(
      (a, b) => a - b,
    );

    let stretch = []; // the numbers in a row we've found so far
    for (const number of [...numbers, null]) {
      // (the extra `null` at the end makes the last stretch finish too)
      if (stretch.length > 0 && number === stretch[stretch.length - 1] + 1) {
        stretch.push(number); // continues the stretch
      } else {
        if (stretch.length >= MIN_SET_SIZE) {
          runs.push(
            stretch.map((n) => tiles.find((tile) => tile.number === n)),
          );
        }
        stretch = [number]; // start a new stretch
      }
    }
  }
  return runs;
}

// Runs and groups that don't share any tile (the same tile can't be in two sets).
function pickSets(rack) {
  const picked = [];
  const used = new Set();
  for (const set of [...findRuns(rack), ...findGroups(rack)]) {
    if (set.every((tile) => !used.has(tile.id))) {
      picked.push(set);
      set.forEach((tile) => used.add(tile.id));
    }
  }
  return picked;
}

// The board the current (bot) player wants to end its turn with, or null to draw.
export function chooseBoard(game) {
  const player = game.players[game.currentPlayer];
  const sets = pickSets(player.rack);

  if (!player.hasMelded) {
    // First meld: only new sets from its own rack, worth 30 or more.
    return meetsInitialMeld(sets) ? [...game.board, ...sets] : null;
  }

  // Already melded: play the new sets, then try each leftover tile on each set.
  let board = [...game.board, ...sets];
  let changed = sets.length > 0; // did the bot find anything to play?
  const used = new Set(sets.flat().map((tile) => tile.id));
  for (const tile of player.rack.filter((t) => !used.has(t.id))) {
    const i = board.findIndex((set) => isValidSet([...set, tile]));
    if (i !== -1) {
      board = board.map((set, j) => (j === i ? [...set, tile] : set));
      changed = true;
    }
  }
  return changed ? board : null;
}

// One whole bot turn: play if it can, otherwise draw. Always returns the next game.
export function playBotTurn(game) {
  const board = chooseBoard(game);
  if (board !== null) {
    const result = playTurn(game, board);
    if (result.ok) {
      return result.game;
    }
  }
  return drawTile(game);
}
