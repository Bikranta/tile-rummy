// GameOver.jsx — who won, everyone's score, and the tiles they were left holding.
//   view        — the finished game as you see it (every rack is revealed now)
//   onPlayAgain — called when the player wants a new game

import { finalScores } from '../engine/points.js';
import { sortByColor } from '../engine/rack.js';
import { Tile } from './Tile.jsx';

// 56 → "+56", -14 → "-14", 0 → "0"
function withSign(score) {
  return score > 0 ? `+${score}` : `${score}`;
}

export function GameOver({ view, onPlayAgain }) {
  // finalScores only needs each player's rack and the winner — and once the
  // game is over, the view has both.
  const scores = finalScores(view);
  const winner = view.players[view.winner];

  return (
    <main className="lobby">
      <h1>
        {view.winner === view.mySeat ? 'You won! 🎉' : `${winner.name} won`}
      </h1>

      <div className="results">
        {view.players.map((player, i) => (
          <div
            key={i}
            className={`result${i === view.winner ? ' winner' : ''}`}
          >
            <div className="result-header">
              <span>{player.name}</span>
              <span className={scores[i] < 0 ? 'minus' : 'plus'}>
                {withSign(scores[i])}
              </span>
            </div>
            <div className="tiles">
              {player.rack.length === 0 && (
                <span className="hint">no tiles left</span>
              )}
              {sortByColor(player.rack).map((tile) => (
                <Tile key={tile.id} tile={tile} />
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="buttons">
        <button onClick={onPlayAgain}>Play again</button>
      </div>
    </main>
  );
}
