// bench.ts — races the current bot (chooseBoard) against an earlier bot over
// many 2-player games, and reports who wins.
// Run it with: npm run bench                 (1000 games vs the step-4 bot)
//              npm run bench -- 5000         (more games)
//              npm run bench -- 1000 basic   (vs the very first bot)
//
// Fairness:
//   - Each deal is played TWICE, the new bot sitting in seat 0 and then seat 1,
//     so neither bot gets the luckier tiles or the first move more often.
//   - The deals come from SEEDED randomness: the same "random" deals every run.
//     So if the result changes, the BOT changed — not the luck.

import { createGame } from '../engine/game.js';
import {
  playBotTurn,
  chooseBoard,
  basicChooseBoard,
  borrowChooseBoard,
} from '../engine/bot.js';
import { finalScores } from '../engine/points.js';

// A tiny seeded random number generator ("mulberry32"): give it the same
// seed and it produces the same sequence of numbers between 0 and 1.
function seededRandom(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GAMES = Number(process.argv[2] ?? 1000);
const BASELINES = { basic: basicChooseBoard, borrow: borrowChooseBoard };
const baselineName = (process.argv[3] ?? 'borrow') as keyof typeof BASELINES;
const baseline = BASELINES[baselineName];
if (baseline === undefined)
  throw new Error(`Unknown baseline: ${baselineName}`);
const MAX_TURNS = 2000; // safety net: no game should ever be this long

let newWins = 0;
let newPoints = 0; // the new bot's total score (see finalScores)
let emptiedRack = 0; // games that ended with someone playing all their tiles
let totalTurns = 0;

const started = Date.now();
for (let g = 0; g < GAMES; g++) {
  const newSeat = g % 2; // the new bot alternates seats...
  const deal = Math.floor(g / 2); // ...on each deal, which is used twice
  const strategies =
    newSeat === 0 ? [chooseBoard, baseline] : [baseline, chooseBoard];

  let game = createGame(
    [
      { name: 'A', type: 'ai' },
      { name: 'B', type: 'ai' },
    ],
    seededRandom(deal + 1),
  );
  let turns = 0;
  while (game.winner === null && turns < MAX_TURNS) {
    game = playBotTurn(game, strategies[game.currentPlayer]);
    turns++;
  }
  if (game.winner === null) throw new Error(`Game ${g} never ended`);

  if (game.winner === newSeat) newWins++;
  newPoints += finalScores(game)[newSeat];
  if (game.players[game.winner].rack.length === 0) emptiedRack++;
  totalTurns += turns;
}

const percent = (n: number) => `${((100 * n) / GAMES).toFixed(1)}%`;
console.log(
  `${GAMES} games, new bot vs. the ${baselineName} bot (${Date.now() - started} ms)`,
);
console.log(`  new bot won:          ${percent(newWins)}  (${newWins} games)`);
console.log(
  `  new bot's avg score:  ${(newPoints / GAMES).toFixed(1)} per game`,
);
console.log(
  `  someone went out:     ${percent(emptiedRack)}  (the rest ended blocked)`,
);
console.log(`  avg game length:      ${(totalTurns / GAMES).toFixed(0)} turns`);
