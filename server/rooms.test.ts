import { describe, test, expect } from 'vitest';
import {
  makeCode,
  uniqueCode,
  createRoom,
  joinRoom,
  leaveRoom,
  setSeat,
  startProblem,
  markAway,
  rejoin,
  roomViewFor,
  markAllAway,
  CODE_ALPHABET,
  CODE_LENGTH,
  type Room,
} from './rooms.ts';
import type { Match } from './match.ts';
import { hashSecret } from './profiles.ts';

// A fake random() that returns these values in order, then repeats them.
function fakeRandom(...values: number[]) {
  let i = 0;
  return () => values[i++ % values.length];
}

const you = { id: 'socket-1', name: 'Bikranta', token: 'secret-you' };
const sam = { id: 'socket-2', name: 'Sam', token: 'secret-sam' };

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

// The seat a member gets: their token is kept only as a hash.
function humanSeatFor(
  member: { id: string; name: string; token: string },
  connected = true,
) {
  return {
    kind: 'human',
    id: member.id,
    name: member.name,
    tokenHash: hashSecret(member.token),
    connected,
  };
}

// A fresh room hosted by you, plus the Map it's stored in.
function newRoom() {
  const rooms = new Map<string, Room>();
  const room = createRoom(rooms, you, () => 0);
  return { rooms, room };
}

describe('rooms and seats', () => {
  test('a new room: you in seat 1, a seat waiting for a friend, the rest off', () => {
    const { rooms, room } = newRoom();
    expect(room.code).toBe('AAAA');
    expect(room.hostId).toBe(you.id);
    expect(room.seats).toEqual([
      humanSeatFor(you),
      { kind: 'invite' },
      { kind: 'off' },
      { kind: 'off' },
    ]);
    expect(rooms.get('AAAA')).toBe(room);
  });

  test('a friend takes the first invited seat, with the code typed in any case', () => {
    const { rooms, room } = newRoom();
    expect(joinRoom(rooms, ' aaaa ', sam).ok).toBe(true);
    expect(room.seats[1]).toEqual(humanSeatFor(sam));
  });

  test('joining a code that does not exist explains why', () => {
    const result = joinRoom(new Map(), 'ZZZZ', sam);
    expect(result).toEqual({ ok: false, reason: 'No room with that code.' });
  });

  test('nobody can join when no seat is waiting for a friend', () => {
    const { rooms } = newRoom();
    joinRoom(rooms, 'AAAA', sam); // takes the only invited seat
    const result = joinRoom(rooms, 'AAAA', {
      id: 'socket-3',
      name: 'Eve',
      token: 'secret-eve',
    });
    expect(result).toEqual({
      ok: false,
      reason: 'No open seats in that room.',
    });
  });

  test('leaving opens your seat again for a friend', () => {
    const { rooms, room } = newRoom();
    joinRoom(rooms, 'AAAA', sam);
    expect(leaveRoom(rooms, sam.id)).toBe('AAAA');
    expect(room.seats[1]).toEqual({ kind: 'invite' });
  });

  test('when the host leaves, the next person becomes host', () => {
    const { rooms, room } = newRoom();
    joinRoom(rooms, 'AAAA', sam);
    leaveRoom(rooms, you.id);
    expect(room.hostId).toBe(sam.id);
  });

  test('the last one out closes the room', () => {
    const { rooms } = newRoom();
    leaveRoom(rooms, you.id);
    expect(rooms.has('AAAA')).toBe(false);
  });

  test('leaving when you are not in any room does nothing', () => {
    expect(leaveRoom(new Map(), 'nobody')).toBe(null);
  });
});

describe('setSeat', () => {
  test('the host can make a seat a bot, or switch it off', () => {
    const { room } = newRoom();
    expect(setSeat(room, you.id, 2, 'ai')).toEqual({ ok: true, kicked: null });
    expect(room.seats[2]).toEqual({ kind: 'ai' });
  });

  test('changing a friend’s seat removes them, and says who', () => {
    const { rooms, room } = newRoom();
    joinRoom(rooms, 'AAAA', sam);
    expect(setSeat(room, you.id, 1, 'off')).toEqual({
      ok: true,
      kicked: sam.id,
    });
    expect(room.seats[1]).toEqual({ kind: 'off' });
  });

  test('only the host can change seats', () => {
    const { rooms, room } = newRoom();
    joinRoom(rooms, 'AAAA', sam);
    expect(setSeat(room, sam.id, 2, 'ai').ok).toBe(false);
  });

  test("the host can't change their own seat", () => {
    const { room } = newRoom();
    expect(setSeat(room, you.id, 0, 'off').ok).toBe(false);
  });

  test('rejects nonsense from a tampered phone', () => {
    const { room } = newRoom();
    expect(setSeat(room, you.id, 7, 'ai').ok).toBe(false);
    expect(setSeat(room, you.id, '2', 'ai').ok).toBe(false);
    expect(setSeat(room, you.id, 2, 'boss').ok).toBe(false);
    expect(room.seats[2]).toEqual({ kind: 'off' }); // nothing changed
  });
});

describe('startProblem', () => {
  test('waits while a seat is still waiting for a friend', () => {
    const { room } = newRoom(); // seat 1 is invited
    expect(startProblem(room)).toBe('Waiting for invited friends to join.');
  });

  test('needs at least 2 players (people or bots)', () => {
    const { room } = newRoom();
    setSeat(room, you.id, 1, 'off'); // now it's just you
    expect(startProblem(room)).toBe('A game needs at least 2 players.');
  });

  test('is ready with you and a bot', () => {
    const { room } = newRoom();
    setSeat(room, you.id, 1, 'ai');
    expect(startProblem(room)).toBe(null);
  });

  test('is ready with you and a friend who joined', () => {
    const { rooms, room } = newRoom();
    joinRoom(rooms, 'AAAA', sam);
    expect(startProblem(room)).toBe(null);
  });
});

