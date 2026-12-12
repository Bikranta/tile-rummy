// postgres.ts — a connection to a REAL Postgres server (the hosted one, when
// deployed), shaped exactly like our Db type — so the rest of the server
// can't tell it apart from PGlite.
//
// A real server is shared by many players at once, so we use a POOL: a few
// open connections that requests take turns using. That's faster than
// opening a new connection for every query.

import pg from 'pg';
import type { Db, Queryable } from './migrate.ts';

export type PostgresDb = Db & { close(): Promise<void> };

export function postgresDb(
  connectionString: string,
  options: { max?: number } = {},
): PostgresDb {
  const pool = new pg.Pool({ connectionString, max: options.max ?? 5 });

  // Wraps anything that can run queries (the pool, or one connection).
  function queryable(runner: pg.Pool | pg.PoolClient): Queryable {
    return {
      async query<Row>(sql: string, params?: unknown[]) {
        const result = await runner.query(sql, params);
        return { rows: result.rows as Row[] };
      },
      async exec(sql: string) {
        await runner.query(sql);
      },
    };
  }

  return {
    ...queryable(pool),

    // A transaction must use ONE connection from start to finish: with a
    // pool, BEGIN might otherwise go to one connection and COMMIT to another.
    // So we borrow a connection, use it for the whole transaction, and give
    // it back at the end — whatever happens.
    async transaction(work) {
      const connection = await pool.connect();
      try {
        await connection.query('BEGIN');
        const result = await work(queryable(connection));
        await connection.query('COMMIT');
        return result;
      } catch (error) {
        await connection.query('ROLLBACK');
        throw error;
      } finally {
        connection.release(); // `finally` runs whether it worked or not
      }
    },

    close: () => pool.end(),
  };
}
