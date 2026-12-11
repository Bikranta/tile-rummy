// game.js — the whole state of a game, and (soon) the moves that change it.
//
// A game looks like:
// {
//   players: [{ name, type: 'human' | 'ai', rack: [tiles], hasMelded: false }, ...],
//   board: [[tiles], [tiles], ...],   // the sets on the table
//   pool: [tiles],                    // tiles left to draw
//   currentPlayer: 0,                 // index into players: whose turn it is
//   winner: null,                     // index of the winner, or null while playing
//   passesInARow: 0,                  // passes with an EMPTY pool since the last play/draw
// }
// Anything that can be calculated (like pool.length) is NOT stored.

import { createTileBag } from './tiles.ts';
import { shuffle, deal } from './setup.js';
import { isValidBoard } from './sets.js';
import {
  meetsInitialMeld,
  INITIAL_MELD_POINTS,
  rackPenalty,
} from './points.js';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 4;

// Creates a brand-new game, ready for the first turn.
//   playerSetups — one { name, type } per seat, from the lobby
//   random       — optional; tests pass a fake to get a predictable deal
export function createGame(playerSetups, random = Math.random) {
  // 1. Refuse to create a game with the wrong number of players.
  if (playerSetups.length < MIN_PLAYERS || playerSetups.length > MAX_PLAYERS) {
    throw new Error(`A game needs ${MIN_PLAYERS} to ${MAX_PLAYERS} players`);
  }

  // 2. Make the tiles, shuffle them, and deal.
  const bag = shuffle(createTileBag(), random);
  const { racks, pool } = deal(bag, playerSetups.length);

  // 3. One player object per setup. `i` is the player's position (0, 1, 2…).
  const players = playerSetups.map((setup, i) => ({
    name: setup.name,
    type: setup.type,
    rack: racks[i],
    hasMelded: false,
  }));

  // 4. The full game state.
  return {
    players: players,
    board: [],
    pool: pool,
    currentPlayer: 0,
    winner: null,
    passesInARow: 0,
  };
}

// Whose turn is after the current player? Wraps around after the last player.
function nextPlayer(game) {
  return (game.currentPlayer + 1) % game.players.length;
}

// Which player has the lowest rack penalty? (On a tie, the earlier seat.)
function lowestPenaltyPlayer(players) {
  let best = 0; // start by assuming player 0 is best...
  for (let i = 1; i < players.length; i++) {
    // ...then check everyone else against the best so far.
    if (rackPenalty(players[i].rack) < rackPenalty(players[best].rack)) {
      best = i;
    }
  }
  return best;
}

// The current player draws the top tile of the pool, then the turn passes.
// If the pool is empty, the turn just passes; if EVERYONE has passed in a row,
// nobody can play, so the game ends and the lowest rack penalty wins.
// Returns a NEW game; the original is never changed.
export function drawTile(game) {
  if (game.pool.length === 0) {
    const passesInARow = game.passesInARow + 1;
    const blocked = passesInARow === game.players.length;
    return {
      ...game,
      passesInARow: passesInARow,
      currentPlayer: nextPlayer(game),
      winner: blocked ? lowestPenaltyPlayer(game.players) : null,
    };
  }

  const tile = game.pool[0];
  const pool = game.pool.slice(1);

  const players = game.players.map((player, i) => {
    if (i !== game.currentPlayer) {
      return player; // unchanged players are reused as-is (structural sharing)
    }
    return { ...player, rack: [...player.rack, tile] };
  });

  return {
    ...game,
    players: players,
    pool: pool,
    currentPlayer: nextPlayer(game),
    passesInARow: 0,
  };
}

// The ids of every tile in a list of sets, e.g. [[r1, r2], [r3]] → [101, 102, 103].
function idsOnBoard(board) {
  return board.flat().map((tile) => tile.id);
}

// A label for a set based on WHICH tiles it holds, ignoring their order:
// the sorted ids joined into text. [r3, r1, r2] and [r1, r2, r3] both → "101,102,103".
function setKey(set) {
  return set
    .map((tile) => tile.id)
    .sort((a, b) => a - b)
    .join(',');
}

// The current player ends their turn with the table looking like `newBoard`.
// Returns either:
//   { ok: true, game }      — a NEW game with the play applied
//   { ok: false, reason }   — the play breaks a rule; reason explains which
// The original game is never changed.
//
// The comment below is JSDoc: types for TypeScript, written inside a .js file.
/**
 * @param {import('./types.ts').Game} game
 * @param {import('./types.ts').Board} newBoard
 * @returns {{ ok: true, game: import('./types.ts').Game } | { ok: false, reason: string }}
 */
export function playTurn(game, newBoard) {
  const player = game.players[game.currentPlayer];

  const oldIds = new Set(idsOnBoard(game.board));
  const rackIds = new Set(player.rack.map((tile) => tile.id));
  const newIdList = idsOnBoard(newBoard);
  const newIds = new Set(newIdList);

  // Rule 2a: no tile may appear twice. (A Set drops duplicates, so if the
  // Set is smaller than the list, something was repeated.)
  if (newIds.size !== newIdList.length) {
    return { ok: false, reason: 'A tile appears more than once.' };
  }

  // Rule 2b: every tile came from the old board or your rack.
  for (const id of newIds) {
    if (!oldIds.has(id) && !rackIds.has(id)) {
      return {
        ok: false,
        reason: 'You can only play tiles from your own rack.',
      };
    }
  }

  // Rule 3: every tile that was on the table is still on the table.
  for (const id of oldIds) {
    if (!newIds.has(id)) {
      return {
        ok: false,
        reason: 'Tiles on the table must stay on the table.',
      };
    }
  }

  // Rule 4: at least one tile came from your rack.
  const playedIds = newIdList.filter((id) => !oldIds.has(id));
  if (playedIds.length === 0) {
    return {
      ok: false,
      reason: 'Play at least one tile from your rack, or draw a tile.',
    };
  }

  // Rule 1: every set is a valid run or group.
  if (!isValidBoard(newBoard)) {
    return {
      ok: false,
      reason: 'Every set on the table must be a valid run or group.',
    };
  }

  // Rule 5: before a player's first meld, the table must be left untouched,
  // and the new sets (all from their rack) must be worth enough points.
  if (!player.hasMelded) {
    const oldKeys = new Set(game.board.map((set) => setKey(set)));
    const newKeys = new Set(newBoard.map((set) => setKey(set)));

    // Every set that was on the table is still there, exactly as it was.
    for (const key of oldKeys) {
      if (!newKeys.has(key)) {
        return {
          ok: false,
          reason: "Before your first meld, you can't change sets on the table.",
        };
      }
    }

    // The sets that weren't on the table before are the ones you played.
    const playedSets = newBoard.filter((set) => !oldKeys.has(setKey(set)));
    if (playedSets.length === 0 || !meetsInitialMeld(playedSets)) {
      return {
        ok: false,
        reason: `Your first play must be worth at least ${INITIAL_MELD_POINTS} points.`,
      };
    }
  }

  // All rules passed — build the new game.
  const rack = player.rack.filter((tile) => !playedIds.includes(tile.id));
  const players = game.players.map((p, i) =>
    i === game.currentPlayer ? { ...p, rack: rack, hasMelded: true } : p,
  );
  const won = rack.length === 0;

  return {
    ok: true,
    game: {
      ...game,
      players: players,
      board: newBoard,
      currentPlayer: won ? game.currentPlayer : nextPlayer(game),
      winner: won ? game.currentPlayer : null,
      passesInARow: 0,
    },
  };
}
