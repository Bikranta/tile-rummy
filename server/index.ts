// server/index.ts — the game server. Phones connect to it over WebSockets.
// Run it with `npm run server` (Node runs this .ts file directly).

import { createServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  RoomView,
  SeatView,
  Reply,
} from '../shared/protocol.ts';
import {
  createRoom,
  joinRoom,
  leaveRoom,
  setSeat,
  seatOf,
  startProblem,
  type Room,
  type Seat,
} from './rooms.ts';
import { startMatch, applyMove, handOverToBot } from './match.ts';
import { gameViewFor } from '../shared/views.ts';
import { playBotTurn } from '../engine/bot.js';

const BOT_DELAY_MS = 1000; // how long each bot "thinks", so people can follow along

// Settings come from ENVIRONMENT VARIABLES when deployed, with defaults for
// your computer. (The host will tell us which port to use; locally it's 3001.)
const PORT = Number(process.env.PORT ?? 3001);
// Which website is allowed to connect (the Vite dev server, locally).
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';

const MAX_NAME_LENGTH = 20;

const httpServer = createServer();
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: { origin: CLIENT_ORIGIN },
});

// Every open room, by code. Lives in memory (gone if the server restarts).
const rooms = new Map<string, Room>();

// The waiting bot turn in each room, so it can be cancelled if needed.
const botTimers = new Map<string, ReturnType<typeof setTimeout>>();

// What a phone may know about one seat: a person's name, never their id.
function seatView(room: Room, seat: Seat): SeatView {
  if (seat.kind === 'human') {
    return { kind: 'human', name: seat.name, isHost: seat.id === room.hostId };
  }
  return { kind: seat.kind };
}

// The room as ONE particular member sees it.
function viewFor(room: Room, memberId: string): RoomView {
  return {
    code: room.code,
    seats: room.seats.map((seat) => seatView(room, seat)),
    mySeat: seatOf(room, memberId),
    amHost: memberId === room.hostId,
    startProblem: startProblem(room),
  };
}

// Send every person in the room their own up-to-date view.
// (io.to(id) reaches one connection: each socket is reachable by its own id.)
function sendRoom(room: Room) {
  for (const seat of room.seats) {
    if (seat.kind === 'human') {
      io.to(seat.id).emit('room', viewFor(room, seat.id));
    }
  }
}

// Send every PERSON playing in this room their own view of the game.
function sendGame(room: Room) {
  if (room.match === null) return;
  const { game, seatOfPlayer } = room.match;
  seatOfPlayer.forEach((seatIndex, player) => {
    const seat = room.seats[seatIndex];
    if (seat.kind === 'human') {
      io.to(seat.id).emit('game', gameViewFor(game, player));
    }
  });
}

// If it's a bot's turn, let it play after a short pause — then check again,
// since the next player might be a bot too.
function scheduleBots(room: Room) {
  clearTimeout(botTimers.get(room.code)); // never two waiting bot turns at once
  const match = room.match;
  if (match === null || match.game.winner !== null) return;
  if (match.game.players[match.game.currentPlayer].type !== 'ai') return;

  const timer = setTimeout(() => {
    match.game = playBotTurn(match.game);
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
function safeReply(reply: unknown): (result: Reply) => void {
  return typeof reply === 'function'
    ? (reply as (result: Reply) => void)
    : () => {};
}

// The room this phone is sitting in, if any.
function roomOf(socketId: string): Room | undefined {
  for (const room of rooms.values()) {
    if (seatOf(room, socketId) !== -1) return room;
  }
  return undefined;
}

// Take this phone out of its room (if any), and tell whoever is still there.
// In the middle of a game, a bot takes over their seat.
function leaveCurrentRoom(
  socket: Socket<ClientToServerEvents, ServerToClientEvents>,
) {
  const room = roomOf(socket.id);
  if (room === undefined) return;

  const match = room.match;
  if (match !== null && match.game.winner === null) {
    const player = match.seatOfPlayer.indexOf(seatOf(room, socket.id));
    match.game = handOverToBot(match.game, player);
  }

  leaveRoom(rooms, socket.id);
  if (!rooms.has(room.code)) {
    clearTimeout(botTimers.get(room.code)); // the room closed: no more bot turns
    botTimers.delete(room.code);
    return;
  }
  sendRoom(room);
  sendGame(room);
  scheduleBots(room); // it might be the new bot's turn right now
}

// Runs once for EVERY phone (or browser tab) that connects.
io.on('connection', (socket) => {
  io.emit('online', io.sockets.sockets.size);

  socket.on('createRoom', (name, untrustedReply) => {
    const reply = safeReply(untrustedReply);
    leaveCurrentRoom(socket); // you can only be in one room at a time
    const room = createRoom(rooms, { id: socket.id, name: cleanName(name) });
    reply({ ok: true });
    sendRoom(room);
    console.log(`room ${room.code} created`);
  });

  socket.on('joinRoom', (code, name, untrustedReply) => {
    const reply = safeReply(untrustedReply);
    if (typeof code !== 'string') return; // never trust the client
    leaveCurrentRoom(socket);
    const result = joinRoom(rooms, code, {
      id: socket.id,
      name: cleanName(name),
    });
    if (!result.ok) {
      reply(result);
      return;
    }
    reply({ ok: true });
    sendRoom(result.room);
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
    sendGame(room); // everyone sees the new table FIRST...
    reply({ ok: true }); // ...so "ok" arrives after your screen is up to date
    scheduleBots(room);
  });

  socket.on('leaveRoom', () => leaveCurrentRoom(socket));

  socket.on('disconnect', () => {
    leaveCurrentRoom(socket);
    io.emit('online', io.sockets.sockets.size);
  });
});

httpServer.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
