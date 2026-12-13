// roomStore.ts — saving open rooms (and their games in progress) to the
// database, and loading them back after a restart.

import type { Queryable } from './db/migrate.ts';
import type { Room } from './rooms.ts';

// Everything we need to bring a room back exactly as it was.
export type SavedRoom = {
  room: Room;
  // Whose profile sat in each player's seat when the game started (or null),
  // and whether the finished game was already saved to the stats.
  profilesAtStart: (string | null)[] | null;
  resultSaved: boolean;
};

// Rooms nobody touched for this long are considered abandoned.
const ABANDONED_AFTER_HOURS = 24;

// Save (or update) one room. "INSERT … ON CONFLICT … DO UPDATE" is an UPSERT:
// insert a new row, or — if one with this code already exists — update it.
export async function saveRoom(db: Queryable, saved: SavedRoom) {
  await db.query(
    `INSERT INTO rooms (code, state, updated_at) VALUES ($1, $2, now())
     ON CONFLICT (code) DO UPDATE SET state = $2, updated_at = now()`,
    [saved.room.code, JSON.stringify(saved)],
  );
}

export async function deleteRoom(db: Queryable, code: string) {
  await db.query('DELETE FROM rooms WHERE code = $1', [code]);
}

// Every room worth bringing back. Abandoned ones are cleared out first.
export async function loadRooms(db: Queryable): Promise<SavedRoom[]> {
  await db.query(
    `DELETE FROM rooms WHERE updated_at < now() - make_interval(hours => $1)`,
    [ABANDONED_AFTER_HOURS],
  );
  const result = await db.query<{ state: SavedRoom }>(
    'SELECT state FROM rooms ORDER BY code',
  );
  return result.rows.map((row) => row.state);
}
