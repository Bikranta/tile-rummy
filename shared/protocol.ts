// protocol.ts — every message the server and the phones can send each other.
// Both sides import these types, so if one side changes a message, TypeScript
// points at every place on the other side that needs to change too.
// (This is the main reason we switched to TypeScript for Phase 3.)

// Messages the SERVER sends to phones.
export interface ServerToClientEvents {
  // How many phones are connected right now.
  online: (count: number) => void;
}

// Messages PHONES send to the server. (None yet.)
export interface ClientToServerEvents {}
