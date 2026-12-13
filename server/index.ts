// server/index.ts — the game server. Phones connect to it over WebSockets.
// Run it with `npm run server` (Node runs this .ts file directly).

import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { Server } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '../shared/protocol.ts';
import {
  createRoom,
  joinRoom,
  leaveRoom,
  markAway,
  markAllAway,
  rejoin,
  roomViewFor,
  setSeat,
  seatOf,
  startProblem,
  type Room,
} from './rooms.ts';
import { startMatch, applyMove, handOverToBot, type Match } from './match.ts';
import { resultsOf, saveGame, saveSoloReport } from './results.ts';
import { myStats, leaderboard } from './stats.ts';
import { gameViewFor } from '../shared/views.ts';
import { playBotTurn } from '../engine/bot.js';
import { openDatabase } from './db/open.ts';
import { createProfile, verifyProfile, renameProfile } from './profiles.ts';
import { saveRoom, deleteRoom, loadRooms } from './roomStore.ts';

// How long each bot "thinks", so people can follow along. (Tests can speed
// it up with the BOT_DELAY_MS environment variable.)
const BOT_DELAY_MS = Number(process.env.BOT_DELAY_MS ?? 1000);
// How long a seat waits for someone whose connection dropped. (Tests can
// shorten it with the GRACE_MS environment variable.)
const GRACE_MS = Number(process.env.GRACE_MS ?? 60_000);

// Settings come from ENVIRONMENT VARIABLES when deployed, with defaults for
// your computer. (The host will tell us which port to use; locally it's 3001.)
const PORT = Number(process.env.PORT ?? 3001);
// Which websites may connect: a comma-separated list, e.g.
// "https://tile-rummy.vercel.app,http://localhost:5173". Browsers enforce this
// (CORS): a page from any other site gets refused. Locally: the Vite dev server.
const CLIENT_ORIGINS = (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim());

const MAX_NAME_LENGTH = 20;

// Plain web visits (not game connections) get a short answer. Hosts visit
// this to check the server is alive — without it, the visit would hang.
// (Socket.IO handles its own /socket.io/ connections before this runs.)
const httpServer = createServer((request, response) => {
  response.writeHead(200, { 'Content-Type': 'text/plain' });
  response.end('Tile Rummy server is running.');
});
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: { origin: CLIENT_ORIGINS },
});

// Every open room, by code. Lives in memory (gone if the server restarts).
const rooms = new Map<string, Room>();

// The database — opened (and brought up to date) before any phone connects.
// `await` at the top level of a file: the server waits here until it's ready.
const db = await openDatabase();

// Which profile each connection has signed in as (socket id → profile id).
// This is how a finished game will know whose stats to update (step 4).
const profileOf = new Map<string, string>();

// Whose profile sat in each player's seat when a game STARTED — so a phone
// that drops near the end still gets its result. (A WeakMap: when a match is
// gone and forgotten, its entry disappears too — no memory left behind.)
const profilesAtStart = new WeakMap<Match, (string | null)[]>();

// A profile's current display name.
async function nameOf(profileId: string): Promise<string> {
  const result = await db.query<{ name: string }>(
    'SELECT name FROM profiles WHERE id = $1',
    [profileId],
  );
  return result.rows[0]?.name ?? 'Player';
}

// Games already saved, so a game is never saved twice.
const savedMatches = new WeakSet<Match>();

// If this room's game just ended, save it (once). Online games are played
// on the server, so these results are trusted: they count on the leaderboard.
async function saveIfFinished(room: Room) {
  const match = room.match;
  if (match === null || match.game.winner === null) return;
  if (savedMatches.has(match)) return;
  savedMatches.add(match);
  const profiles = profilesAtStart.get(match) ?? [];
  try {
    const results = resultsOf(match.game, (player) => profiles[player] ?? null);
    const gameId = await saveGame(db, 'online', results);
    console.log(`room ${room.code}: game saved (#${gameId})`);
  } catch (error) {
    console.error(`room ${room.code}: could not save the game:`, error);
  }
}

// The waiting bot turn in each room, so it can be cancelled if needed.
const botTimers = new Map<string, ReturnType<typeof setTimeout>>();

