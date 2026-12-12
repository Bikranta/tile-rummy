// stats.ts — questions we ask the database about finished games.
//   myStats     — one player's record, from ALL their games (online + solo)
//   leaderboard — the best players, from ONLINE games only (option B: the
//                 server saw those games happen, so nobody can fake them)
//
// About `::int`: Postgres counts and sums with very big numbers ("bigint"),
// which arrive in JavaScript as text, to be safe. Our numbers are small, so
// we turn them back into normal integers right in the SQL.

import type { Queryable } from './db/migrate.ts';
import type { Stats, Leader } from '../shared/protocol.ts';

export async function myStats(
  db: Queryable,
  profileId: string,
): Promise<Stats> {
  const result = await db.query<Stats>(
    `SELECT
       COUNT(*)::int                                        AS "games",
       COUNT(*) FILTER (WHERE gp.won)::int                  AS "wins",
       COALESCE(SUM(gp.score), 0)::int                      AS "points",
       COUNT(*) FILTER (WHERE g.mode = 'online')::int       AS "onlineGames"
     FROM game_players gp
     JOIN games g ON g.id = gp.game_id
     WHERE gp.profile_id = $1`,
    [profileId],
  );
  return result.rows[0];
}

const LEADERBOARD_SIZE = 10;

export async function leaderboard(db: Queryable): Promise<Leader[]> {
  const result = await db.query<Leader>(
    `SELECT
       p.name                               AS "name",
       COUNT(*)::int                        AS "games",
       COUNT(*) FILTER (WHERE gp.won)::int  AS "wins",
       SUM(gp.score)::int                   AS "points"
     FROM game_players gp
     JOIN games g    ON g.id = gp.game_id
     JOIN profiles p ON p.id = gp.profile_id
     WHERE g.mode = 'online'
     GROUP BY p.id, p.name
     ORDER BY "wins" DESC, "points" DESC
     LIMIT $1`,
    [LEADERBOARD_SIZE],
  );
  return result.rows;
}
