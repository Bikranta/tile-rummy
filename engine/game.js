// game.js — the whole state of a game, and (soon) the moves that change it.
//
// A game looks like:
// {
//   players: [{ name, type: 'human' | 'ai', rack: [tiles], hasMelded: false }, ...],
//   board: [[tiles], [tiles], ...],   // the sets on the table
//   pool: [tiles],                    // tiles left to draw
//   currentPlayer: 0,                 // index into players: whose turn it is
//   winner: null,                     // index of the winner, or null while playing
// }
// Anything that can be calculated (like pool.length) is NOT stored.

import { createTileBag } from './tiles.js';
import { shuffle, deal } from './setup.js';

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
  };
}

// Whose turn is after the current player? Wraps around after the last player.
function nextPlayer(game) {
  return (game.currentPlayer + 1) % game.players.length;
}

// The current player draws the top tile of the pool, then the turn passes.
// If the pool is empty, the turn just passes.
// Returns a NEW game; the original is never changed.
export function drawTile(game) {
  if (game.pool.length === 0) {
    return { ...game, currentPlayer: nextPlayer(game) };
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
  };
}
