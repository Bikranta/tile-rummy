import { describe, test, expect } from 'vitest';
import {
  startMatch,
  boardFromIds,
  applyMove,
  handOverToBot,
  type Match,
} from './match.ts';
import type { Room } from './rooms.ts';
import type { Game, Tile } from '../engine/types.ts';

// Tiles with fixed ids, so we know exactly where each one is.
const tile = (color: 'red' | 'blue', number: number, id: number): Tile => ({
  id,
  color,
  number,
});
const r1 = tile('red', 1, 1); // on the table
const r2 = tile('red', 2, 2); // on the table
const r3 = tile('red', 3, 3); // on the table
const b10 = tile('blue', 10, 10); // in Bikranta's rack
const b11 = tile('blue', 11, 11); // in Bikranta's rack
const b12 = tile('blue', 12, 12); // in Bikranta's rack
const r9 = tile('red', 9, 9); // in Sam's rack
const r13 = tile('red', 13, 13); // in the pool

// A match where it's Bikranta's turn (player 0, room seat 0); Sam is
// player 1 but sits in room seat 2 (seat 1 was switched off).
function handBuiltMatch(): Match {
  const game: Game = {
    players: [
      {
        name: 'Bikranta',
        type: 'human',
        rack: [b10, b11, b12],
        hasMelded: true,
      },
      { name: 'Sam', type: 'human', rack: [r9], hasMelded: true },
    ],
    board: [[r1, r2, r3]],
    pool: [r13],
    currentPlayer: 0,
    winner: null,
    passesInARow: 0,
  };
  return { game, seatOfPlayer: [0, 2] };
}

describe('startMatch', () => {
  test('makes a player for every person and bot, in seat order, skipping Off', () => {
    const room: Room = {
      code: 'AAAA',
      hostId: 'a',
      seats: [
        {
          kind: 'human',
          id: 'a',
          name: 'Bikranta',
          tokenHash: 'x',
          connected: true,
        },
        { kind: 'off' },
        { kind: 'ai' },
        {
          kind: 'human',
          id: 'b',
          name: 'Sam',
          tokenHash: 'y',
          connected: true,
        },
      ],
      match: null,
    };
    const match = startMatch(room, () => 0);
    expect(match.game.players.map((p) => [p.name, p.type])).toEqual([
      ['Bikranta', 'human'],
      ['Bot 3', 'ai'],
      ['Sam', 'human'],
    ]);
    expect(match.seatOfPlayer).toEqual([0, 2, 3]); // where each player sits
  });
});

describe('boardFromIds', () => {
  test('rebuilds the board from the REAL tiles', () => {
    const { game } = handBuiltMatch();
    expect(
      boardFromIds(game, [
        [1, 2, 3],
        [10, 11, 12],
      ]),
    ).toEqual([
      [r1, r2, r3],
      [b10, b11, b12],
    ]);
  });

  test("refuses a tile from someone else's rack, or from the pool", () => {
    const { game } = handBuiltMatch();
    expect(boardFromIds(game, [[1, 2, 3, 9]])).toBe(null); // Sam's red 9
    expect(boardFromIds(game, [[1, 2, 3, 13]])).toBe(null); // the pool's red 13
  });

  test('CHEAT TEST: refuses made-up tile objects instead of ids', () => {
    const { game } = handBuiltMatch();
    const fake = [[{ id: 1, color: 'red', number: 13 }]];
    expect(boardFromIds(game, fake)).toBe(null);
  });

  test('refuses anything that is not a list of lists of ids', () => {
    const { game } = handBuiltMatch();
    expect(boardFromIds(game, 'hello')).toBe(null);
    expect(boardFromIds(game, [1, 2, 3])).toBe(null);
    expect(boardFromIds(game, [['1', '2', '3']])).toBe(null);
  });
});

describe('applyMove', () => {
  test('a legal play goes through, judged by playTurn', () => {
    const result = applyMove(handBuiltMatch(), 0, {
      type: 'play',
      board: [
        [1, 2, 3],
        [10, 11, 12],
      ],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.game.players[0].rack).toEqual([]);
      expect(result.game.winner).toBe(0); // emptied the rack: won!
    }
  });

  test('an illegal play is refused with the reason', () => {
    const result = applyMove(handBuiltMatch(), 0, {
      type: 'play',
      board: [
        [1, 2, 3],
        [10, 11],
      ], // only 2 tiles
    });
    expect(result).toEqual({
      ok: false,
      reason: 'Every set on the table must be a valid run or group.',
    });
  });

  test('drawing passes the turn', () => {
    const result = applyMove(handBuiltMatch(), 0, { type: 'draw' });
    expect(result.ok && result.game.currentPlayer).toBe(1);
  });

  test("you can't move when it's not your turn", () => {
    const result = applyMove(handBuiltMatch(), 2, { type: 'draw' }); // Sam
    expect(result).toEqual({ ok: false, reason: "It's not your turn." });
  });

  test('nonsense moves are refused', () => {
    expect(applyMove(handBuiltMatch(), 0, null).ok).toBe(false);
    expect(applyMove(handBuiltMatch(), 0, { type: 'win' }).ok).toBe(false);
  });

  test('no moves once the game is over', () => {
    const match = handBuiltMatch();
    match.game = { ...match.game, winner: 1 };
    expect(applyMove(match, 0, { type: 'draw' }).ok).toBe(false);
  });
});

describe('handOverToBot', () => {
  test('a bot takes over the seat of someone who left', () => {
    const game = handOverToBot(handBuiltMatch().game, 1);
    expect(game.players[1].type).toBe('ai');
    expect(game.players[1].name).toBe('Sam (bot)');
    expect(game.players[1].rack).toEqual([r9]); // same tiles, new driver
    expect(game.players[0].type).toBe('human'); // nobody else changes
  });
});