// ---------------------------------------------------------------------------
// Keeping rooms in the database, so a restart doesn't lose games in progress.
//
// Each room's writes wait in a QUEUE (a chain of promises): otherwise two
// quick saves of the same room could finish in the wrong order, and an older
// state would overwrite a newer one. Each write saves the room as it is
// WHEN IT RUNS — so the last write is always the latest state.
const roomWrites = new Map<string, Promise<void>>();

function persist(room: Room) {
  const previous = roomWrites.get(room.code) ?? Promise.resolve();
  const next = previous.then(async () => {
    try {
      if (rooms.get(room.code) !== room) {
        await deleteRoom(db, room.code); // the room has closed
        return;
      }
      const match = room.match;
      await saveRoom(db, {
        room,
        profilesAtStart: match ? (profilesAtStart.get(match) ?? null) : null,
        resultSaved: match ? savedMatches.has(match) : false,
      });
    } catch (error) {
      console.error(`room ${room.code}: could not save the room:`, error);
    }
  });
  roomWrites.set(room.code, next);
  // Tidy up once the queue is empty, so this Map doesn't grow forever.
  void next.then(() => {
    if (roomWrites.get(room.code) === next) roomWrites.delete(room.code);
  });
}

// Send every person in the room their own up-to-date view.
// (io.to(id) reaches one connection: each socket is reachable by its own id.)
function sendRoom(room: Room) {
  persist(room); // every change to a room goes through here — save it too
  for (const seat of room.seats) {
    if (seat.kind === 'human') {
      io.to(seat.id).emit('room', roomViewFor(room, seat.id));
    }
  }
}

// Send every PERSON playing in this room their own view of the game.
function sendGame(room: Room) {
  if (room.match === null) return;
  persist(room); // ...and every change to a game

  const { game, seatOfPlayer } = room.match;
  seatOfPlayer.forEach((seatIndex, player) => {
    const seat = room.seats[seatIndex];
    if (seat.kind === 'human') {
      io.to(seat.id).emit('game', gameViewFor(game, player));
    }
  });
}

// Should a bot make the current move? Yes for a bot's seat — and also for a
// person whose connection dropped, so nobody waits for them. (When they come
// back, they play their own turns again.)
function botShouldPlay(room: Room): boolean {
  const match = room.match;
  if (match === null || match.game.winner !== null) return false;
  const player = match.game.currentPlayer;
  if (match.game.players[player].type === 'ai') return true;
  const seat = room.seats[match.seatOfPlayer[player]];
  return seat.kind === 'human' && !seat.connected;
}

// If a bot should move, let it play after a short pause — then check again,
// since the next player might be a bot too.
function scheduleBots(room: Room) {
  clearTimeout(botTimers.get(room.code)); // never two waiting bot turns at once
  if (!botShouldPlay(room)) return;

  const timer = setTimeout(() => {
    if (room.match === null || !botShouldPlay(room)) return; // someone came back
    room.match.game = playBotTurn(room.match.game);
    void saveIfFinished(room); // `void`: start it, don't wait (it logs its own errors)
    sendGame(room);
    scheduleBots(room);
  }, BOT_DELAY_MS);
  botTimers.set(room.code, timer);
}

// NEVER TRUST THE CLIENT: TypeScript types can't stop a tampered phone from
// sending anything at all, so check what actually arrived.
function cleanName(name: unknown): string {
  if (typeof name !== 'string') return 'Player';
  const trimmed = name.trim().slice(0, MAX_NAME_LENGTH);
  return trimmed === '' ? 'Player' : trimmed;
}

// A tampered phone might not send a reply function at all — and calling
// something that isn't a function would crash the server for EVERYONE.
// (<Result> makes this work for any kind of reply.)
function safeReply<Result>(reply: unknown): (result: Result) => void {
  return typeof reply === 'function'
    ? (reply as (result: Result) => void)
    : () => {};
}

// The room this connection is sitting in, if any.
function roomOf(socketId: string): Room | undefined {
  for (const room of rooms.values()) {
    if (seatOf(room, socketId) !== -1) return room;
  }
  return undefined;
}

