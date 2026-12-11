// useConnection.js — a CUSTOM HOOK: our own reusable piece of React logic,
// built from useState and useEffect. Any component can call it to know:
//   connected — is this page connected to the game server right now?
//   slow      — has it been trying for a while? (e.g. the free server is
//               waking up, or the signal dropped)
// Hooks must start with "use", so React (and you) can tell them apart.

import { useState, useEffect } from 'react';
import { socket } from './socket.js';

// How long to wait before calling a connection "slow". Waking a sleeping
// server takes much longer; a normal connection takes far less — so short
// blips never flash a scary message.
const SLOW_AFTER_MS = 3000;

export function useConnection() {
  const [connected, setConnected] = useState(socket?.connected ?? false);
  const [slow, setSlow] = useState(false);

  // Follow the socket: it tells us whenever it connects or drops.
  useEffect(() => {
    if (socket === null) return;
    const onConnect = () => {
      setConnected(true);
      setSlow(false);
    };
    const onDisconnect = () => setConnected(false);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, []);

  // While NOT connected, start a timer; if it goes off, we're "slow".
  // If we connect first, the cleanup cancels the timer before it fires.
  useEffect(() => {
    if (connected) return;
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [connected]);

  return { connected, slow };
}
