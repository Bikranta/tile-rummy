// migrate.ts — brings a database's tables up to date by running the SQL
// files in ./migrations that it hasn't run yet, in order (001, 002, …).
// It remembers what it ran in a table called schema_migrations, so running
// it again does nothing — every database ends up with the same shape.

import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// What we need from a database. PGlite (local and tests) fits this, and
// so will the real Postgres connection (step 6).
export type Queryable = {
  query<Row = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<{ rows: Row[] }>;
  exec(sql: string): Promise<unknown>; // runs several statements at once
};

export type Db = Queryable & {
  // Runs `work` as ONE transaction: if it finishes, everything it wrote is
  // saved together; if it throws, everything it wrote is undone.
  transaction<T>(work: (tx: Queryable) => Promise<T>): Promise<T>;
};

const MIGRATIONS_DIR = fileURLToPath(new URL('./migrations/', import.meta.url));

// Returns the names of the migrations it ran (empty if already up to date).
export async function migrate(
  db: Db,
  dir: string = MIGRATIONS_DIR,
): Promise<string[]> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name       TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
  const done = await db.query<{ name: string }>(
    'SELECT name FROM schema_migrations',
  );
  const alreadyRun = new Set(done.rows.map((row) => row.name));

  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  const ran: string[] = [];
  for (const file of files) {
    if (alreadyRun.has(file)) continue;
    const sql = await readFile(`${dir}/${file}`, 'utf8');
    // A TRANSACTION: either the whole migration happens, or none of it does.
    // If any statement fails, ROLLBACK undoes the ones before it.
    await db.exec('BEGIN');
    try {
      await db.exec(sql);
      await db.query('INSERT INTO schema_migrations (name) VALUES ($1)', [
        file,
      ]);
      await db.exec('COMMIT');
    } catch (error) {
      await db.exec('ROLLBACK');
      throw new Error(`Migration ${file} failed: ${(error as Error).message}`);
    }
    ran.push(file);
  }
  return ran;
}
