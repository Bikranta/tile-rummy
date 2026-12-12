// protocol.ts — every message the server and the phones can send each other.
// Both sides import these types, so if one side changes a message, TypeScript
// points at every place on the other side that needs to change too.
// (This is the main reason we switched to TypeScript for Phase 3.)

import type { Tile, Board } from '../engine/types.ts';

// One seat, as a phone sees it. Only a person's NAME is shared — never
// their connection id or secret token, which are the server's business.
// `away` means their connection dropped and the seat is waiting for them.
export type SeatView =
  | { kind: 'human'; name: string; isHost: boolean; away: boolean }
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

// Another player, as a phone sees them during a game: HOW MANY tiles they
// have, but not which — until the game is over, when everyone shows their rack.
export type PlayerView = {
  name: string;
  type: 'human' | 'ai';
  tileCount: number;
  hasMelded: boolean;
  rack: Tile[] | null; // null while playing; the tiles once the game is over
};

// The game as ONE phone sees it. The real Game (on the server) also has
// every rack and the pool's order — those are secrets and never leave it.
export type GameView = {
  board: Board;
  poolCount: number; // only how many tiles are left to draw, never which
  currentPlayer: number;
  winner: number | null;
  mySeat: number;
  myRack: Tile[];
  players: PlayerView[];
};

// A move a phone asks for. A play lists tile IDS only: the server looks up
// the real tiles itself, so a phone can't invent tiles (see match.ts).
export type Move = { type: 'draw' } | { type: 'play'; board: number[][] };

// The server's answer to "create a room" or "join a room".
// (The room itself arrives separately, in a `room` message.)
export type Reply = { ok: true } | { ok: false; reason: string };

// The answer to "create a room" or "join a room" also carries YOUR seat's
// secret token — keep it to come back after a refresh or lost signal.
export type EnterReply =
  { ok: true; code: string; token: string } | { ok: false; reason: string };

// Your record, from all your games (online + solo).
export type Stats = {
  games: number;
  wins: number;
  points: number; // total score: positive is good
  onlineGames: number;
};

// One row of the leaderboard (online games only).
export type Leader = {
  name: string;
  games: number;
  wins: number;
  points: number;
};

export type StatsReply =
  { ok: true; stats: Stats; leaders: Leader[] } | { ok: false; reason: string };

// A phone profile, as the phone keeps it. The secret proves it's yours;
// the server only ever stores a hash of it.
export type ProfileKey = { id: string; secret: string };

export type NewProfileReply =
  { ok: true; profile: ProfileKey } | { ok: false; reason: string };

// Messages the SERVER sends to phones.
export interface ServerToClientEvents {
  // How many phones are connected right now.
  online: (count: number) => void;
  // The room you're in changed (someone joined or left, a seat changed).
  room: (room: RoomView) => void;
  // The host removed you from the room.
  kicked: () => void;
  // The game changed: here's YOUR view of it.
  game: (game: GameView) => void;
}

// Messages PHONES send to the server. The last argument of some is a
// callback: the server calls it to answer (Socket.IO calls this an
// "acknowledgement" — a request and its reply, over the same connection).
export interface ClientToServerEvents {
  // "I'm new here": make me a profile (the answer carries its secret).
  newProfile: (name: string, reply: (result: NewProfileReply) => void) => void;
  // "It's me": sign in to my profile with its secret.
  signIn: (
    profile: ProfileKey,
    name: string,
    reply: (result: Reply) => void,
  ) => void;
  // Your stats and the leaderboard.
  stats: (reply: (result: StatsReply) => void) => void;
  // A solo game ended on this phone (counts only in your own stats).
  reportSolo: (
    report: { won: boolean; score: number; players: number },
    reply: (result: Reply) => void,
  ) => void;
  createRoom: (name: string, reply: (result: EnterReply) => void) => void;
  joinRoom: (
    code: string,
    name: string,
    reply: (result: EnterReply) => void,
  ) => void;
  // "I'm back": reclaim your seat with the token you were given.
  rejoin: (code: string, token: string, reply: (result: Reply) => void) => void;
  leaveRoom: () => void;
  // Host only: make a seat Invite, AI or Off.
  setSeat: (seat: number, choice: 'invite' | 'ai' | 'off') => void;
  // Host only: start the game once the room is ready.
  startGame: () => void;
  // Draw a tile, or end your turn with a new table.
  move: (move: Move, reply: (result: Reply) => void) => void;
}
