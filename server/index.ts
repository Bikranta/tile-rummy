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
function leaveCurrentRoom(
  socket: Socket<ClientToServerEvents, ServerToClientEvents>,
) {
  const code = leaveRoom(rooms, socket.id);
  if (code === null) return;
  const room = rooms.get(code);
  if (room !== undefined) {
    sendRoom(room);
  }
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

  socket.on('leaveRoom', () => leaveCurrentRoom(socket));

  socket.on('disconnect', () => {
    leaveCurrentRoom(socket);
    io.emit('online', io.sockets.sockets.size);
  });
});

httpServer.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
