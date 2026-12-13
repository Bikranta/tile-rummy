import { describe, test, expect } from 'vitest';
import {
  findGroups,
  findRuns,
  chooseBoard,
  basicChooseBoard,
  playBotTurn,
  jokerCompletes,
  pickSetsWithJokers,
  allCandidateSets,
  bestSets,
  borrowableTiles,
  leftoverSets,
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

describe('bestSets (searching for the best combination)', () => {
  const r6 = tile('red', 6, 40);
  const r8 = tile('red', 8, 41);
  const r9 = tile('red', 9, 42);
  const b9 = tile('blue', 9, 43);
  const k9 = tile('black', 9, 44);
  const o9 = tile('orange', 9, 45);
  const b6 = tile('blue', 6, 46);
  const k6 = tile('black', 6, 47);

  test('finds sub-runs and sub-groups as candidates', () => {
    const candidates = allCandidateSets([r7, r8, r9, b9, k9, o9]);
    expect(candidates).toContainEqual([r7, r8, r9]);
    expect(candidates).toContainEqual([r9, b9, k9, o9]); // the group of 4
    expect(candidates).toContainEqual([b9, k9, o9]); // ...and a group of 3 inside it
  });

  test('finds two sets when the tiles allow it', () => {
    // red 6 is wanted by BOTH the 6s group and the run 6-7-8-9. Best:
    // group 6-6-6 plus run 7-8-9 — 6 tiles.
    const rack = [r6, b6, k6, r7, r8, r9, b9];
    expect(bestSets(rack).flat().length).toBe(6);
  });

  test('plays more tiles than greedy when the greedy choice blocks others', () => {
    // r6 r7 r8 r9 + b9 k9: greedy takes the whole run 6-7-8-9 (4 tiles), and
    // the two 9s are stuck. Better: run 6-7-8 AND group 9-9-9 = 6 tiles.
    const rack = [r6, r7, r8, r9, b9, k9];
    expect(pickSetsWithJokers(rack).flat().length).toBe(4);
    expect(bestSets(rack).flat().length).toBe(6);
  });

  test('never uses a tile twice, and every set is valid', () => {
    const rack = [r6, b6, k6, r7, r8, r9, b9, k9, o9, joker(104)];
    const best = bestSets(rack);
    const ids = best.flat().map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const set of best) expect(isValidSet(set)).toBe(true);
  });

  test('a huge rack still finishes quickly (the search budget)', () => {
    const bag = [];
    for (const color of ['red', 'blue', 'orange', 'black']) {
      for (let n = 1; n <= 13; n++) bag.push(tile(color, n, bag.length + 100));
    }
    const start = Date.now();
    bestSets(bag); // 52 tiles: far too many to try every combination
    expect(Date.now() - start).toBeLessThan(1000);
  });
});

describe('borrowing from the table', () => {
  const r9 = tile('red', 9, 50);
  const r10 = tile('red', 10, 51);
  const r11 = tile('red', 11, 52);
  const r12 = tile('red', 12, 53);
  const b9 = tile('blue', 9, 54);
  const k9 = tile('black', 9, 55);
  const r5 = tile('red', 5, 56);
  const b5 = tile('blue', 5, 57);
  const o5 = tile('orange', 5, 58);
  const k5 = tile('black', 5, 59);

  test('the ends of a run of 4 can be borrowed, not the middle', () => {
    const borrowable = borrowableTiles([[r9, r10, r11, r12]]);
    expect(borrowable.map((b) => b.tile)).toEqual([r9, r12]);
  });

  test('any tile of a group of 4 can be borrowed', () => {
    expect(borrowableTiles([[r5, b5, o5, k5]]).length).toBe(4);
  });

  test('nothing can be borrowed from a set of 3', () => {
    expect(
      borrowableTiles([
        [r9, r10, r11],
        [r5, b5, o5],
      ]),
    ).toEqual([]);
  });

  test('borrows the red 9 to make a group with its own 9s', () => {
    const game = botGame({
      rack: [b9, k9],
      board: [[r9, r10, r11, r12]],
      hasMelded: true,
    });
    const next = playBotTurn(game);
    expect(next.players[0].rack).toEqual([]); // played both 9s — and won!
    expect(next.winner).toBe(0);
    expect(next.board).toContainEqual([r10, r11, r12]);
  });

  test('never touches the table before its first meld (rule 5)', () => {
    const game = botGame({ rack: [b9, k9], board: [[r9, r10, r11, r12]] });
    expect(chooseBoard(game)).toBe(null); // so it draws
  });
});

describe('step 5: splitting runs, and saving jokers', () => {
  const run = [3, 4, 5, 6, 7, 8, 9].map((n) => tile('blue', n, 300 + n));
  const [b3, b4, b5, b6, b7, b8, b9] = run;

  test('taking an end leaves the rest of a run', () => {
    expect(leftoverSets(run, new Set([b3.id]))).toEqual([
      [b4, b5, b6, b7, b8, b9],
    ]);
  });

  test('taking a middle tile SPLITS a long run into two valid runs', () => {
    expect(leftoverSets(run, new Set([b6.id]))).toEqual([
      [b3, b4, b5],
      [b7, b8, b9],
    ]);
  });

  test('leftovers that cannot stay on the table are refused', () => {
    expect(leftoverSets(run, new Set([b4.id, b8.id]))).toBe(null); // 3 · 5 6 7 · 9
  });

  test('a melded bot keeps its joker when it can play without it', () => {
    const r5 = tile('red', 5, 401);
    const r6 = tile('red', 6, 402);
    const r7 = tile('red', 7, 403);
    const j = joker(404);
    const game = botGame({ rack: [r5, r6, r7, j, r2], hasMelded: true });
    const board = chooseBoard(game);
    expect(board).toContainEqual([r5, r6, r7]);
    expect(board.flat()).not.toContainEqual(j); // the joker stays in the rack
  });

  test('a melded bot DRAWS rather than spend its joker on an ordinary play', () => {
    const r5 = tile('red', 5, 401);
    const r6 = tile('red', 6, 402);
    const j = joker(404);
    const game = botGame({ rack: [r5, r6, j, r2, k13], hasMelded: true });
    expect(chooseBoard(game)).toBe(null); // 5 6 ★ would work, but it waits
  });

  test('...but uses the joker to GO OUT', () => {
    const r5 = tile('red', 5, 401);
    const r6 = tile('red', 6, 402);
    const j = joker(404);
    const game = botGame({ rack: [r5, r6, j], hasMelded: true });
    const next = playBotTurn(game);
    expect(next.players[0].rack).toEqual([]);
    expect(next.winner).toBe(0);
  });

  test('...and uses jokers to make its first meld', () => {
    const j = joker(404);
    const game = botGame({ rack: [b11, b12, j, r2] }); // 11 12 ★ = 36
    expect(chooseBoard(game)).toEqual([[b11, b12, j]]);
  });
});
