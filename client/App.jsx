// App.jsx — the whole game screen.

import { useState } from 'react';
import { createGame, drawTile } from '../engine/game.js';
import { sortByColor, sortByNumber } from '../engine/rack.js';
import { arrangeRack } from './arrange.js';
import { Tile } from './Tile.jsx';

const PLAYERS = [
  { name: 'You', type: 'human' },
  { name: 'Bot 1', type: 'ai' },
];
const ME = 0; // your seat

export function App() {
  // The GAME state: the truth about the game, only ever changed by engine functions.
  // (Passing a function means createGame runs once, not on every redraw.)
  const [game, setGame] = useState(() => createGame(PLAYERS));

  // UI state: how you arranged your rack (tile ids). Only your screen cares.
  const [order, setOrder] = useState([]);

  // DERIVED values: calculated fresh on every redraw, never stored.
  const rack = arrangeRack(game.players[ME].rack, order);
  const myTurn = game.currentPlayer === ME && game.winner === null;

  function sortRack(sortFn) {
    setOrder(sortFn(rack).map((tile) => tile.id));
  }

  function handleDraw() {
    let next = drawTile(game);
    // TEMPORARY placeholder bots (step 5 replaces this): they always just draw.
    while (next.currentPlayer !== ME && next.winner === null) {
      next = drawTile(next);
    }
    setGame(next);
  }

  return (
    <main>
      <header className="status">
        {game.players.map((player, i) =>
          i === ME ? null : (
            <span key={i}>
              {player.name}: {player.rack.length} tiles
            </span>
          ),
        )}
        <span>Pool: {game.pool.length}</span>
      </header>

      <section className="board">
        {game.board.length === 0 && <p className="hint">The table is empty.</p>}
        {game.board.map((set, i) => (
          <div className="tiles set" key={i}>
            {set.map((tile) => (
              <Tile key={tile.id} tile={tile} />
            ))}
          </div>
        ))}
      </section>

      <section className="rack">
        <div className="tiles">
          {rack.map((tile) => (
            <Tile key={tile.id} tile={tile} />
          ))}
        </div>

        <div className="buttons">
          <button onClick={() => sortRack(sortByColor)}>789</button>
          <button onClick={() => sortRack(sortByNumber)}>777</button>
          <button onClick={handleDraw} disabled={!myTurn}>
            Draw
          </button>
        </div>
      </section>
    </main>
  );
}
