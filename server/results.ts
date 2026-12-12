// results.ts — turning a finished game into saved results.

import { finalScores } from '../engine/points.js';
import type { Game } from '../engine/types.ts';
import type { Db } from './db/migrate.ts';

// One player's result, ready to be saved as a row in game_players.
export type Result = {
  seat: number;
  profileId: string | null; // null for bots (and anyone not signed in)
  name: string;
  isBot: boolean;
  score: number;
  won: boolean;
};

// The results of a finished game, one per player.
//   profileIdOf(player) — whose profile played this seat (or null)
export function resultsOf(
  game: Game,
  profileIdOf: (player: number) => string | null,
): Result[] {
  const scores: number[] = finalScores(game);
  return game.players.map((player, i) => ({
    seat: i,
    profileId: player.type === 'ai' ? null : profileIdOf(i),
    name: player.name,
    isBot: player.type === 'ai',
    score: scores[i],
    won: i === game.winner, // compare a seat with a seat
  }));
}

// Save a finished game and all its results — as ONE transaction, so the
// database never ends up with half a game. Returns the new game's id.
export async function saveGame(
  db: Db,
  mode: 'online' | 'solo',
  results: Result[],
): Promise<number> {
  return db.transaction(async (tx) => {
    // RETURNING id: the database tells us the id it just picked for the game.
    const game = await tx.query<{ id: number }>(
      'INSERT INTO games (mode) VALUES ($1) RETURNING id',
      [mode],
    );
    const gameId = game.rows[0].id;
    for (const r of results) {
      await tx.query(
        `INSERT INTO game_players (game_id, seat, profile_id, name, is_bot, score, won)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [gameId, r.seat, r.profileId, r.name, r.isBot, r.score, r.won],
      );
    }
    return gameId;
  });
}
