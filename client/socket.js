// socket.js — the ONE connection from this page to the game server.
// Every screen that talks to the server imports this same socket, so a page
// never opens two connections by accident.

import { io } from 'socket.io-client';

// Where the server is: set VITE_SERVER_URL when it's deployed (step 8).
// While developing, it's on your computer. On the live site with no server
// yet, this is null and online features stay hidden.
export const SERVER_URL =
  import.meta.env.VITE_SERVER_URL ??
  (import.meta.env.DEV ? 'http://localhost:3001' : null);

export const socket = SERVER_URL === null ? null : io(SERVER_URL);
