import { describe, test, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { migrate } from './db/migrate.ts';
import { createProfile } from './profiles.ts';
import { saveGame, type Result } from './results.ts';
import { myStats, leaderboard } from './stats.ts';

// A fresh database with three players, and a few finished games.
async function seeded() {
  const db = new PGlite();
  await migrate(db);
  const bikranta = (await createProfile(db, 'Bikranta')).id;
  const sam = (await createProfile(db, 'Sam')).id;
  const priya = (await createProfile(db, 'Priya')).id;

  const row = (
    seat: number,
    profileId: string | null,
    name: string,
    score: number,
    won: boolean,
  ): Result => ({
    seat,
    profileId,
    name,
    isBot: profileId === null,
    score,
    won,
  });

  // Online: Bikranta beats Sam and a bot.
  await saveGame(db, 'online', [
    row(0, bikranta, 'Bikranta', 26, true),
    row(1, sam, 'Sam', -14, false),
    row(2, null, 'Bot 3', -12, false),
  ]);
  // Online: Sam beats Bikranta.
  await saveGame(db, 'online', [
    row(0, bikranta, 'Bikranta', -21, false),
    row(1, sam, 'Sam', 21, true),
  ]);
  // Online: Priya beats Bikranta — Priya and Sam both have 1 win now,
  // but Priya has more points.
  await saveGame(db, 'online', [
    row(0, priya, 'Priya', 40, true),
    row(1, bikranta, 'Bikranta', -40, false),
  ]);
  // Solo: Bikranta wins three times alone — personal stats only!
  for (let i = 0; i < 3; i++) {
    await saveGame(db, 'solo', [row(0, bikranta, 'Bikranta', 30, true)]);
  }
  return { db, bikranta, sam, priya };
}

describe('myStats', () => {
  test('counts ALL your games — online and solo', async () => {
    const { db, bikranta } = await seeded();
    expect(await myStats(db, bikranta)).toEqual({
      games: 6, // 3 online + 3 solo
      wins: 4, // 1 online + 3 solo
      points: 26 - 21 - 40 + 30 * 3, // 55
      onlineGames: 3,
    });
  });

  test('a brand-new player has all zeros, not nothing', async () => {
    const db = new PGlite();
    await migrate(db);
    const { id } = await createProfile(db, 'New');
    expect(await myStats(db, id)).toEqual({
      games: 0,
      wins: 0,
      points: 0,
      onlineGames: 0,
    });
  });
});

describe('leaderboard', () => {
  test('ranks by online wins, then points — solo games never count', async () => {
    const { db } = await seeded();
    expect(await leaderboard(db)).toEqual([
      { name: 'Priya', games: 1, wins: 1, points: 40 },
      { name: 'Sam', games: 2, wins: 1, points: 7 },
      { name: 'Bikranta', games: 3, wins: 1, points: -35 }, // solo wins ignored
    ]);
  });

  test('bots are never on it', async () => {
    const { db } = await seeded();
    const names = (await leaderboard(db)).map((leader) => leader.name);
    expect(names).not.toContain('Bot 3');
  });
});
