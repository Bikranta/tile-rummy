import { describe, test, expect } from 'vitest';
import { createGame, drawTile } from './game.js';
import { TILES_PER_RACK } from './setup.js';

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
