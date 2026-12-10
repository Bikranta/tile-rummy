// App.jsx — the whole game screen.

import { useState } from 'react';
import { createGame, drawTile } from '../engine/game.js';
import { sortByColor, sortByNumber } from '../engine/rack.js';
import { syncSlots, fillSlots, moveTile } from './slots.js';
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

  // UI state: where your tiles sit in your rack, and which slot you've picked up.
  const [savedSlots, setSlots] = useState([]);
  const [selected, setSelected] = useState(null); // a slot number, or null

  // DERIVED values: calculated fresh on every redraw, never stored.
  const myRack = game.players[ME].rack;
  const slots = syncSlots(myRack, savedSlots);
  const myTurn = game.currentPlayer === ME && game.winner === null;

  function sortRack(sortFn) {
    setSlots(fillSlots(sortFn(myRack)));
    setSelected(null);
  }

  // Tap a tile to pick it up; tap another slot to move it there (or swap);
  // tap the same tile again to put it back.
  function handleSlotTap(i) {
    if (selected === null) {
      if (slots[i] !== null) {
        setSelected(i);
      }
      return;
    }
    if (selected !== i) {
      setSlots(moveTile(slots, selected, i));
    }
    setSelected(null);
  }

  function handleDraw() {
    let next = drawTile(game);
    // TEMPORARY placeholder bots (step 5 replaces this): they always just draw.
    while (next.currentPlayer !== ME && next.winner === null) {
      next = drawTile(next);
    }
    setGame(next);
    setSelected(null);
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
        <div className="rack-grid">
          {slots.map((id, i) => (
            <div className="slot" key={i} onClick={() => handleSlotTap(i)}>
              {id !== null && (
                <Tile
                  tile={myRack.find((tile) => tile.id === id)}
                  selected={i === selected}
                />
              )}
            </div>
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
