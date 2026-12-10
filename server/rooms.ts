// rooms.ts — rooms that friends join with a short code, like "KQ7M".
// The rooms live in the server's memory (a Map from code to room), so they
// disappear if the server restarts — fine for now (saving them is Phase 5).

import { MAX_PLAYERS } from '../engine/game.js';

// No 0/O or 1/I/L: they look alike on screen and sound alike read aloud.
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 4;

// Someone connected to the server. `id` is their connection (socket) id.
export type Member = { id: string; name: string };

export type Room = { code: string; members: Member[] };

export type JoinResult =
  { ok: true; room: Room } | { ok: false; reason: string };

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

// Make a new room with `host` as its first member.
export function createRoom(
  rooms: Map<string, Room>,
  host: Member,
  random: () => number = Math.random,
): Room {
  const code = uniqueCode((c) => rooms.has(c), random);
  const room: Room = { code: code, members: [host] };
  rooms.set(code, room);
  return room;
}

// Add `member` to the room with this code (typed in any case, spaces ignored).
export function joinRoom(
  rooms: Map<string, Room>,
  code: string,
  member: Member,
): JoinResult {
  const room = rooms.get(code.trim().toUpperCase());
  if (room === undefined) {
    return { ok: false, reason: 'No room with that code.' };
  }
  if (room.members.length >= MAX_PLAYERS) {
    return { ok: false, reason: 'That room is full.' };
  }
  room.members.push(member);
  return { ok: true, room: room };
}

// Take this member out of whatever room they're in. Empty rooms are closed.
// Returns the code of the room they left (so the others can be told), or null.
export function leaveRoom(
  rooms: Map<string, Room>,
  memberId: string,
): string | null {
  for (const room of rooms.values()) {
    if (room.members.some((m) => m.id === memberId)) {
      room.members = room.members.filter((m) => m.id !== memberId);
      if (room.members.length === 0) {
        rooms.delete(room.code);
      }
      return room.code;
    }
  }
  return null;
}
