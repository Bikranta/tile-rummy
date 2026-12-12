import { describe, test, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { migrate } from './db/migrate.ts';
import { createProfile } from './profiles.ts';
import {
  resultsOf,
  saveGame,
  saveSoloReport,
  isPlausibleSoloReport,
  type Result,
} from './results.ts';
import type { Game, Tile } from '../engine/types.ts';

async function freshDb() {
  const db = new PGlite();
  await migrate(db);
  return db;
}

const tile = (number: number, id: number): Tile => ({
  id,
  color: 'red',
  number,
});

// A finished 3-player game: Bikranta (seat 0) went out; Sam holds a 5 and a 9;
// the bot holds a 12.
const finished: Game = {
  players: [
    { name: 'Bikranta', type: 'human', rack: [], hasMelded: true },
    {
      name: 'Sam',
      type: 'human',
      rack: [tile(5, 1), tile(9, 2)],
      hasMelded: true,
    },
    { name: 'Bot 3', type: 'ai', rack: [tile(12, 3)], hasMelded: true },
  ],
  board: [],
  pool: [],
  currentPlayer: 0,
  winner: 0,
  passesInARow: 0,
};

describe('resultsOf', () => {
  const profiles = ['profile-bikranta', 'profile-sam', 'profile-bot?'];
  const results = resultsOf(finished, (player) => profiles[player]);

  test('the winner won, with everyone else’s penalties', () => {
    expect(results[0]).toMatchObject({
      name: 'Bikranta',
      won: true,
      score: 26,
    });
  });

  test('the others lost, with minus their rack penalty', () => {
    expect(results[1]).toMatchObject({ name: 'Sam', won: false, score: -14 });
    expect(results[2]).toMatchObject({ won: false, score: -12 });
  });

  test('people get their profile; bots never do', () => {
    expect(results[0].profileId).toBe('profile-bikranta');
    expect(results[2]).toMatchObject({ isBot: true, profileId: null });
  });
});

describe('saveGame', () => {
  test('saves the game and one row per player', async () => {
    const db = await freshDb();
    const { id: bikranta } = await createProfile(db, 'Bikranta');
    const results = resultsOf(finished, (p) => (p === 0 ? bikranta : null));

    const gameId = await saveGame(db, 'online', results);

    const rows = await db.query<{ name: string; won: boolean; score: number }>(
      'SELECT name, won, score FROM game_players WHERE game_id = $1 ORDER BY seat',
      [gameId],
    );
    expect(rows.rows).toEqual([
      { name: 'Bikranta', won: true, score: 26 },
      { name: 'Sam', won: false, score: -14 },
      { name: 'Bot 3', won: false, score: -12 },
    ]);
  });

  test('ALL OR NOTHING: if one row fails, nothing is saved', async () => {
    const db = await freshDb();
    const bad: Result[] = [
      {
        seat: 0,
        profileId: null,
        name: 'Bot 1',
        isBot: true,
        score: 5,
        won: true,
      },
      // a profile that doesn't exist → the foreign key refuses this row
      {
        seat: 1,
        profileId: '00000000-0000-4000-8000-000000000000',
        name: 'Ghost',
        isBot: false,
        score: -5,
        won: false,
      },
    ];
    await expect(saveGame(db, 'online', bad)).rejects.toThrow(/foreign key/);

    const games = await db.query('SELECT * FROM games');
    const players = await db.query('SELECT * FROM game_players');
    expect(games.rows).toEqual([]); // the game row was rolled back too
    expect(players.rows).toEqual([]); // and so was Bot 1's row
  });
});

describe('solo reports', () => {
  test('a believable report is saved as a solo game', async () => {
    const db = await freshDb();
    const { id } = await createProfile(db, 'Bikranta');
    const report = { won: true, score: 41, players: 3 };
    expect(await saveSoloReport(db, id, 'Bikranta', report)).toBe(true);
    const rows = await db.query(
      `SELECT g.mode, p.won, p.score FROM games g
       JOIN game_players p ON p.game_id = g.id`,
    );
    expect(rows.rows).toEqual([{ mode: 'solo', won: true, score: 41 }]);
  });

  test('impossible or malformed reports are refused (never trust the client)', () => {
    expect(isPlausibleSoloReport({ won: true, score: 41, players: 3 })).toBe(
      true,
    );
    expect(
      isPlausibleSoloReport({ won: true, score: 999999, players: 3 }),
    ).toBe(false);
    expect(isPlausibleSoloReport({ won: true, score: 4.5, players: 3 })).toBe(
      false,
    );
    expect(isPlausibleSoloReport({ won: true, score: '41', players: 3 })).toBe(
      false,
    );
    expect(isPlausibleSoloReport({ won: 'yes', score: 41, players: 3 })).toBe(
      false,
    );
    expect(isPlausibleSoloReport({ won: true, score: 41, players: 9 })).toBe(
      false,
    );
    expect(isPlausibleSoloReport(null)).toBe(false);
  });
});
