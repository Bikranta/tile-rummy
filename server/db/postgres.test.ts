// Tests for the REAL-Postgres connection code (postgres.ts), using PGlite
// pretending to be a Postgres server on a network port — so `pg` talks to it
// exactly as it would talk to the hosted database.

import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { postgresDb, type PostgresDb } from './postgres.ts';
import { migrate } from './migrate.ts';
import { createProfile } from '../profiles.ts';
import { saveGame } from '../results.ts';
import { myStats } from '../stats.ts';

const PORT = 50000 + Math.floor(Math.random() * 10000); // avoid clashes
let server: PGLiteSocketServer;
let db: PostgresDb;

beforeAll(async () => {
  server = new PGLiteSocketServer({ db: new PGlite(), port: PORT });
  await server.start();
  // One connection: the test server only accepts one at a time.
  db = postgresDb(`postgres://postgres@127.0.0.1:${PORT}/postgres`, { max: 1 });
  await migrate(db);
});

afterAll(async () => {
  await db.close();
  await server.stop();
});

describe('postgresDb (talking to a real Postgres server)', () => {
  test('runs queries and returns rows', async () => {
    const result = await db.query<{ answer: number }>('SELECT 6 * 7 AS answer');
    expect(result.rows).toEqual([{ answer: 42 }]);
  });

  test('the whole game-saving path works through it', async () => {
    const { id } = await createProfile(db, 'Bikranta');
    await saveGame(db, 'solo', [
      {
        seat: 0,
        profileId: id,
        name: 'Bikranta',
        isBot: false,
        score: 30,
        won: true,
      },
    ]);
    expect(await myStats(db, id)).toMatchObject({
      games: 1,
      wins: 1,
      points: 30,
    });
  });

  test('a failing transaction is completely undone', async () => {
    const before = await db.query<{ n: number }>(
      'SELECT COUNT(*)::int AS n FROM games',
    );
    await expect(
      db.transaction(async (tx) => {
        await tx.query(`INSERT INTO games (mode) VALUES ('online')`);
        await tx.query(`INSERT INTO games (mode) VALUES ('nonsense')`); // CHECK fails
      }),
    ).rejects.toThrow(/check constraint/);
    const after = await db.query<{ n: number }>(
      'SELECT COUNT(*)::int AS n FROM games',
    );
    expect(after.rows[0].n).toBe(before.rows[0].n); // the first insert was undone too
  });
});
