// protocol.ts — every message the server and the phones can send each other.
// Both sides import these types, so if one side changes a message, TypeScript
// points at every place on the other side that needs to change too.
// (This is the main reason we switched to TypeScript for Phase 3.)

// What a phone is told about a room. Only NAMES — never connection ids,
// which are the server's business.
export type RoomView = {
  code: string;
  members: string[];
};

// The server's answer to "create a room" or "join a room".
// (The room itself arrives separately, in a `room` message.)
export type Reply = { ok: true } | { ok: false; reason: string };

// Messages the SERVER sends to phones.
export interface ServerToClientEvents {
  // How many phones are connected right now.
  online: (count: number) => void;
  // The room you're in changed (someone joined or left).
  room: (room: RoomView) => void;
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
}
