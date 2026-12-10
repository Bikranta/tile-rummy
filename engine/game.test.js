import { describe, test, expect } from 'vitest';
import { createGame, drawTile, playTurn } from './game.js';
import { TILES_PER_RACK } from './setup.js';
import { tile } from './testHelpers.js';

const twoPlayers = [
  { name: 'You', type: 'human' },
  { name: 'Bot 1', type: 'ai' },
];

const fourPlayers = [
  { name: 'You', type: 'human' },
  { name: 'Bot 1', type: 'ai' },
  { name: 'Bot 2', type: 'ai' },
  { name: 'Bot 3', type: 'ai' },
];

describe('createGame', () => {
  test('creates one player per setup, keeping their name and type', () => {
    const game = createGame(twoPlayers);
    expect(game.players.length).toBe(2);
    expect(game.players[0].name).toBe('You');
    expect(game.players[0].type).toBe('human');
    expect(game.players[1].name).toBe('Bot 1');
    expect(game.players[1].type).toBe('ai');
  });

  test('gives every player a full rack and no initial meld yet', () => {
    const game = createGame(fourPlayers);
    for (const player of game.players) {
      expect(player.rack.length).toBe(TILES_PER_RACK);
      expect(player.hasMelded).toBe(false);
    }
  });

  test('starts with an empty board, player 0 to move, and no winner', () => {
    const game = createGame(twoPlayers);
    expect(game.board).toEqual([]);
    expect(game.currentPlayer).toBe(0);
    expect(game.winner).toBe(null);
  });

  test('puts the undealt tiles in the pool', () => {
    expect(createGame(twoPlayers).pool.length).toBe(78); // 106 - 2 × 14
    expect(createGame(fourPlayers).pool.length).toBe(50); // 106 - 4 × 14
  });

  test('accounts for all 106 tiles exactly once', () => {
    const game = createGame(fourPlayers);
    const allTiles = [...game.players.flatMap((p) => p.rack), ...game.pool];
    const ids = allTiles.map((tile) => tile.id);
    expect(ids.length).toBe(106);
    expect(new Set(ids).size).toBe(106);
  });

  test('deals the same game when given the same random function', () => {
    const alwaysZero = () => 0;
    const game1 = createGame(twoPlayers, alwaysZero);
    const game2 = createGame(twoPlayers, alwaysZero);
    expect(game1).toEqual(game2);
  });

  test('refuses to start with fewer than 2 or more than 4 players', () => {
    expect(() => createGame([{ name: 'You', type: 'human' }])).toThrow();
    expect(() =>
      createGame([...fourPlayers, { name: 'Extra', type: 'ai' }]),
    ).toThrow();
  });
});

