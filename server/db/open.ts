// open.ts — opens the database the server uses, and brings its tables up to date.
//   DATABASE_URL set (deployed): a real hosted Postgres. The URL contains the
//     database's password, so it's a SECRET: it lives only in the host's
//     environment variables — never in the code, never on GitHub.
//   Otherwise (your computer): PGlite, saved in the .data/ folder.

import { PGlite } from '@electric-sql/pglite';
import { migrate, type Db } from './migrate.ts';
import { postgresDb } from './postgres.ts';

const DATA_DIR = process.env.DATA_DIR ?? '.data/db';

export async function openDatabase(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  const db: Db = url ? postgresDb(url) : new PGlite(DATA_DIR);
  const ran = await migrate(db);
  if (ran.length > 0) console.log(`database: ran ${ran.join(', ')}`);
  // Never print the URL itself — it contains the password.
  console.log(`database: ready (${url ? 'hosted Postgres' : DATA_DIR})`);
  return db;
}
