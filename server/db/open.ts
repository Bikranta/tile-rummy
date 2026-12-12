// open.ts — opens the database the server uses, and brings its tables up to date.
//   On your computer: PGlite, saved in the .data/ folder (kept out of git).
//   When deployed: a real hosted Postgres, via DATABASE_URL (step 6).

import { PGlite } from '@electric-sql/pglite';
import { migrate, type Db } from './migrate.ts';

const DATA_DIR = process.env.DATA_DIR ?? '.data/db';

export async function openDatabase(): Promise<Db> {
  const db = new PGlite(DATA_DIR);
  const ran = await migrate(db);
  if (ran.length > 0) console.log(`database: ran ${ran.join(', ')}`);
  console.log(`database: ready (${DATA_DIR})`);
  return db;
}
