// SoloGame.jsx — you against bots, with the whole game running in this browser.
// It holds the real game and hands GameScreen just a VIEW of it, exactly
// like the server does for online games — so one screen serves both.
//   players     — one { name, type } per seat, from the lobby
//   onPlayAgain — go back to the lobby

import { useState, useEffect } from 'react';
import { createGame, drawTile, playTurn } from '../engine/game.js';
import { playBotTurn } from '../engine/bot.js';
import { gameViewFor } from '../shared/views.ts';
import { GameScreen } from './GameScreen.jsx';
import { GameOver } from './GameOver.jsx';
import { ME } from './seats.js';

const BOT_DELAY_MS = 1000; // how long each bot "thinks", so you can follow along

export function SoloGame({ players, onPlayAgain }) {
  const [game, setGame] = useState(() => createGame(players));

  // When it's a bot's turn: wait a moment, then let it play.
  useEffect(() => {
    if (game.winner !== null || game.currentPlayer === ME) {
      return; // not a bot's turn: nothing to do
    }
    const timer = setTimeout(() => setGame(playBotTurn(game)), BOT_DELAY_MS);
    return () => clearTimeout(timer); // clean up if the screen goes away first
  }, [game]);

  const view = gameViewFor(game, ME);

  if (view.winner !== null) {
    return <GameOver view={view} onPlayAgain={onPlayAgain} />;
  }

  // The engine runs right here, so the answer comes back at once.
  function handlePlay(board) {
    const result = playTurn(game, board);
    if (result.ok) {
      setGame(result.game);
    }
    return result;
  }

  function handleDraw() {
    setGame(drawTile(game));
  }

  return <GameScreen view={view} onPlay={handlePlay} onDraw={handleDraw} />;
}
