// OnlineStatus.jsx — in the lobby: how the connection is doing, and how many are online.

import { useState, useEffect } from 'react';
import { socket } from './socket.js';
import { useConnection } from './useConnection.js';
import { ConnectionBanner } from './ConnectionBanner.jsx';

export function OnlineStatus() {
  const { connected } = useConnection();
  const [online, setOnline] = useState(null); // how many are online, once we know

  useEffect(() => {
    if (socket === null) return;
    socket.on('online', setOnline);
    // Clean up: stop LISTENING when this leaves the screen. (Don't hang up —
    // the connection is shared with other screens.)
    return () => socket.off('online', setOnline);
  }, []);

  if (socket === null) return null;
  if (!connected) return <ConnectionBanner />;
  return <p className="hint">🟢 {online ?? '…'} online</p>;
}
