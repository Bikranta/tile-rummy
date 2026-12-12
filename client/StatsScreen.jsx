// StatsScreen.jsx — your record, and the leaderboard.
//   onBack — go back to the lobby

import { useState, useEffect } from 'react';
import { socket } from './socket.js';
import { ConnectionBanner } from './ConnectionBanner.jsx';

// 56 → "+56", -14 → "-14", 0 → "0"
function withSign(n) {
  return n > 0 ? `+${n}` : `${n}`;
}

export function StatsScreen({ onBack }) {
  const [data, setData] = useState(null); // { stats, leaders } once loaded
  const [error, setError] = useState(null);

  // Ask the server once, when this screen opens.
  useEffect(() => {
    socket.emit('stats', (result) => {
      if (result.ok) setData(result);
      else setError(result.reason);
    });
  }, []);

  return (
    <main className="lobby">
      <h1>Stats</h1>
      <ConnectionBanner />
      {error && <p className="message">{error}</p>}
      {data === null && error === null && <p className="hint">Loading…</p>}

      {data && (
        <>
          <section className="result">
            <div className="result-header">
              <span>You</span>
              <span>
                {data.stats.wins} / {data.stats.games} won
              </span>
            </div>
            <p className="hint">
              {data.stats.games === 0
                ? 'Finish a game to start your record.'
                : `Win rate ${Math.round((100 * data.stats.wins) / data.stats.games)}% · ` +
                  `points ${withSign(data.stats.points)} · ` +
                  `${data.stats.onlineGames} online`}
            </p>
          </section>

          <h2>Leaderboard</h2>
          <p className="hint">Online games only: the server saw every move.</p>
          {data.leaders.length === 0 ? (
            <p className="hint">No online games yet. Play with friends!</p>
          ) : (
            <ol className="leaders">
              {data.leaders.map((leader, i) => (
                <li key={i}>
                  <span>{leader.name}</span>
                  <span>
                    {leader.wins} wins · {withSign(leader.points)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}

      <div className="buttons">
        <button onClick={onBack}>Back</button>
      </div>
    </main>
  );
}
