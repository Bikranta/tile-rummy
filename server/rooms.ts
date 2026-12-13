// rooms.ts — rooms that friends join with a short code, like "KQ7M".
// A room has MAX_PLAYERS seats; the host chooses what each seat is.
// The rooms live in the server's memory (a Map from code to room), so they
// disappear if the server restarts — fine for now (saving them is Phase 5).

import { MIN_PLAYERS, MAX_PLAYERS } from '../engine/game.js';
import type { Match } from './match.ts';
import type { RoomView, SeatView } from '../shared/protocol.ts';
import { hashSecret } from './profiles.ts';

// No 0/O or 1/I/L: they look alike on screen and sound alike read aloud.
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 4;

// Someone in a room.
//   id    — their CURRENT connection (socket) id; a new one after reconnecting
//   token — their secret, unguessable "login" for this seat: it's how they
//           prove it's them when they come back with a new connection.
//           Never shown to anyone else.
export type Member = { id: string; name: string; token: string };

// What a seat can be. Only a 'human' seat has someone in it.
// A seat keeps only a HASH of its token: rooms are saved to the database
// (so games survive restarts), and secrets stored long-term get hashed.
export type Seat =
  | {
      kind: 'human';
      id: string;
      name: string;
      tokenHash: string;
      connected: boolean;
    }
  | { kind: 'invite' } // waiting for a friend to join
  | { kind: 'ai' } // a bot will play here
  | { kind: 'off' }; // nobody plays here

// The choices the host can make for a seat.
export type SeatChoice = 'invite' | 'ai' | 'off';

// `match` is the game being played in this room, or null before it starts.
export type Room = {
  code: string;
  hostId: string;
  seats: Seat[];
  match: Match | null;
};

export type JoinResult =
  { ok: true; room: Room } | { ok: false; reason: string };

export type SeatResult =
  | { ok: true; kicked: string | null } // the id of anyone removed, or null
  | { ok: false; reason: string };

// A random code, e.g. "KQ7M".
export function makeCode(random: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    const index = Math.floor(random() * CODE_ALPHABET.length);
    code += CODE_ALPHABET[index];
  }
  return code;
}

// A code nobody is using: keep making new ones until one is free.
export function uniqueCode(
  isTaken: (code: string) => boolean,
  random: () => number = Math.random,
): string {
  let code = makeCode(random);
  while (isTaken(code)) {
    code = makeCode(random);
  }
  return code;
}

// A seat for a person who just arrived. Their token is hashed right away;
// the token itself goes back to their phone and is never kept here.
function humanSeat(member: Member): Seat {
  return {
    kind: 'human',
    id: member.id,
    name: member.name,
    tokenHash: hashSecret(member.token),
    connected: true,
  };
}

// Make a new room. The host sits in seat 0, seat 1 waits for a friend,
// and the rest start switched off.
export function createRoom(
  rooms: Map<string, Room>,
  host: Member,
  random: () => number = Math.random,
): Room {
  const code = uniqueCode((c) => rooms.has(c), random);
  const seats: Seat[] = [humanSeat(host), { kind: 'invite' }];
  while (seats.length < MAX_PLAYERS) {
    seats.push({ kind: 'off' });
  }
  const room: Room = { code: code, hostId: host.id, seats: seats, match: null };
  rooms.set(code, room);
  return room;
}

// Seat `member` in the first seat that's waiting for a friend.
// (The code can be typed in any case; spaces are ignored.)
export function joinRoom(
  rooms: Map<string, Room>,
  code: string,
  member: Member,
): JoinResult {
  const room = rooms.get(code.trim().toUpperCase());
  if (room === undefined) {
    return { ok: false, reason: 'No room with that code.' };
  }
  if (room.match !== null && room.match.game.winner === null) {
    return { ok: false, reason: 'That game has already started.' };
  }
  const open = room.seats.findIndex((seat) => seat.kind === 'invite');
  if (open === -1) {
    return { ok: false, reason: 'No open seats in that room.' };
  }
  const name = uniqueName(room, member.name); // no two "Sam"s in one room
  room.seats[open] = humanSeat({ ...member, name });
  return { ok: true, room: room };
}

// `name`, or — if someone in the room already has it — "name 2", "name 3"…
export function uniqueName(room: Room, name: string): string {
  const taken = new Set(
    room.seats.map((seat) => (seat.kind === 'human' ? seat.name : null)),
  );
  if (!taken.has(name)) return name;
  let n = 2;
  while (taken.has(`${name} ${n}`)) {
    n++;
  }
  return `${name} ${n}`;
}