describe('drawTile', () => {
  test("adds the pool's top tile to the current player's rack", () => {
    const game = createGame(twoPlayers);
    const next = drawTile(game);
    const rack = next.players[0].rack;
    expect(rack.length).toBe(TILES_PER_RACK + 1);
    expect(rack[rack.length - 1]).toEqual(game.pool[0]);
  });

  test('removes that tile from the pool', () => {
    const game = createGame(twoPlayers);
    const next = drawTile(game);
    expect(next.pool).toEqual(game.pool.slice(1));
  });

  test('passes the turn to the next player', () => {
    const game = createGame(twoPlayers);
    expect(drawTile(game).currentPlayer).toBe(1);
  });

  test('wraps around to player 0 after the last player', () => {
    // { ...game, currentPlayer: 1 } is a copy of game with one field changed
    const game = { ...createGame(twoPlayers), currentPlayer: 1 };
    expect(drawTile(game).currentPlayer).toBe(0);
  });

  test("does not change other players' racks", () => {
    const game = createGame(fourPlayers);
    const next = drawTile(game);
    expect(next.players[1].rack).toEqual(game.players[1].rack);
    expect(next.players[2].rack).toEqual(game.players[2].rack);
    expect(next.players[3].rack).toEqual(game.players[3].rack);
  });

  test('never changes the original game (immutability)', () => {
    const game = createGame(twoPlayers);
    const before = structuredClone(game); // a full, independent copy to compare with
    drawTile(game);
    expect(game).toEqual(before);
  });

  test('just passes the turn when the pool is empty', () => {
    const game = { ...createGame(twoPlayers), pool: [] };
    const next = drawTile(game);
    expect(next.players[0].rack.length).toBe(TILES_PER_RACK);
    expect(next.currentPlayer).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// playTurn
//
// These tests use a small hand-built game so we know exactly where every tile
// is. Each tile gets its own id, because that's how the engine tells tiles apart.

const r1 = tile('red', 1, 101); // already on the table
const r2 = tile('red', 2, 102); // already on the table
const r3 = tile('red', 3, 103); // already on the table
const r4 = tile('red', 4, 4); // in your rack
const r7 = tile('red', 7, 7); // in your rack
const r8 = tile('red', 8, 8); // in your rack
const r9 = tile('red', 9, 9); // in your rack
const r10 = tile('red', 10, 210); // in the OTHER player's rack

// A 2-player game where it's your turn (player 0).
function handBuiltGame({ rack, board, hasMelded = true }) {
  return {
    players: [
      { name: 'You', type: 'human', rack: rack, hasMelded: hasMelded },
      { name: 'Bot 1', type: 'ai', rack: [r10], hasMelded: true },
    ],
    board: board,
    pool: [],
    currentPlayer: 0,
    winner: null,
    passesInARow: 0,
  };
}

describe('playTurn: legal plays', () => {
  test('accepts putting down a new set from your rack', () => {
    const game = handBuiltGame({
      rack: [r4, r7, r8, r9],
      board: [[r1, r2, r3]],
    });
    const result = playTurn(game, [
      [r1, r2, r3],
      [r7, r8, r9],
    ]);
    expect(result.ok).toBe(true);
    expect(result.game.board).toEqual([
      [r1, r2, r3],
      [r7, r8, r9],
    ]);
    expect(result.game.players[0].rack).toEqual([r4]);
    expect(result.game.currentPlayer).toBe(1);
  });

  test('accepts adding a tile from your rack to a set on the table', () => {
    const game = handBuiltGame({
      rack: [r4, r7, r8, r9],
      board: [[r1, r2, r3]],
    });
    const result = playTurn(game, [[r1, r2, r3, r4]]);
    expect(result.ok).toBe(true);
    expect(result.game.players[0].rack).toEqual([r7, r8, r9]);
  });

  test('declares you the winner when your rack is empty', () => {
    const game = handBuiltGame({ rack: [r4], board: [[r1, r2, r3]] });
    const result = playTurn(game, [[r1, r2, r3, r4]]);
    expect(result.ok).toBe(true);
    expect(result.game.winner).toBe(0);
  });

  test('never changes the original game (immutability)', () => {
    const game = handBuiltGame({
      rack: [r4, r7, r8, r9],
      board: [[r1, r2, r3]],
    });
    const before = structuredClone(game);
    playTurn(game, [[r1, r2, r3, r4]]);
    expect(game).toEqual(before);
  });
});

// Each of these breaks exactly ONE rule, so a failure points at that rule.
describe('playTurn: illegal plays', () => {
  test('rejects an invalid set (rule 1)', () => {
    const game = handBuiltGame({
      rack: [r4, r7, r8, r9],
      board: [[r1, r2, r3]],
    });
    const result = playTurn(game, [
      [r1, r2, r3],
      [r4, r7, r8], // not a run: 4, 7, 8
    ]);
    expect(result.ok).toBe(false);
    expect(typeof result.reason).toBe('string'); // the screen needs a message
  });

  test("rejects using a tile from another player's rack (rule 2)", () => {
    const game = handBuiltGame({
      rack: [r4, r7, r8, r9],
      board: [[r1, r2, r3]],
    });
    const result = playTurn(game, [
      [r1, r2, r3],
      [r8, r9, r10], // valid run, but r10 isn't yours
    ]);
    expect(result.ok).toBe(false);
  });

  test('rejects using the same tile twice (rule 2)', () => {
    const game = handBuiltGame({
      rack: [r4, r7, r8, r9],
      board: [[r1, r2, r3]],
    });
    const result = playTurn(game, [
      [r1, r2, r3],
      [r7, r8, r9],
      [r7, r8, r9], // both sets valid, but the same three tiles twice
    ]);
    expect(result.ok).toBe(false);
  });

  test('rejects taking a tile off the table (rule 3)', () => {
    const game = handBuiltGame({
      rack: [r4, r7, r8, r9],
      board: [[r1, r2, r3]],
    });
    const result = playTurn(game, [[r2, r3, r4]]); // valid run, but r1 vanished
    expect(result.ok).toBe(false);
  });

  test('rejects a "play" that uses no tiles from your rack (rule 4)', () => {
    const game = handBuiltGame({
      rack: [r4, r7, r8, r9],
      board: [[r1, r2, r3]],
    });
    const result = playTurn(game, [[r1, r2, r3]]); // table unchanged
    expect(result.ok).toBe(false);
  });
});

// Rule 5: a player who hasn't melded yet must leave the table untouched and
// put down NEW sets from their own rack worth at least 30 points.
const b10 = tile('blue', 10, 310); // in your rack
const b11 = tile('blue', 11, 311); // in your rack
const b12 = tile('blue', 12, 312); // in your rack

describe('playTurn: first play (initial meld)', () => {
  test('accepts new sets worth 30 or more, leaving the table alone (example A)', () => {
    const game = handBuiltGame({
      rack: [r4, b10, b11, b12],
      board: [[r1, r2, r3]],
      hasMelded: false,
    });
    const result = playTurn(game, [
      [r1, r2, r3],
      [b10, b11, b12], // 33 points
    ]);
    expect(result.ok).toBe(true);
    expect(result.game.players[0].hasMelded).toBe(true);
  });

  test('accepts the old set with its tiles in a different order (example C)', () => {
    const game = handBuiltGame({
      rack: [r4, b10, b11, b12],
      board: [[r1, r2, r3]],
      hasMelded: false,
    });
    const result = playTurn(game, [
      [b10, b11, b12],
      [r3, r2, r1], // same set as before, just reordered
    ]);
    expect(result.ok).toBe(true);
  });

  test('rejects a first play worth less than 30', () => {
    const game = handBuiltGame({
      rack: [r7, r8, r9],
      board: [[r1, r2, r3]],
      hasMelded: false,
    });
    const result = playTurn(game, [
      [r1, r2, r3],
      [r7, r8, r9], // only 24 points
    ]);
    expect(result.ok).toBe(false);
  });

  test('rejects touching the table before melding, even with 30+ points (example B)', () => {
    const game = handBuiltGame({
      rack: [r4, b10, b11, b12],
      board: [[r1, r2, r3]],
      hasMelded: false,
    });
    const result = playTurn(game, [
      [r1, r2, r3, r4], // changed a set on the table
      [b10, b11, b12],
    ]);
    expect(result.ok).toBe(false);
  });

  test('after melding, small plays onto the table are fine', () => {
    const game = handBuiltGame({
      rack: [r4, r7],
      board: [[r1, r2, r3]],
      hasMelded: true,
    });
    const result = playTurn(game, [[r1, r2, r3, r4]]); // just 4 points
    expect(result.ok).toBe(true);
  });
});

// When the pool is empty, drawing is just passing. If everyone passes in a
// row, nobody can play, so the game ends: the lowest rack penalty wins.
describe('game end when the pool is empty', () => {
  test('a new game starts with no passes', () => {
    expect(createGame(twoPlayers).passesInARow).toBe(0);
  });

  test('drawing a real tile resets the count', () => {
    const game = { ...createGame(twoPlayers), passesInARow: 1 };
    expect(drawTile(game).passesInARow).toBe(0);
  });

  test('passing with an empty pool adds one', () => {
    const game = handBuiltGame({ rack: [r4], board: [[r1, r2, r3]] });
    const next = drawTile(game);
    expect(next.passesInARow).toBe(1);
    expect(next.winner).toBe(null); // Bot 1 hasn't passed yet
  });

  test('a legal play resets the count', () => {
    const game = {
      ...handBuiltGame({ rack: [r4, r7], board: [[r1, r2, r3]] }),
      passesInARow: 1,
    };
    const result = playTurn(game, [[r1, r2, r3, r4]]);
    expect(result.game.passesInARow).toBe(0);
  });

  test('ends when everyone has passed; the lowest rack penalty wins', () => {
    // You hold 4 + 7 = 11. Bot 1 holds r10 = 10. Bot 1 already passed.
    const game = {
      ...handBuiltGame({ rack: [r4, r7], board: [[r1, r2, r3]] }),
      passesInARow: 1,
    };
    const next = drawTile(game); // you pass too: 2 passes, 2 players
    expect(next.passesInARow).toBe(2);
    expect(next.winner).toBe(1); // Bot 1, with the lower penalty
  });
});
