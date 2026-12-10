// OnlineStatus.jsx — connects to the game server and shows how many are online.
// (Step 2 of Phase 3: proof that phones and the server can talk.)

import { useState, useEffect } from 'react';
import { io } from 'socket.io-client';

// Where the server is: set VITE_SERVER_URL when it's deployed (step 8).
// While developing, it's on your computer. On the live site with no server
// yet, this is null and the status is simply not shown.
const SERVER_URL =
  import.meta.env.VITE_SERVER_URL ??
  (import.meta.env.DEV ? 'http://localhost:3001' : null);

export function OnlineStatus() {
  const [online, setOnline] = useState(null); // null = not connected

  useEffect(() => {
    if (SERVER_URL === null) return;
    const socket = io(SERVER_URL);
    socket.on('online', (count) => setOnline(count));
    socket.on('disconnect', () => setOnline(null));
    return () => socket.disconnect(); // clean up: hang up when this leaves the screen
  }, []); // [] = run once, when the component first appears

  if (SERVER_URL === null) return null;
  return (
    <p className="hint">
      {online === null ? '⚪ Server: not connected' : `🟢 ${online} online`}
    </p>
  );
}
