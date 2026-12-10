// Lobby.jsx — the start screen: choose how many players. Bots fill the other seats.
//   onStart(playerSetups) — called with one { name, type } per seat
// (Phase 3 adds "Invite friend" for each seat.)

import { MIN_PLAYERS, MAX_PLAYERS } from '../engine/game.js';
import { OnlineStatus } from './OnlineStatus.jsx';

// [2, 3, 4] — worked out from the engine's limits, so they can never disagree.
const PLAYER_COUNTS = Array.from(
  { length: MAX_PLAYERS - MIN_PLAYERS + 1 },
  (_, i) => MIN_PLAYERS + i,
);

// Seat 0 is you; every other seat is a bot: You, Bot 1, Bot 2, ...
function seatsFor(count) {
  return Array.from({ length: count }, (_, i) =>
    i === 0 ? { name: 'You', type: 'human' } : { name: `Bot ${i}`, type: 'ai' },
  );
}

export function Lobby({ onStart }) {
  return (
    <main className="lobby">
      <h1>Tile Rummy</h1>
      <p>How many players?</p>
      <div className="buttons">
        {PLAYER_COUNTS.map((count) => (
          <button key={count} onClick={() => onStart(seatsFor(count))}>
            {count} players
          </button>
        ))}
      </div>
      <p className="hint">You against computer players.</p>
      <OnlineStatus />
    </main>
  );
}
