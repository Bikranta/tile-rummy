// GameOver.jsx — who won, and everyone's score.
//   game        — the finished game (game.winner is set)
//   onPlayAgain — called when the player wants a new game

import { finalScores } from '../engine/points.js';

// 56 → "+56", -14 → "-14", 0 → "0"
function withSign(score) {
  return score > 0 ? `+${score}` : `${score}`;
}

export function GameOver({ game, onPlayAgain }) {
  const scores = finalScores(game);
  const winner = game.players[game.winner];

  return (
    <main className="lobby">
      <h1>{winner.name === 'You' ? 'You won! 🎉' : `${winner.name} won`}</h1>
      <table className="scores">
        <tbody>
          {game.players.map((player, i) => (
            <tr key={i} className={i === game.winner ? 'winner' : ''}>
              <td>{player.name}</td>
              <td>{player.rack.length} tiles left</td>
              <td className={scores[i] < 0 ? 'minus' : 'plus'}>
                {withSign(scores[i])}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="buttons">
        <button onClick={onPlayAgain}>Play again</button>
      </div>
    </main>
  );
}
