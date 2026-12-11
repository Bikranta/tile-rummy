import { describe, test, expect } from 'vitest';
import {
  findGroups,
  findRuns,
  chooseBoard,
  basicChooseBoard,
  playBotTurn,
  jokerCompletes,
  pickSetsWithJokers,
} from './bot.js';
import { tile, joker } from './testHelpers.js';
import { isValidSet } from './sets.js';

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

describe('jokers', () => {
  const r5 = tile('red', 5, 31);
  const r6 = tile('red', 6, 32);
  const r8 = tile('red', 8, 33);
  const r9 = tile('red', 9, 34);
  const j = joker(104);

  test('a joker completes two tiles in a row, or with one gap', () => {
    expect(jokerCompletes(r5, r6)).toBe(true); // 5 6 ★
    expect(jokerCompletes(r6, r8)).toBe(true); // 6 ★ 8
  });

  test('a joker completes two colors of the same number', () => {
    expect(jokerCompletes(r7, b7)).toBe(true); // 🔴7 🔵7 ★
  });

  test('one joker cannot bridge a bigger gap, a copy, or different colors', () => {
    expect(jokerCompletes(r5, r8)).toBe(false); // 5 _ _ 8 needs 2 jokers
    expect(jokerCompletes(r7, r7b)).toBe(false); // the same tile twice
    expect(jokerCompletes(r5, b10)).toBe(false);
  });

  test('uses a joker to complete a pair', () => {
    expect(pickSetsWithJokers([r5, r6, j, b10])).toEqual([[r5, r6, j]]);
  });

  test('can make a first meld that needs a joker — the first bot cannot', () => {
    const game = botGame({ rack: [b11, b12, j, r2] }); // 11 12 ★ = 11+12+13 = 36 (a joker counts high)
    expect(chooseBoard(game)).toEqual([[b11, b12, j]]);
    expect(basicChooseBoard(game)).toBe(null);
  });

  test('every set it makes is valid', () => {
    const rack = [r5, r6, r8, r9, b7, r7, j, joker(105)];
    for (const set of pickSetsWithJokers(rack)) {
      expect(isValidSet(set)).toBe(true);
    }
  });
});
