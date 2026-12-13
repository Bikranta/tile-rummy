// bot.js — rule-based computer players.
//   basicChooseBoard — the FIRST bot, frozen: the baseline every new idea must beat.
//                      It plays runs/groups from its rack (no jokers), adds single
//                      tiles to sets on the table, or draws.
//   chooseBoard      — the bot the game uses; we improve this one step by step,
//                      and measure each change with `npm run bench`.
//                      Step 2: it uses jokers to complete pairs.
//                      Step 3: it searches for the best combination of sets.
//                      Step 4: it borrows tiles from the table.
//                      Step 5: it can also split runs and take several tiles
//                      per set — and it SAVES its jokers for the first meld or
//                      for going out (60.6% vs the step-4 bot, 97.5% vs the first).

import { COLORS } from './tiles.ts';
import { MIN_SET_SIZE, MAX_NUMBER, isValidSet } from './sets.js';
import { meetsInitialMeld, setPoints } from './points.js';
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
//   table — the sets already on the table (normally game.board; a bot that
//           borrowed tiles passes the table WITHOUT those tiles)
function boardFromSets(game, sets, table = game.board) {
  const player = game.players[game.currentPlayer];

  if (!player.hasMelded) {
    // First meld: only new sets from its own rack, worth 30 or more.
    return meetsInitialMeld(sets) ? [...table, ...sets] : null;
  }

  // Already melded: play the new sets, then try each leftover tile on each set.
  let board = [...table, ...sets];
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

// Step 2's bot: natural sets picked greedily, plus jokers on leftover pairs.
export function jokerChooseBoard(game) {
  const rack = game.players[game.currentPlayer].rack;
  return boardFromSets(game, pickSetsWithJokers(rack));
}

// ---------------------------------------------------------------------------
// Step 3: instead of grabbing the first sets it finds, search for the BEST
// combination — the one that plays the most tiles (then the most points).

// EVERY set this rack could make, overlapping or not: runs of every length
// (7-8-9-10 also gives 7-8-9 and 8-9-10), groups of 3 and 4, and pairs a
// joker completes. The search below decides which ones to actually use.
export function allCandidateSets(rack) {
  const realTiles = rack.filter((tile) => !tile.joker);
  const jokers = rack.filter((tile) => tile.joker);
  const candidates = [];

  // Runs, and every shorter run inside them.
  for (const run of findRuns(realTiles)) {
    for (let start = 0; start < run.length; start++) {
      for (let end = start + MIN_SET_SIZE; end <= run.length; end++) {
        candidates.push(run.slice(start, end));
      }
    }
  }

  // Groups: the whole group, and (for a group of 4) each group of 3 inside it.
  for (const group of findGroups(realTiles)) {
    candidates.push(group);
    if (group.length === 4) {
      for (let skip = 0; skip < 4; skip++) {
        candidates.push(group.filter((_, i) => i !== skip));
      }
    }
  }

  // Pairs that a joker completes — once with each joker.
  for (let i = 0; i < realTiles.length; i++) {
    for (let j = i + 1; j < realTiles.length; j++) {
      if (jokerCompletes(realTiles[i], realTiles[j])) {
        for (const joker of jokers) {
          candidates.push([realTiles[i], realTiles[j], joker]);
        }
      }
    }
  }
  return candidates;
}

// How good is a combination of sets? More tiles FROM THE RACK played is
// better (borrowed table tiles don't empty your rack); when two combinations
// play the same number, more points is better.
function isBetter(a, b, rackIds) {
  const fromRack = (sets) =>
    sets.flat().filter((t) => rackIds.has(t.id)).length;
  if (fromRack(a) !== fromRack(b)) return fromRack(a) > fromRack(b);
  return pointsOf(a) > pointsOf(b);
}

function pointsOf(sets) {
  return sets.reduce((sum, set) => sum + setPoints(set), 0);
}

// The search never takes more steps than this, so even a huge rack can't
// freeze the game. (If it runs out, it keeps the best it found so far.)
const SEARCH_BUDGET = 20_000;

// The best combination of sets from this rack (no tile used twice).
//   borrowable — tiles the player may take from the table (see borrowableTiles),
//                at most ONE from each set; leave it out to use the rack only
export function bestSets(rack, borrowable = []) {
  const rackIds = new Set(rack.map((t) => t.id));
  const setOf = new Map(borrowable.map((b) => [b.tile.id, b.setIndex]));
  const tiles = [...rack, ...borrowable.map((b) => b.tile)];
  // Only sets that use at least one rack tile are worth making.
  const candidates = allCandidateSets(tiles).filter((set) =>
    set.some((t) => rackIds.has(t.id)),
  );
  let steps = 0;

  // The best sets using only tiles[index…], skipping any tile already `used`.
  // It calls ITSELF on a smaller problem (index + 1): that's recursion.
  function search(index, used) {
    steps++;
    while (index < tiles.length && used.has(tiles[index].id)) index++;
    if (index === tiles.length || steps > SEARCH_BUDGET) {
      return []; // the BASE CASE: no tiles left to decide about
    }
    const tile = tiles[index];

    // Option A: this tile stays in the rack.
    let best = search(index + 1, used);

    // Option B: it goes into one of the sets that contain it.
    for (const set of candidates) {
      if (!set.includes(tile) || set.some((t) => used.has(t.id))) continue;
      // Borrow at most one tile from each table set ("set 2", "set 5"…).
      const tableSets = set
        .filter((t) => setOf.has(t.id))
        .map((t) => `set ${setOf.get(t.id)}`);
      if (new Set(tableSets).size !== tableSets.length) continue;
      if (tableSets.some((key) => used.has(key))) continue;
      const nowUsed = new Set([...used, ...set.map((t) => t.id), ...tableSets]);
      const option = [set, ...search(index + 1, nowUsed)];
      if (isBetter(option, best, rackIds)) {
        best = option;
      }
    }
    return best;
  }

  return search(0, new Set());
}

// Step 3's bot: the best combination from its own rack only.
export function searchChooseBoard(game) {
  const rack = game.players[game.currentPlayer].rack;
  return boardFromSets(game, bestSets(rack));
}

// ---------------------------------------------------------------------------
// Step 4: borrowing tiles from the table.

// Tiles that could be taken off the table without breaking their set: what's
// LEFT BEHIND must still be a valid set. That one rule covers both ends of
// a long run and any tile of a 4-tile group — and never a run's middle.
// Returns [{ tile, setIndex }].
export function borrowableTiles(board) {
  const borrowable = [];
  board.forEach((set, setIndex) => {
    for (const tile of set) {
      const rest = set.filter((t) => t !== tile);
      if (isValidSet(rest)) {
        borrowable.push({ tile, setIndex });
      }
    }
  });
  return borrowable;
}

// Step 4's bot (frozen — the baseline for step 5): after its first meld, it
// may borrow one end tile per table set to make new sets with its own tiles.
export function borrowChooseBoard(game) {
  const player = game.players[game.currentPlayer];
  if (!player.hasMelded) {
    return boardFromSets(game, bestSets(player.rack)); // rule 5: hands off the table
  }
  const sets = bestSets(player.rack, borrowableTiles(game.board));
  // The table, minus the tiles that were borrowed into the new sets.
  const taken = new Set(sets.flat().map((t) => t.id));
  const table = game.board
    .map((set) => set.filter((t) => !taken.has(t.id)))
    .filter((set) => set.length > 0);
  return boardFromSets(game, sets, table);
}

// ---------------------------------------------------------------------------
// Step 5: borrowing as good players do — several tiles from one set, and
// SPLITTING long runs, as long as what's left on the table is still valid.

// What's left of a table set after some of its tiles are taken: the set(s)
// to leave behind, or null if the leftovers can't stay on the table.
//   nothing left          → []           (every tile found a new home)
//   still a valid set     → [rest]
//   a run with a gap      → [left, right] (both valid runs: a SPLIT)
export function leftoverSets(set, takenIds) {
  const rest = set.filter((t) => !takenIds.has(t.id));
  if (rest.length === 0) return [];
  if (isValidSet(rest)) return [rest];
  if (rest.some((t) => t.joker)) return null; // keep it simple: no split with jokers
  const sorted = [...rest].sort((a, b) => a.number - b.number);
  for (let cut = MIN_SET_SIZE; cut <= sorted.length - MIN_SET_SIZE; cut++) {
    const left = sorted.slice(0, cut);
    const right = sorted.slice(cut);
    if (isValidSet(left) && isValidSet(right)) return [left, right];
  }
  return null;
}

// The best combination of new sets from the rack PLUS any table tiles, such
// that every table set it borrows from leaves valid leftovers behind.
// Returns { sets, table } (the new sets, and the rearranged old table), or null.
export function bestRearrangement(rack, board) {
  const rackIds = new Set(rack.map((t) => t.id));
  const setOf = new Map();
  board.forEach((set, i) => set.forEach((t) => setOf.set(t.id, i)));
  const tiles = [...rack, ...board.flat()];
  const candidates = allCandidateSets(tiles).filter((set) =>
    set.some((t) => rackIds.has(t.id)),
  );
  // For speed: each tile's candidate sets, looked up instead of searched.
  const candidatesOf = new Map(tiles.map((t) => [t.id, []]));
  for (const set of candidates) {
    for (const t of set) candidatesOf.get(t.id).push(set);
  }

  // Only RACK tiles are decisions ("play it, and where?"). Table tiles just
  // come along inside a chosen set — so the search stays as small as the rack.
  let steps = 0;
  function search(index, used) {
    steps++;
    while (index < rack.length && used.has(rack[index].id)) index++;
    if (index === rack.length || steps > SEARCH_BUDGET) return [];
    const tile = rack[index];
    let best = search(index + 1, used);
    for (const set of candidatesOf.get(tile.id)) {
      if (set.some((t) => used.has(t.id))) continue;
      const nowUsed = new Set([...used, ...set.map((t) => t.id)]);
      // Every table set this touches must still leave valid leftovers.
      const touched = new Set(
        set.filter((t) => setOf.has(t.id)).map((t) => setOf.get(t.id)),
      );
      if ([...touched].some((i) => leftoverSets(board[i], nowUsed) === null)) {
        continue;
      }
      const option = [set, ...search(index + 1, nowUsed)];
      if (isBetter(option, best, rackIds)) best = option;
    }
    return best;
  }

  const sets = search(0, new Set());
  if (sets.length === 0) return null;
  const taken = new Set(sets.flat().map((t) => t.id));
  const table = board.flatMap((set) => leftoverSets(set, taken) ?? [set]);
  return { sets, table };
}

// Free rearranging: several tiles per set, splitting runs.
export function rearrangeChooseBoard(game) {
  const player = game.players[game.currentPlayer];
  if (!player.hasMelded) {
    return boardFromSets(game, bestSets(player.rack)); // rule 5: hands off the table
  }
  const plan = bestRearrangement(player.rack, game.board);
  if (plan === null) return boardFromSets(game, []);
  return boardFromSets(game, plan.sets, plan.table);
}

// How many of the current player's own tiles a board would play.
function rackTilesPlayed(game, board) {
  if (board === null) return 0;
  const onBoard = new Set(board.flat().map((t) => t.id));
  return game.players[game.currentPlayer].rack.filter((t) => onBoard.has(t.id))
    .length;
}

// The bot the game uses: it asks BOTH planners — the proven step-4 one and
// the free rearranger — and takes whichever plays more of its own tiles
// (the proven one on a tie). The new idea can only ever add to the old one.
export function combinedChooseBoard(game) {
  const proven = borrowChooseBoard(game);
  if (!game.players[game.currentPlayer].hasMelded) return proven;
  const bolder = rearrangeChooseBoard(game);
  return rackTilesPlayed(game, bolder) > rackTilesPlayed(game, proven)
    ? bolder
    : proven;
}

// The same game, but the current player's rack without its jokers — used to
// ask "what could I play if I kept my jokers back?"
function withoutJokers(game) {
  return {
    ...game,
    players: game.players.map((p, i) =>
      i === game.currentPlayer
        ? { ...p, rack: p.rack.filter((t) => !t.joker) }
        : p,
    ),
  };
}

// Strategy B: keep jokers back — use them only to make the first meld or to
// go out (and, if `relaxed`, also when the only other choice is drawing).
function jokerSaver(game, relaxed) {
  const rack = game.players[game.currentPlayer].rack;
  const full = combinedChooseBoard(game);
  if (!rack.some((t) => t.joker)) return full;
  if (full !== null && rackTilesPlayed(game, full) === rack.length) return full; // going out!
  const lean = combinedChooseBoard(withoutJokers(game));
  if (lean !== null && rackTilesPlayed(game, lean) > 0) return lean; // play, keep the jokers
  if (!game.players[game.currentPlayer].hasMelded) return full; // jokers to make the meld
  return relaxed ? full : null; // strict: draw rather than spend a joker
}

export const strictJokerChooseBoard = (game) => jokerSaver(game, false);
export const relaxedJokerChooseBoard = (game) => jokerSaver(game, true);

// The bot the game uses.
export function chooseBoard(game) {
  return strictJokerChooseBoard(game);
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
