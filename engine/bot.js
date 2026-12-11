// bot.js — rule-based computer players.
//   basicChooseBoard — the FIRST bot, frozen: the baseline every new idea must beat.
//                      It plays runs/groups from its rack (no jokers), adds single
//                      tiles to sets on the table, or draws.
//   chooseBoard      — the bot the game uses; we improve this one step by step,
//                      and measure each change with `npm run bench`.
//                      Step 2: it uses jokers to complete pairs.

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

// Given the sets a bot picked from its rack, the board it ends its turn with
// (or null to draw). Shared by every bot, so they differ only in how they
// PICK sets — which keeps the benchmark comparison fair.
function boardFromSets(game, sets) {
  const player = game.players[game.currentPlayer];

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

// The FIRST bot (frozen — it's the yardstick): natural runs and groups only.
export function basicChooseBoard(game) {
  const rack = game.players[game.currentPlayer].rack;
  return boardFromSets(game, pickSets(rack));
}

// Can one joker turn these two tiles into a set?
//   a run:   same color, numbers 1 or 2 apart  (5 6 ★  or  5 ★ 7)
//   a group: same number, different colors     (🔴7 🔵7 ★)
export function jokerCompletes(a, b) {
  const run =
    a.color === b.color &&
    Math.abs(a.number - b.number) <= 2 &&
    a.number !== b.number;
  const group = a.number === b.number && a.color !== b.color;
  return run || group;
}

// Natural sets first; then each joker completes a pair of leftover tiles.
// (Strategy A: use a joker as soon as it can complete any set.)
export function pickSetsWithJokers(rack) {
  const realTiles = rack.filter((tile) => !tile.joker);
  const jokers = rack.filter((tile) => tile.joker);
  const sets = pickSets(realTiles);
  const used = new Set(sets.flat().map((tile) => tile.id));

  for (const joker of jokers) {
    const left = realTiles.filter((tile) => !used.has(tile.id));
    let pair = null;
    for (let i = 0; i < left.length && pair === null; i++) {
      for (let j = i + 1; j < left.length && pair === null; j++) {
        if (jokerCompletes(left[i], left[j])) pair = [left[i], left[j]];
      }
    }
    if (pair === null) break; // nothing for this joker (or the next) to complete
    const set = [...pair, joker];
    sets.push(set);
    set.forEach((tile) => used.add(tile.id));
  }
  return sets;
}

// The bot the game uses: like the first bot, but it uses its jokers.
export function chooseBoard(game) {
  const rack = game.players[game.currentPlayer].rack;
  return boardFromSets(game, pickSetsWithJokers(rack));
}

// One whole bot turn: play if it can, otherwise draw. Always returns the next game.
//   choose — which strategy decides the move (the benchmark races two of them)
export function playBotTurn(game, choose = chooseBoard) {
  const board = choose(game);
  if (board !== null) {
    const result = playTurn(game, board);
    if (result.ok) {
      return result.game;
    }
  }
  return drawTile(game);
}
