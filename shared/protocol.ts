// protocol.ts — every message the server and the phones can send each other.
// Both sides import these types, so if one side changes a message, TypeScript
// points at every place on the other side that needs to change too.
// (This is the main reason we switched to TypeScript for Phase 3.)

// One seat, as a phone sees it. Only a person's NAME is shared —
// never their connection id, which is the server's business.
export type SeatView =
  | { kind: 'human'; name: string; isHost: boolean }
  | { kind: 'invite' }
  | { kind: 'ai' }
  | { kind: 'off' };

// What one phone is told about its room. It's personal: `mySeat` and
// `amHost` are different for every phone in the same room.
export type RoomView = {
  code: string;
  seats: SeatView[];
  mySeat: number;
  amHost: boolean;
  startProblem: string | null; // why the game can't start yet, or null if it can
};

// The server's answer to "create a room" or "join a room".
// (The room itself arrives separately, in a `room` message.)
export type Reply = { ok: true } | { ok: false; reason: string };

// Messages the SERVER sends to phones.
export interface ServerToClientEvents {
  // How many phones are connected right now.
  online: (count: number) => void;
  // The room you're in changed (someone joined or left, a seat changed).
  room: (room: RoomView) => void;
  // The host removed you from the room.
  kicked: () => void;
}

// Messages PHONES send to the server. The last argument of some is a
// callback: the server calls it to answer (Socket.IO calls this an
// "acknowledgement" — a request and its reply, over the same connection).
export interface ClientToServerEvents {
  createRoom: (name: string, reply: (result: Reply) => void) => void;
  joinRoom: (
    code: string,
    name: string,
    reply: (result: Reply) => void,
  ) => void;
  leaveRoom: () => void;
  // Host only: make a seat Invite, AI or Off.
  setSeat: (seat: number, choice: 'invite' | 'ai' | 'off') => void;
}
