// OnlineStatus.jsx — shows whether the game server is reachable, and how many are online.

import { useState, useEffect } from 'react';
import { socket } from './socket.js';

export function OnlineStatus() {
  const [online, setOnline] = useState(null); // null = not connected

  useEffect(() => {
    if (socket === null) return;
    const showCount = (count) => setOnline(count);
    const showOffline = () => setOnline(null);
    socket.on('online', showCount);
    socket.on('disconnect', showOffline);
    // Clean up: stop LISTENING when this leaves the screen. (Don't hang up —
    // the connection is shared with other screens.)
    return () => {
      socket.off('online', showCount);
      socket.off('disconnect', showOffline);
    };
  }, []);

  if (socket === null) return null;
  return (
    <p className="hint">
      {online === null ? '⚪ Server: not connected' : `🟢 ${online} online`}
    </p>
  );
}
