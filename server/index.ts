// server/index.ts — the game server. Phones connect to it over WebSockets.
// Run it with `npm run server` (Node runs this .ts file directly).

import { createServer } from 'node:http';
import { Server } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '../shared/protocol.ts';

// Settings come from ENVIRONMENT VARIABLES when deployed, with defaults for
// your computer. (The host will tell us which port to use; locally it's 3001.)
const PORT = Number(process.env.PORT ?? 3001);
// Which website is allowed to connect (the Vite dev server, locally).
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';

const httpServer = createServer();
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: { origin: CLIENT_ORIGIN },
});

// Runs once for EVERY phone (or browser tab) that connects.
io.on('connection', (socket) => {
  const count = io.sockets.sockets.size;
  console.log(`+ ${socket.id} connected (${count} online)`);
  io.emit('online', count); // io.emit = send to EVERYONE connected

  socket.on('disconnect', () => {
    const count = io.sockets.sockets.size;
    console.log(`- ${socket.id} left (${count} online)`);
    io.emit('online', count);
  });
});

httpServer.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
