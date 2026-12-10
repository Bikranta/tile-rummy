// types.ts — the SHAPES of the data in a game, written down so TypeScript can
// check that every file agrees on them. Types are only for checking: they're
// erased before the code runs, so this file produces no code at all.

// `|` means "or": a Color is exactly one of these four strings, nothing else.
export type Color = 'red' | 'blue' | 'orange' | 'black';

// A normal tile, e.g. { id: 23, color: 'red', number: 7 }
export type NumberTile = {
  id: number;
  color: Color;
  number: number;
};

// A joker, e.g. { id: 104, joker: true }
export type Joker = {
  id: number;
  joker: true;
};

// Any tile: a number tile OR a joker.
export type Tile = NumberTile | Joker;

// A set on the table (a run or a group) is a list of tiles,
// and the board is a list of sets.
export type TileSet = Tile[];
export type Board = TileSet[];

export type Player = {
  name: string;
  type: 'human' | 'ai';
  rack: Tile[];
  hasMelded: boolean;
};

// The whole state of a game (see game.js).
export type Game = {
  players: Player[];
  board: Board;
  pool: Tile[];
  currentPlayer: number; // index into players
  winner: number | null; // index of the winner, or null while playing
  passesInARow: number;
};
