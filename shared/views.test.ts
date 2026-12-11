import { describe, test, expect } from 'vitest';
import { gameViewFor } from './views.ts';
import { createGame } from '../engine/game.js';
import type { Game } from '../engine/types.ts';

// A real 3-player game, dealt the same way every time.
const game: Game = createGame(
  [
    { name: 'Bikranta', type: 'human' },
    { name: 'Sam', type: 'human' },
    { name: 'Bot 2', type: 'ai' },
  ],
  () => 0,
);

// Every tile id that appears ANYWHERE in a message, found the way an
// attacker would: by reading the raw text that travels over the network.
function idsSentIn(message: unknown): Set<number> {
  const text = JSON.stringify(message);
  return new Set([...text.matchAll(/"id":(\d+)/g)].map((m) => Number(m[1])));
}

describe('gameViewFor', () => {
  test('gives you your own rack', () => {
    const view = gameViewFor(game, 1);
    expect(view.mySeat).toBe(1);
    expect(view.myRack).toEqual(game.players[1].rack);
  });

  test('shows how many tiles others have, but not which', () => {
    const view = gameViewFor(game, 1);
    expect(view.players[0].tileCount).toBe(14);
    expect(view.players[0].rack).toBe(null);
    expect(view.players[2].rack).toBe(null);
  });

  test('shows only how many tiles are in the pool', () => {
    expect(gameViewFor(game, 1).poolCount).toBe(game.pool.length);
  });

  test('LEAK TEST: no other rack or pool tile is anywhere in the message', () => {
    const sent = idsSentIn(gameViewFor(game, 1));
    const secrets = [
      ...game.players[0].rack,
      ...game.players[2].rack,
      ...game.pool,
    ];
    for (const tile of secrets) {
      expect(sent.has(tile.id)).toBe(false);
    }
  });

  test('once the game is over, everyone shows their rack', () => {
    const over: Game = { ...game, winner: 2 };
    const view = gameViewFor(over, 1);
    expect(view.players[0].rack).toEqual(game.players[0].rack);
    expect(view.players[2].rack).toEqual(game.players[2].rack);
  });
});
