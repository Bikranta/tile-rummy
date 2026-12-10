import { describe, test, expect } from 'vitest';
import { findGroups, findRuns, chooseBoard, playBotTurn } from './bot.js';
import { tile, joker } from './testHelpers.js';

const r7 = tile('red', 7, 1);
const r7b = tile('red', 7, 2); // the second red 7
const b7 = tile('blue', 7, 3);
const o7 = tile('orange', 7, 4);
const k7 = tile('black', 7, 5);
const b10 = tile('blue', 10, 6);
const b11 = tile('blue', 11, 7);
const b12 = tile('blue', 12, 8);
const r2 = tile('red', 2, 9);
const k13 = tile('black', 13, 10);

describe('findGroups', () => {
  test('finds 3 of a number in different colors', () => {
    expect(findGroups([r7, b10, b7, o7])).toEqual([[r7, b7, o7]]);
  });

  test('finds a group of 4', () => {
    expect(findGroups([r7, b7, o7, k7])).toEqual([[r7, b7, o7, k7]]);
  });

  test('uses only one tile of each color', () => {
    expect(findGroups([r7, r7b, b7])).toEqual([]); // only 2 different colors
  });

  test('ignores pairs, single tiles and jokers', () => {
    expect(findGroups([r7, b7, joker(), r2])).toEqual([]);
  });
});

describe('findRuns', () => {
  test('finds 3 or more numbers in a row, in one color', () => {
    expect(findRuns([b12, r2, b10, b11])).toEqual([[b10, b11, b12]]);
  });

  test('ignores a sequence of only 2', () => {
    expect(findRuns([b10, b11, r2])).toEqual([]);
  });
});

// A 2-player game where it's the bot's turn (player 0).
function botGame({ rack, board = [], hasMelded = false }) {
  return {
    players: [
      { name: 'Bot', type: 'ai', rack: rack, hasMelded: hasMelded },
      { name: 'You', type: 'human', rack: [r2], hasMelded: true },
    ],
    board: board,
    pool: [k13],
    currentPlayer: 0,
    winner: null,
    passesInARow: 0,
  };
}

describe('chooseBoard', () => {
  test('plays a first meld worth 30 or more', () => {
    const game = botGame({ rack: [b10, b11, b12, r2] }); // 33 points
    expect(chooseBoard(game)).toEqual([[b10, b11, b12]]);
  });

  test("won't play a first meld worth less than 30", () => {
    const game = botGame({ rack: [r7, b7, o7, r2] }); // 21 points
    expect(chooseBoard(game)).toBe(null);
  });

  test('after melding, adds a single tile to a set on the table', () => {
    const game = botGame({
      rack: [k7, r2],
      board: [[r7, b7, o7]],
      hasMelded: true,
    });
    expect(chooseBoard(game)).toEqual([[r7, b7, o7, k7]]);
  });
});

describe('playBotTurn', () => {
  test('makes its play and passes the turn', () => {
    const game = botGame({ rack: [b10, b11, b12, r2] });
    const next = playBotTurn(game);
    expect(next.board).toEqual([[b10, b11, b12]]);
    expect(next.players[0].rack).toEqual([r2]);
    expect(next.currentPlayer).toBe(1);
  });

  test('draws when it has nothing to play', () => {
    const game = botGame({ rack: [r2] });
    const next = playBotTurn(game);
    expect(next.players[0].rack).toEqual([r2, k13]);
    expect(next.currentPlayer).toBe(1);
  });
});