// Someone leaves for good: they tapped Leave, or never came back in time.
// In the middle of a game, a bot takes over their seat.
function leaveForGood(memberId: string) {
  const room = roomOf(memberId);
  if (room === undefined) return; // not here (e.g. they came back with a new id)

  const match = room.match;
  if (match !== null && match.game.winner === null) {
    const player = match.seatOfPlayer.indexOf(seatOf(room, memberId));
    match.game = handOverToBot(match.game, player);
  }

  leaveRoom(rooms, memberId);
  if (!rooms.has(room.code)) {
    clearTimeout(botTimers.get(room.code)); // the room closed: no more bot turns
    botTimers.delete(room.code);
    persist(room); // ...and remove it from the database
    return;
  }
  sendRoom(room);
  sendGame(room);
  scheduleBots(room); // it might be the new bot's turn right now
}

// Runs once for EVERY phone (or browser tab) that connects.
io.on('connection', (socket) => {
  io.emit('online', io.sockets.sockets.size);

  // "I'm new here": make a profile. The secret goes back to this phone ONCE.
  // DATABASE CALLS CAN FAIL — and an uncaught error in an async handler can
  // crash the whole server for everyone. So: try, and catch.
  socket.on('newProfile', async (name, untrustedReply) => {
    const reply = safeReply(untrustedReply);
    try {
      const profile = await createProfile(db, cleanName(name));
      profileOf.set(socket.id, profile.id);
      reply({ ok: true, profile });
    } catch (error) {
      console.error('newProfile failed:', error);
      reply({ ok: false, reason: 'Could not create your profile.' });
    }
  });

  // Your stats, plus the leaderboard.
  socket.on('stats', async (untrustedReply) => {
    const reply = safeReply(untrustedReply);
    const profileId = profileOf.get(socket.id);
    if (profileId === undefined) {
      reply({ ok: false, reason: 'Not signed in yet.' });
      return;
    }
    try {
      reply({
        ok: true,
        stats: await myStats(db, profileId),
        leaders: await leaderboard(db),
      });
    } catch (error) {
      console.error('stats failed:', error);
      reply({ ok: false, reason: 'Could not load the stats.' });
    }
  });

  // A solo game finished on this phone: save it for this profile's OWN stats.
  socket.on('reportSolo', async (report, untrustedReply) => {
    const reply = safeReply(untrustedReply);
    const profileId = profileOf.get(socket.id);
    if (profileId === undefined) {
      reply({ ok: false, reason: 'Not signed in.' });
      return;
    }
    try {
      const name = await nameOf(profileId);
      const saved = await saveSoloReport(db, profileId, name, report);
      reply(
        saved
          ? { ok: true }
          : { ok: false, reason: 'That result is impossible.' },
      );
    } catch (error) {
      console.error('reportSolo failed:', error);
      reply({ ok: false, reason: 'Could not save your game.' });
    }
  });

  // "It's me": check the secret, then remember who this connection is.
  socket.on('signIn', async (profile, name, untrustedReply) => {
    const reply = safeReply(untrustedReply);
    try {
      const id = profile?.id; // `?.` — profile might be missing entirely
      if (!(await verifyProfile(db, id, profile?.secret))) {
        reply({ ok: false, reason: 'Unknown profile.' });
        return;
      }
      profileOf.set(socket.id, id);
      await renameProfile(db, id, cleanName(name)); // keep the latest display name
      reply({ ok: true });
    } catch (error) {
      console.error('signIn failed:', error);
      reply({ ok: false, reason: 'Could not sign you in.' });
    }
  });

  socket.on('createRoom', (name, untrustedReply) => {
    const reply = safeReply(untrustedReply);
    leaveForGood(socket.id); // you can only be in one room at a time
    const token = randomUUID(); // a long random secret: practically unguessable
    const room = createRoom(rooms, {
      id: socket.id,
      name: cleanName(name),
      token,
    });
    reply({ ok: true, code: room.code, token });
    sendRoom(room);
    console.log(`room ${room.code} created`);
  });

  socket.on('joinRoom', (code, name, untrustedReply) => {
    const reply = safeReply(untrustedReply);
    if (typeof code !== 'string') return; // never trust the client
    leaveForGood(socket.id);
    const token = randomUUID();
    const result = joinRoom(rooms, code, {
      id: socket.id,
      name: cleanName(name),
      token,
    });
    if (!result.ok) {
      reply(result);
      return;
    }
    reply({ ok: true, code: result.room.code, token });
    sendRoom(result.room);
  });

  // "I'm back": a new connection shows its secret token to reclaim its seat.
  socket.on('rejoin', (code, token, untrustedReply) => {
    const reply = safeReply(untrustedReply);
    const room = rejoin(rooms, code, token, socket.id);
    if (room === null) {
      reply({ ok: false, reason: 'Your seat is no longer available.' });
      return;
    }
    reply({ ok: true });
    sendRoom(room); // everyone sees you're back
    sendGame(room); // and you get your rack back
    scheduleBots(room); // cancels a bot about to play your turn
    console.log(`room ${room.code}: someone came back`);
  });

  socket.on('setSeat', (seat, choice) => {
    const room = roomOf(socket.id);
    if (room === undefined) return;
    const result = setSeat(room, socket.id, seat, choice);
    if (!result.ok) return;
    if (result.kicked !== null) {
      io.to(result.kicked).emit('kicked'); // tell them before they lose their seat view
    }
    sendRoom(room);
  });

  socket.on('startGame', () => {
    const room = roomOf(socket.id);
    if (room === undefined) return;
    if (socket.id !== room.hostId || startProblem(room) !== null) return; // never trust the client
    if (room.match !== null && room.match.game.winner === null) return; // already playing
    room.match = startMatch(room);
    profilesAtStart.set(
      room.match,
      room.match.seatOfPlayer.map((seatIndex) => {
        const seat = room.seats[seatIndex];
        return seat.kind === 'human' ? (profileOf.get(seat.id) ?? null) : null;
      }),
    );
    console.log(`room ${room.code}: game started`);
    sendGame(room);
    scheduleBots(room); // a bot might go first
  });

  socket.on('move', (move, untrustedReply) => {
    const reply = safeReply(untrustedReply);
    const room = roomOf(socket.id);
    if (room === undefined || room.match === null) {
      reply({ ok: false, reason: 'There is no game to play.' });
      return;
    }
    const result = applyMove(room.match, seatOf(room, socket.id), move);
    if (!result.ok) {
      reply(result); // only YOU hear why your move was refused
      return;
    }
    room.match.game = result.game;
    void saveIfFinished(room);
    sendGame(room); // everyone sees the new table FIRST...
    reply({ ok: true }); // ...so "ok" arrives after your screen is up to date
    scheduleBots(room);
  });

  // Tapping "Leave" means it: you're out right away.
  socket.on('leaveRoom', () => leaveForGood(socket.id));

  // A dropped connection might just be a refresh or a tunnel: keep the seat
  // for a while. If they come back, `rejoin` gives the seat a NEW id — so
  // when this timer fires, leaveForGood(old id) finds nobody, and does nothing.
  socket.on('disconnect', () => {
    profileOf.delete(socket.id);
    io.emit('online', io.sockets.sockets.size);
    const room = markAway(rooms, socket.id);
    if (room === null) return;
    sendRoom(room); // others see "away"
    scheduleBots(room); // if it's their turn, a bot covers for them
    setTimeout(() => leaveForGood(socket.id), GRACE_MS);
  });
});

