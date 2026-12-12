import { describe, test, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { migrate } from './db/migrate.ts';
import {
  hashSecret,
  createProfile,
  verifyProfile,
  renameProfile,
} from './profiles.ts';

async function freshDb() {
  const db = new PGlite();
  await migrate(db);
  return db;
}

describe('hashSecret', () => {
  test('the same secret always gives the same hash', () => {
    expect(hashSecret('abc')).toBe(hashSecret('abc'));
  });

  test('different secrets give different hashes', () => {
    expect(hashSecret('abc')).not.toBe(hashSecret('abd'));
  });

  test('is a 64-character scramble, nothing like the secret', () => {
    const hash = hashSecret('my-secret');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain('my-secret');
  });
});

describe('profiles', () => {
  test('a new profile gets an id and a long random secret', async () => {
    const db = await freshDb();
    const { id, secret } = await createProfile(db, 'Bikranta');
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(secret.length).toBeGreaterThanOrEqual(40);
  });

  test('LEAK TEST: the database never holds the secret itself', async () => {
    const db = await freshDb();
    const { secret } = await createProfile(db, 'Bikranta');
    const everything = await db.query('SELECT * FROM profiles');
    expect(JSON.stringify(everything.rows)).not.toContain(secret);
  });

  test('the right secret proves it is you', async () => {
    const db = await freshDb();
    const { id, secret } = await createProfile(db, 'Bikranta');
    expect(await verifyProfile(db, id, secret)).toBe(true);
  });

  test('a wrong secret, or an unknown profile, proves nothing', async () => {
    const db = await freshDb();
    const { id } = await createProfile(db, 'Bikranta');
    expect(await verifyProfile(db, id, 'guess')).toBe(false);
    expect(
      await verifyProfile(db, '00000000-0000-4000-8000-000000000000', 'x'),
    ).toBe(false);
  });

  test('nonsense from a tampered phone proves nothing (and does not crash)', async () => {
    const db = await freshDb();
    expect(await verifyProfile(db, 'not-a-uuid', 'x')).toBe(false);
    expect(await verifyProfile(db, 42, null)).toBe(false);
  });

  test('a profile can change its display name', async () => {
    const db = await freshDb();
    const { id } = await createProfile(db, 'Bikranta');
    await renameProfile(db, id, 'B-Rad');
    const row = await db.query<{ name: string }>(
      'SELECT name FROM profiles WHERE id = $1',
      [id],
    );
    expect(row.rows[0].name).toBe('B-Rad');
  });
});