// Which seat is this member in? (-1 if none.)
export function seatOf(room: Room, memberId: string): number {
  return room.seats.findIndex(
    (seat) => seat.kind === 'human' && seat.id === memberId,
  );
}

// Take this member out of whatever room they're in; their seat opens up
// again for a friend. If the host left, the next person becomes host.
// The last person out closes the room.
// Returns the code of the room they left (so the others can be told), or null.
export function leaveRoom(
  rooms: Map<string, Room>,
  memberId: string,
): string | null {
  for (const room of rooms.values()) {
    const seat = seatOf(room, memberId);
    if (seat === -1) continue;

    room.seats[seat] = { kind: 'invite' };
    const nextHuman = room.seats.find((s) => s.kind === 'human');
    if (nextHuman === undefined) {
      rooms.delete(room.code);
    } else if (room.hostId === memberId) {
      room.hostId = nextHuman.id;
    }
    return room.code;
  }
  return null;
}

// The host sets a seat to Invite, AI or Off. If a friend was sitting there,
// they're removed (the screen asks the host to confirm first).
// Everything is checked, because the request comes from a phone.
export function setSeat(
  room: Room,
  byId: string,
  seat: unknown,
  choice: unknown,
): SeatResult {
  if (byId !== room.hostId) {
    return { ok: false, reason: 'Only the host can change seats.' };
  }
  if (room.match !== null && room.match.game.winner === null) {
    return { ok: false, reason: "Seats can't change during a game." };
  }
  if (
    typeof seat !== 'number' ||
    !Number.isInteger(seat) ||
    seat < 0 ||
    seat >= room.seats.length
  ) {
    return { ok: false, reason: 'There is no such seat.' };
  }
  if (choice !== 'invite' && choice !== 'ai' && choice !== 'off') {
    return { ok: false, reason: 'That is not a seat choice.' };
  }
  const current = room.seats[seat];
  if (current.kind === 'human' && current.id === byId) {
    return { ok: false, reason: "You can't change your own seat." };
  }
  const kicked = current.kind === 'human' ? current.id : null;
  room.seats[seat] = { kind: choice };
  return { ok: true, kicked: kicked };
}

// Why the game can't start yet, or null if it can.
export function startProblem(room: Room): string | null {
  if (room.seats.some((seat) => seat.kind === 'invite')) {
    return 'Waiting for invited friends to join.';
  }
  const players = room.seats.filter(
    (seat) => seat.kind === 'human' || seat.kind === 'ai',
  ).length;
  if (players < MIN_PLAYERS) {
    return `A game needs at least ${MIN_PLAYERS} players.`;
  }
  return null;
}

// This member's connection dropped. Their seat waits for them (for a
// while — the server decides how long). Returns their room, or null.
export function markAway(
  rooms: Map<string, Room>,
  memberId: string,
): Room | null {
  for (const room of rooms.values()) {
    const seat = room.seats[seatOf(room, memberId)];
    if (seat?.kind === 'human') {
      seat.connected = false;
      return room;
    }
  }
  return null;
}

// After a server restart, nobody is connected yet: every person's seat waits
// for them (they come back with `rejoin`, just like after a lost signal).
export function markAllAway(room: Room) {
  for (const seat of room.seats) {
    if (seat.kind === 'human') seat.connected = false;
  }
}

// Someone came back with a NEW connection and their secret token. If the
// token matches a seat in that room, the seat is theirs again: it now
// belongs to the new connection. Returns the room, or null if no match.
export function rejoin(
  rooms: Map<string, Room>,
  code: unknown,
  token: unknown,
  newId: string,
): Room | null {
  if (typeof code !== 'string' || typeof token !== 'string') return null;
  const room = rooms.get(code);
  if (room === undefined) return null;

  for (const seat of room.seats) {
    if (seat.kind === 'human' && seat.tokenHash === hashSecret(token)) {
      if (room.hostId === seat.id) {
        room.hostId = newId; // the host is still the host
      }
      seat.id = newId;
      seat.connected = true;
      return room;
    }
  }
  return null;
}

// What a phone may know about one seat: a person's NAME and whether they're
// here — never their connection id or their secret token.
function seatView(room: Room, seat: Seat): SeatView {
  if (seat.kind === 'human') {
    return {
      kind: 'human',
      name: seat.name,
      isHost: seat.id === room.hostId,
      away: !seat.connected,
    };
  }
  return { kind: seat.kind };
}

// The room as ONE particular member sees it.
export function roomViewFor(room: Room, memberId: string): RoomView {
  return {
    code: room.code,
    seats: room.seats.map((seat) => seatView(room, seat)),
    mySeat: seatOf(room, memberId),
    amHost: memberId === room.hostId,
    startProblem: startProblem(room),
  };
}