// ---------------------------------------------------------------------------
// Bring back the rooms that were open before this server started.
// Nobody is connected yet: everyone is "away" until their phone reconnects
// and shows its seat token (phones do that automatically). Anyone who doesn't
// come back within the grace period leaves for good, as after a lost signal.

// After a restart, wait a little before bots cover for missing players, so
// people have time to reconnect and play their own turn.
const RESTART_PAUSE_MS = Number(process.env.RESTART_PAUSE_MS ?? 15_000);

const restored = await loadRooms(db);
for (const saved of restored) {
  const room = saved.room;
  markAllAway(room);
  rooms.set(room.code, room);
  if (room.match !== null) {
    if (saved.profilesAtStart)
      profilesAtStart.set(room.match, saved.profilesAtStart);
    if (saved.resultSaved) savedMatches.add(room.match);
  }
  for (const seat of room.seats) {
    if (seat.kind === 'human') {
      const oldId = seat.id; // a dead connection id until they rejoin
      setTimeout(() => leaveForGood(oldId), GRACE_MS);
    }
  }
  setTimeout(() => scheduleBots(room), RESTART_PAUSE_MS);
}
if (restored.length > 0) {
  console.log(`restored ${restored.length} room(s) from the database`);
}

httpServer.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
  console.log(`Accepting games from: ${CLIENT_ORIGINS.join(', ')}`);
});
