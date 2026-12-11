// match.ts — a game being played in a room: starting it from the seats,
// and judging every move a phone sends. The rules themselves are the
// engine's (playTurn, drawTile); this file makes sure phones can't cheat.

import { createGame, playTurn, drawTile } from '../engine/game.js';
import type { Game, Board, Tile } from '../engine/types.ts';
import type { Room } from './rooms.ts';

// The game, plus which room seat each game player sits in. (Seats that are
// Off don't become players, so player 1 isn't always seat 1.)
export type Match = { game: Game; seatOfPlayer: number[] };

export type MoveResult =
  { ok: true; game: Game } | { ok: false; reason: string };

// Start a game with every person and bot in the room, in seat order.
export function startMatch(
  room: Room,
  random: () => number = Math.random,
): Match {
  const setups: { name: string; type: 'human' | 'ai' }[] = [];
  const seatOfPlayer: number[] = [];
  room.seats.forEach((seat, i) => {
    if (seat.kind === 'human') {
      setups.push({ name: seat.name, type: 'human' });
      seatOfPlayer.push(i);
    } else if (seat.kind === 'ai') {
      setups.push({ name: `Bot ${i + 1}`, type: 'ai' });
      seatOfPlayer.push(i);
    }
  });
  return { game: createGame(setups, random), seatOfPlayer };
}

// The board a phone asked for, rebuilt from the REAL tiles. Phones send only
// tile ids: if we accepted whole tile objects, a cheater could send
// { id: 5, color: 'red', number: 13 } for a tile that is really a red 1.
// Returns null if the request isn't a list of lists of ids, or uses any
// tile that isn't on the table or in the current player's own rack.
export function boardFromIds(game: Game, idBoard: unknown): Board | null {
  // Every tile the current player may use, by id.
  const usable = new Map<number, Tile>();
  for (const tile of game.board.flat()) usable.set(tile.id, tile);
  for (const tile of game.players[game.currentPlayer].rack) {
    usable.set(tile.id, tile);
  }

  if (!Array.isArray(idBoard)) return null;
  const board: Board = [];
  for (const idSet of idBoard) {
    if (!Array.isArray(idSet)) return null;
    const set: Tile[] = [];
    for (const id of idSet) {
      const tile = usable.get(id);
      if (tile === undefined) return null; // not a tile you may use
      set.push(tile);
    }
    board.push(set);
  }
  return board;
}

// Is this an object with a `type` field? (Moves arrive from phones as
// `unknown` — anything at all — so we check before trusting them.)
function hasType(value: unknown): value is { type: unknown } {
  return typeof value === 'object' && value !== null && 'type' in value;
}

// The player in `roomSeat` wants to make `move`. Judge it.
//   { type: 'draw' }                    — draw a tile (or pass)
//   { type: 'play', board: [[ids…]…] }  — end the turn with this table
export function applyMove(
  match: Match,
  roomSeat: number,
  move: unknown,
): MoveResult {
  const game = match.game;
  if (game.winner !== null) {
    return { ok: false, reason: 'The game is over.' };
  }
  if (match.seatOfPlayer.indexOf(roomSeat) !== game.currentPlayer) {
    return { ok: false, reason: "It's not your turn." };
  }
  if (!hasType(move)) {
    return { ok: false, reason: 'That is not a move.' };
  }

  if (move.type === 'draw') {
    return { ok: true, game: drawTile(game) };
  }
  if (move.type === 'play' && 'board' in move) {
    const board = boardFromIds(game, move.board);
    if (board === null) {
      return {
        ok: false,
        reason: 'You can only use your own tiles and the table.',
      };
    }
    return playTurn(game, board); // the engine decides — same rules as solo
  }
  return { ok: false, reason: 'That is not a move.' };
}

// Someone left in the middle of a game: a bot plays their seat from now on,
// so the others aren't stuck waiting for a turn that never comes.
export function handOverToBot(game: Game, player: number): Game {
  return {
    ...game,
    players: game.players.map((p, i) =>
      i === player ? { ...p, name: `${p.name} (bot)`, type: 'ai' } : p,
    ),
  };
}
