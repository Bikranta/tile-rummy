import { describe, test, expect } from 'vitest';
import {
  makeCode,
  uniqueCode,
  createRoom,
  joinRoom,
  leaveRoom,
  CODE_ALPHABET,
  CODE_LENGTH,
  type Room,
} from './rooms.ts';

// A fake random() that returns these values in order, then repeats them.
function fakeRandom(...values: number[]) {
  let i = 0;
  return () => values[i++ % values.length];
}

const you = { id: 'socket-1', name: 'Bikranta' };
const sam = { id: 'socket-2', name: 'Sam' };

describe('makeCode', () => {
  test(`is ${CODE_LENGTH} characters from the alphabet`, () => {
    for (let n = 0; n < 200; n++) {
      const code = makeCode();
      expect(code.length).toBe(CODE_LENGTH);
      for (const char of code) {
        expect(CODE_ALPHABET).toContain(char);
      }
    }
  });

  test('never uses characters that are easy to mix up', () => {
    for (const char of '0O1IL') {
      expect(CODE_ALPHABET).not.toContain(char);
    }
  });

  test('uses random() to pick each character', () => {
    expect(makeCode(() => 0)).toBe('AAAA'); // the first character
    expect(makeCode(() => 0.9999)).toBe('9999'); // the last character
  });
});

describe('uniqueCode', () => {
  test('tries again when a code is already taken', () => {
    const random = fakeRandom(0, 0, 0, 0, 0.9999, 0.9999, 0.9999, 0.9999);
    const taken = (code: string) => code === 'AAAA';
    expect(uniqueCode(taken, random)).toBe('9999');
  });
});

describe('rooms', () => {
  test('creating a room puts you in it as the first member', () => {
    const rooms = new Map<string, Room>();
    const room = createRoom(rooms, you, () => 0);
    expect(room.code).toBe('AAAA');
    expect(room.members).toEqual([you]);
    expect(rooms.get('AAAA')).toBe(room);
  });

  test('a friend can join with the code, typed in any case', () => {
    const rooms = new Map<string, Room>();
    createRoom(rooms, you, () => 0);
    const result = joinRoom(rooms, ' aaaa ', sam);
    expect(result.ok).toBe(true);
    expect(rooms.get('AAAA')?.members).toEqual([you, sam]);
  });

  test('joining a code that does not exist explains why', () => {
    const result = joinRoom(new Map(), 'ZZZZ', sam);
    expect(result).toEqual({ ok: false, reason: 'No room with that code.' });
  });

  test('a room holds at most 4 players', () => {
    const rooms = new Map<string, Room>();
    createRoom(rooms, you, () => 0);
    for (let n = 2; n <= 4; n++) {
      joinRoom(rooms, 'AAAA', { id: `socket-${n}`, name: `P${n}` });
    }
    const result = joinRoom(rooms, 'AAAA', { id: 'socket-5', name: 'P5' });
    expect(result).toEqual({ ok: false, reason: 'That room is full.' });
  });

  test('leaving removes you; the last one out closes the room', () => {
    const rooms = new Map<string, Room>();
    createRoom(rooms, you, () => 0);
    joinRoom(rooms, 'AAAA', sam);

    expect(leaveRoom(rooms, sam.id)).toBe('AAAA'); // the room you left
    expect(rooms.get('AAAA')?.members).toEqual([you]);

    leaveRoom(rooms, you.id);
    expect(rooms.has('AAAA')).toBe(false); // empty, so it's gone
  });

  test('leaving when you are not in any room does nothing', () => {
    expect(leaveRoom(new Map(), 'nobody')).toBe(null);
  });
});
