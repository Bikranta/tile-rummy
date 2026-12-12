// sql-playground.ts — practice SQL on a real Postgres database that lives
// only in memory (PGlite): it disappears when the script ends, so nothing
// here can break anything. Run it with: npm run sql
//
// Try changing the queries and running it again!

import { PGlite } from '@electric-sql/pglite';

const db = new PGlite(); // a brand-new, empty database, in memory

// 1. CREATE TABLE: describe the columns, and what type each one holds.
await db.exec(`
  CREATE TABLE players (
    id    SERIAL PRIMARY KEY,         -- a number the database picks: 1, 2, 3…
    name  TEXT NOT NULL,              -- text; NOT NULL means it must be filled in
    wins  INTEGER NOT NULL DEFAULT 0, -- a whole number; 0 if we don't say
    games INTEGER NOT NULL DEFAULT 0
  )
`);

// 2. INSERT: add rows. The values go in as $1, $2… — never pasted into the
//    SQL text itself (see "SQL injection" in the lesson).
const players = [
  ['Bikranta', 5, 8],
  ['Sam', 2, 7],
  ['Priya', 4, 5],
  ['Alex', 0, 3],
  ['Mei', 3, 3],
];
for (const [name, wins, games] of players) {
  await db.query(
    'INSERT INTO players (name, wins, games) VALUES ($1, $2, $3)',
    [name, wins, games],
  );
}

// 3. SELECT: ask questions. `*` means "every column".
const everyone = await db.query('SELECT * FROM players');
console.log('Everyone:');
console.table(everyone.rows);

// WHERE filters rows; ORDER BY sorts them (DESC = biggest first).
const unbeaten = await db.query(
  'SELECT name, wins, games FROM players WHERE wins = games',
);
console.log('Never lost a game:');
console.table(unbeaten.rows);

// Your turn: everyone with AT LEAST 3 wins, the most wins first.
const top = await db.query(
  'SELECT name, wins FROM players WHERE wins >= 3 ORDER BY wins DESC',
);
console.log('At least 3 wins, best first:');
console.table(top.rows);

// The database can also do maths for you — here, a win rate per player.
const rates = await db.query(`
  SELECT name, ROUND(100.0 * wins / games) AS win_percent
  FROM players
  ORDER BY win_percent DESC
`);
console.log('Win rate:');
console.table(rates.rows);
