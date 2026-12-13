import { describe, test, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { migrate } from './migrate.ts';

// Each test gets its own brand-new, empty database in memory.
async function freshDb() {
  const db = new PGlite();
  await migrate(db);
  return db;
}

const PROFILE = '00000000-0000-4000-8000-000000000001';

describe('migrate', () => {
  test('creates the tables', async () => {
    const db = await freshDb();
    const result = await db.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' ORDER BY table_name`,
    );
    expect(result.rows.map((r) => r.table_name)).toEqual([
      'game_players',
      'games',
      'profiles',
      'rooms',
      'schema_migrations',
    ]);
  });

  test('running it again changes nothing', async () => {
    const db = await freshDb();
    expect(await migrate(db)).toEqual([]);
  });

  test('a result must belong to a real game (foreign key)', async () => {
    const db = await freshDb();
    await expect(
      db.query(
        `INSERT INTO game_players (game_id, seat, name, is_bot, score, won)
         VALUES (999, 0, 'Ghost', false, 0, false)`,
      ),
    ).rejects.toThrow(/foreign key/);
  });

  test('a result must belong to a real profile, or none (bots)', async () => {
    const db = await freshDb();
    await db.query(`INSERT INTO games (mode) VALUES ('online')`);
    // a bot: no profile — fine
    await db.query(
      `INSERT INTO game_players (game_id, seat, profile_id, name, is_bot, score, won)
       VALUES (1, 0, NULL, 'Bot 2', true, -10, false)`,
    );
    // a profile that doesn't exist — refused
    await expect(
      db.query(
        `INSERT INTO game_players (game_id, seat, profile_id, name, is_bot, score, won)
         VALUES (1, 1, $1, 'Nobody', false, 10, true)`,
        [PROFILE],
      ),
    ).rejects.toThrow(/foreign key/);
  });

  test('deleting a game deletes its results too (ON DELETE CASCADE)', async () => {
    const db = await freshDb();
    await db.query(`INSERT INTO games (mode) VALUES ('solo')`);
    await db.query(
      `INSERT INTO game_players (game_id, seat, name, is_bot, score, won)
       VALUES (1, 0, 'Bot 1', true, 5, true)`,
    );
    await db.query('DELETE FROM games WHERE id = 1');
    const left = await db.query('SELECT * FROM game_players');
    expect(left.rows).toEqual([]);
  });

  test("a game's mode must be 'online' or 'solo' (CHECK)", async () => {
    const db = await freshDb();
    await expect(
      db.query(`INSERT INTO games (mode) VALUES ('cheating')`),
    ).rejects.toThrow(/check constraint/);
  });
});
