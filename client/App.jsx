// App.jsx — owns the game, and picks which screen to show.
//
// The screen is DERIVED from the game — nothing else is stored:
//   no game yet        → Lobby
//   someone has won    → Game over
//   otherwise          → the game itself

import { useState } from 'react';
import { createGame } from '../engine/game.js';
import { Lobby } from './Lobby.jsx';
import { GameScreen } from './GameScreen.jsx';
import { GameOver } from './GameOver.jsx';

export function App() {
  const [game, setGame] = useState(null); // null = no game yet (in the lobby)

  if (game === null) {
    return <Lobby onStart={(players) => setGame(createGame(players))} />;
  }
  if (game.winner !== null) {
    return <GameOver game={game} onPlayAgain={() => setGame(null)} />;
  }
  return <GameScreen game={game} setGame={setGame} />;
}
