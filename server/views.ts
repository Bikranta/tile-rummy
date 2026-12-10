// views.ts — what each phone is allowed to see of a game.
// The server holds the whole Game, secrets included (every rack, and the
// order of the pool). Each phone gets a GameView with those secrets removed:
// anything we send CAN be read in the browser's developer tools, even if
// the screen never shows it, so secrets must never leave the server.

import type { Game } from '../engine/types.ts';
import type { GameView } from '../shared/protocol.ts';

// The game as seen by the player in `seat`.
export function gameViewFor(game: Game, seat: number): GameView {
  const over = game.winner !== null;

  return {
    board: game.board, // everyone can see the table
    poolCount: game.pool.length, // how many are left — never which
    currentPlayer: game.currentPlayer,
    winner: game.winner,
    mySeat: seat,
    myRack: game.players[seat].rack,
    players: game.players.map((player) => ({
      name: player.name,
      type: player.type,
      tileCount: player.rack.length,
      hasMelded: player.hasMelded,
      rack: over ? player.rack : null, // revealed only at the end
    })),
  };
}
