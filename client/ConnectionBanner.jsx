// ConnectionBanner.jsx — tells you what the connection to the game server is
// doing, so a slow start never looks like a broken app. Shows nothing at all
// once you're connected.
//   playing — true during a game: then a drop means "reconnecting", not "waking up"

import { useConnection } from './useConnection.js';

export function ConnectionBanner({ playing = false }) {
  const { connected, slow } = useConnection();

  if (connected) return null;
  if (playing) {
    return (
      <p className="banner-note">
        📶 Connection lost — reconnecting… your seat is saved.
      </p>
    );
  }
  if (!slow) {
    return <p className="banner-note quiet">Connecting…</p>;
  }
  return (
    <p className="banner-note">
      ⏳ Waking up the game server… Free servers sleep when nobody's playing, so
      this can take up to a minute.
    </p>
  );
}
