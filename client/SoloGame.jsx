// SoloGame.jsx — you against bots, with the whole game running in this browser.
// It holds the real game and hands GameScreen just a VIEW of it, exactly
// like the server does for online games — so one screen serves both.
//   players     — one { name, type } per seat, from the lobby
//   onPlayAgain — go back to the lobby

import { useState, useEffect, useRef } from 'react';
import { createGame, drawTile, playTurn } from '../engine/game.js';
import { playBotTurn } from '../engine/bot.js';
import { gameViewFor } from '../shared/views.ts';
import { GameScreen } from './GameScreen.jsx';
import { GameOver } from './GameOver.jsx';
import { ME } from './seats.js';
import { finalScores } from '../engine/points.js';
import { socket } from './socket.js';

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

  // When the game ends, report it ONCE for your own stats (solo games never
  // count on the public leaderboard: only this phone saw them happen).
  // useRef is a box that keeps a value between redraws WITHOUT causing one.
  const reported = useRef(false);
  useEffect(() => {
    if (game.winner === null || reported.current || socket === null) return;
    reported.current = true;
    socket.emit(
      'reportSolo',
      {
        won: game.winner === ME,
        score: finalScores(game)[ME],
        players: game.players.length,
      },
      () => {}, // the answer doesn't matter here: stats are a bonus, not the game
    );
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
