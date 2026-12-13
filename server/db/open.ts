// open.ts — opens the database the server uses, and brings its tables up to date.
//   DATABASE_URL set (deployed): a real hosted Postgres. The URL contains the
//     database's password, so it's a SECRET: it lives only in the host's
//     environment variables — never in the code, never on GitHub, never in logs.
//   Otherwise (your computer): PGlite, saved in the .data/ folder.

import { PGlite } from '@electric-sql/pglite';
import { migrate, type Db } from './migrate.ts';
import { postgresDb } from './postgres.ts';

const DATA_DIR = process.env.DATA_DIR ?? '.data/db';

// What's wrong with this connection string, or null if it looks right.
// The answer never includes the string itself: it contains the password.
export function problemWithDatabaseUrl(url: string): string | null {
  if (url !== url.trim()) {
    return 'DATABASE_URL has spaces or line breaks at the start or end.';
  }
  if (!/^postgres(ql)?:\/\//.test(url)) {
    return "DATABASE_URL must start with 'postgresql://' (no 'psql', quotes, or 'DATABASE_URL=' in front).";
  }
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return 'DATABASE_URL is not a valid address (check it was copied in one piece).';
  }
  if (!host.includes('.')) {
    return `DATABASE_URL's server name is "${host}", which isn't a real address (a hosted database looks like "ep-….neon.tech").`;
  }
  return null;
}

export async function openDatabase(): Promise<Db> {
  const url = process.env.DATABASE_URL;

  // PGlite needs about 1 GB of memory: fine on a laptop, far too much for a
  // small hosted server (that's what made the deploys fail). So when hosted —
  // Render sets RENDER=true — insist on a real database instead.
  if (!url && process.env.RENDER) {
    throw new Error(
      'DATABASE_URL is not set. On Render, add it under Environment.',
    );
  }
  if (url) {
    const problem = problemWithDatabaseUrl(url);
    if (problem !== null) throw new Error(problem);
  }

  const db: Db = url ? postgresDb(url) : new PGlite(DATA_DIR);
  const ran = await migrate(db);
  if (ran.length > 0) console.log(`database: ran ${ran.join(', ')}`);
  // Never print the URL itself — it contains the password.
  console.log(`database: ready (${url ? 'hosted Postgres' : DATA_DIR})`);
  return db;
}
