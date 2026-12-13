import { describe, test, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { migrate } from './db/migrate.ts';
import {
  saveRoom,
  deleteRoom,
  loadRooms,
  type SavedRoom,
} from './roomStore.ts';
import { createRoom, type Room } from './rooms.ts';
import { startMatch } from './match.ts';

async function freshDb() {
  const db = new PGlite();
  await migrate(db);
  return db;
}

function aRoomWithAGame(): SavedRoom {
  const rooms = new Map<string, Room>();
  const room = createRoom(
    rooms,
    { id: 's1', name: 'Bikranta', token: 't1' },
    () => 0,
  );
  room.seats[1] = { kind: 'ai' };
  room.match = startMatch(room, () => 0);
  return { room, profilesAtStart: ['profile-1', null], resultSaved: false };
}

describe('roomStore', () => {
  test('a saved room comes back exactly as it was — game and all', async () => {
    const db = await freshDb();
    const saved = aRoomWithAGame();
    await saveRoom(db, saved);
    expect(await loadRooms(db)).toEqual([saved]);
  });

  test('saving again UPDATES the room instead of adding a second copy', async () => {
    const db = await freshDb();
    const saved = aRoomWithAGame();
    await saveRoom(db, saved);
    saved.room.match!.game = { ...saved.room.match!.game, currentPlayer: 1 };
    await saveRoom(db, saved);
    const loaded = await loadRooms(db);
    expect(loaded.length).toBe(1);
    expect(loaded[0].room.match!.game.currentPlayer).toBe(1);
  });

  test('a closed room is deleted', async () => {
    const db = await freshDb();
    const saved = aRoomWithAGame();
    await saveRoom(db, saved);
    await deleteRoom(db, saved.room.code);
    expect(await loadRooms(db)).toEqual([]);
  });

  test('rooms abandoned for a day are cleared out', async () => {
    const db = await freshDb();
    const saved = aRoomWithAGame();
    await saveRoom(db, saved);
    await db.query(`UPDATE rooms SET updated_at = now() - interval '2 days'`);
    expect(await loadRooms(db)).toEqual([]);
  });
});
