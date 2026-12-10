// GameOver.jsx — who won, everyone's score, and the tiles they were left holding.
//   game        — the finished game (game.winner is set)
//   onPlayAgain — called when the player wants a new game

import { finalScores } from '../engine/points.js';
import { sortByColor } from '../engine/rack.js';
import { ME } from './seats.js';
import { Tile } from './Tile.jsx';

// 56 → "+56", -14 → "-14", 0 → "0"
function withSign(score) {
  return score > 0 ? `+${score}` : `${score}`;
}

export function GameOver({ game, onPlayAgain }) {
  const scores = finalScores(game);
  const winner = game.players[game.winner];

  return (
    <main className="lobby">
      <h1>{game.winner === ME ? 'You won! 🎉' : `${winner.name} won`}</h1>

      <div className="results">
        {game.players.map((player, i) => (
          <div
            key={i}
            className={`result${i === game.winner ? ' winner' : ''}`}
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