describe('joining a game in progress', () => {
  test('nobody can join once the game has started', () => {
    const { rooms, room } = newRoom();
    room.match = { game: { winner: null } as Match['game'], seatOfPlayer: [0] };
    const result = joinRoom(rooms, 'AAAA', sam);
    expect(result).toEqual({
      ok: false,
      reason: 'That game has already started.',
    });
  });
});

describe('seats during a game', () => {
  test("the host can't change seats while a game is being played", () => {
    const { room } = newRoom();
    room.match = { game: { winner: null } as Match['game'], seatOfPlayer: [0] };
    expect(setSeat(room, you.id, 2, 'ai')).toEqual({
      ok: false,
      reason: "Seats can't change during a game.",
    });
  });
});

describe('coming back after a dropped connection', () => {
  test('a dropped connection keeps the seat, marked away', () => {
    const { rooms, room } = newRoom();
    joinRoom(rooms, 'AAAA', sam);
    expect(markAway(rooms, sam.id)).toBe(room);
    expect(room.seats[1]).toEqual(humanSeatFor(sam, false));
  });

  test('the right token gets your seat back, on your NEW connection', () => {
    const { rooms, room } = newRoom();
    joinRoom(rooms, 'AAAA', sam);
    markAway(rooms, sam.id);
    expect(rejoin(rooms, 'AAAA', 'secret-sam', 'socket-new')).toBe(room);
    expect(room.seats[1]).toEqual({ ...humanSeatFor(sam), id: 'socket-new' });
  });

  test('the host is still the host after coming back', () => {
    const { rooms, room } = newRoom();
    markAway(rooms, you.id);
    rejoin(rooms, 'AAAA', 'secret-you', 'socket-new');
    expect(room.hostId).toBe('socket-new');
  });

  test('a wrong or missing token gets nothing', () => {
    const { rooms, room } = newRoom();
    joinRoom(rooms, 'AAAA', sam);
    expect(rejoin(rooms, 'AAAA', 'guess', 'socket-evil')).toBe(null);
    expect(rejoin(rooms, 'AAAA', undefined, 'socket-evil')).toBe(null);
    expect(rejoin(rooms, 'ZZZZ', 'secret-sam', 'socket-evil')).toBe(null);
    expect(room.seats[1]).toEqual(humanSeatFor(sam));
  });

  test("once you're back, the old connection's leave timer does nothing", () => {
    const { rooms, room } = newRoom();
    joinRoom(rooms, 'AAAA', sam);
    markAway(rooms, sam.id);
    rejoin(rooms, 'AAAA', 'secret-sam', 'socket-new');
    expect(leaveRoom(rooms, sam.id)).toBe(null); // the OLD id is nobody now
    expect(room.seats[1].kind).toBe('human');
  });
});

describe('roomViewFor', () => {
  test('LEAK TEST: no connection ids or secret tokens in anyone’s view', () => {
    const { rooms, room } = newRoom();
    joinRoom(rooms, 'AAAA', sam);
    const sent = JSON.stringify(roomViewFor(room, sam.id));
    for (const secret of [
      you.id,
      you.token,
      hashSecret(you.token),
      sam.id,
      sam.token,
      hashSecret(sam.token),
    ]) {
      expect(sent).not.toContain(secret);
    }
  });

  test('shows who is away', () => {
    const { rooms, room } = newRoom();
    joinRoom(rooms, 'AAAA', sam);
    markAway(rooms, sam.id);
    expect(roomViewFor(room, you.id).seats[1]).toEqual({
      kind: 'human',
      name: 'Sam',
      isHost: false,
      away: true,
    });
  });
});

describe('display names', () => {
  test('a friend with a name nobody has keeps it', () => {
    const { rooms, room } = newRoom();
    joinRoom(rooms, 'AAAA', sam);
    expect(room.seats[1]).toMatchObject({ name: 'Sam' });
  });

  test('a second "Bikranta" becomes "Bikranta 2"', () => {
    const { rooms, room } = newRoom(); // you are "Bikranta"
    joinRoom(rooms, 'AAAA', { id: 'socket-2', name: 'Bikranta', token: 't2' });
    expect(room.seats[1]).toMatchObject({ name: 'Bikranta 2' });
  });

  test('and a third becomes "Bikranta 3"', () => {
    const { rooms, room } = newRoom();
    setSeat(room, you.id, 2, 'invite');
    joinRoom(rooms, 'AAAA', { id: 'socket-2', name: 'Bikranta', token: 't2' });
    joinRoom(rooms, 'AAAA', { id: 'socket-3', name: 'Bikranta', token: 't3' });
    expect(room.seats[2]).toMatchObject({ name: 'Bikranta 3' });
  });
});

describe('after a server restart', () => {
  test('everyone in a restored room is away until they rejoin', () => {
    const { rooms, room } = newRoom();
    joinRoom(rooms, 'AAAA', sam);
    markAllAway(room);
    expect(room.seats[0]).toEqual(humanSeatFor(you, false));
    expect(room.seats[1]).toEqual(humanSeatFor(sam, false));
  });

  test('the token still works — the seat only kept its hash', () => {
    const { rooms, room } = newRoom();
    markAllAway(room);
    expect(rejoin(rooms, 'AAAA', 'secret-you', 'socket-after-restart')).toBe(
      room,
    );
    expect(JSON.stringify(room)).not.toContain('secret-you'); // never stored as is
  });
});
