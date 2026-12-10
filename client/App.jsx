// App.jsx — the whole game screen.

import { useState } from 'react';
import { createGame, drawTile, playTurn } from '../engine/game.js';
import { sortByColor, sortByNumber, orderSet } from '../engine/rack.js';
import { syncSlots, fillSlots, moveTilesTo } from './slots.js';
import { placeTiles, takeTiles, NEW_SET } from './draft.js';
import { playBotTurn } from '../engine/bot.js';
import { Tile } from './Tile.jsx';

const PLAYERS = [
  { name: 'You', type: 'human' },
  { name: 'Bot 1', type: 'ai' },
];
const ME = 0; // your seat

// Let every bot take its turn, until it's your turn again (or someone won).
function playBots(game) {
  let next = game;
  while (next.currentPlayer !== ME && next.winner === null) {
    next = playBotTurn(next);
  }
  return next;
}

export function App() {
  // The GAME state: the truth about the game, only ever changed by engine functions.
  // (Passing a function means createGame runs once, not on every redraw.)
  const [game, setGame] = useState(() => createGame(PLAYERS));

  // UI state — only your screen cares about these:
  const [savedSlots, setSlots] = useState([]); // where your tiles sit in your rack
  const [selected, setSelected] = useState([]); // ids of the tiles you picked up
  const [draft, setDraft] = useState(null); // the board you're building, or null if untouched
  const [message, setMessage] = useState(null); // why a play was rejected, or null

  // DERIVED values: calculated fresh on every redraw, never stored.
  const myRack = game.players[ME].rack;
  const board = draft ?? game.board; // `??` means: use draft, unless it's null
  const onBoard = new Set(board.flat().map((tile) => tile.id));
  const inHand = myRack.filter((tile) => !onBoard.has(tile.id)); // not yet played
  const slots = syncSlots(inHand, savedSlots);
  const myTurn = game.currentPlayer === ME && game.winner === null;

  // Finds a tile object by id, wherever it is (your rack or the board).
  function findTile(id) {
    return [...myRack, ...board.flat()].find((tile) => tile.id === id);
  }

  function sortRack(sortFn) {
    setSlots(fillSlots(sortFn(inHand)));
    setSelected([]);
  }

  // Tapping any tile picks it up, or puts it down if it was already picked up.
  function toggleSelect(id) {
    setSelected(
      selected.includes(id)
        ? selected.filter((otherId) => otherId !== id)
        : [...selected, id],
    );
  }

  // Tapping a rack slot: a tile → (de)select it. An empty slot → move the
  // picked-up tiles there (including ones you played this turn, back from the board).
  function handleSlotTap(i) {
    if (slots[i] !== null) {
      toggleSelect(slots[i]);
      return;
    }
    // Only YOUR tiles can go in your rack (not ones that were already on the table).
    const mine = selected.filter((id) => myRack.some((tile) => tile.id === id));
    const fromBoard = mine.filter((id) => onBoard.has(id));
    if (fromBoard.length > 0) {
      setDraft(takeTiles(board, fromBoard));
    }
    setSlots(moveTilesTo(slots, mine, i));
    setSelected([]);
  }

  // Tapping a set's + (or + New set): put all the picked-up tiles there.
  function handleSetTap(target) {
    setDraft(placeTiles(board, selected.map(findTile), target));
    setSelected([]);
    setMessage(null);
  }

  // Tapping a tile on the board (only on your turn).
  function handleBoardTileTap(id) {
    if (myTurn) toggleSelect(id);
  }

  function handleUndo() {
    setDraft(null);
    setSelected([]);
    setMessage(null);
  }

  function handleDone() {
    const result = playTurn(game, draft);
    if (!result.ok) {
      setMessage(result.reason);
      return;
    }
    setGame(playBots(result.game));
    setDraft(null);
    setSelected([]);
    setMessage(null);
  }

  function handleDraw() {
    setGame(playBots(drawTile(game)));
    setSelected([]);
  }

  const holding = myTurn && selected.length > 0; // show the drop targets?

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

      {game.winner !== null && (
        <p className="banner">{game.players[game.winner].name} won! 🎉</p>
      )}

      <section className="board">
        {board.length === 0 && <p className="hint">The table is empty.</p>}
        {board.map((set, setIndex) => (
          <div className="tiles set" key={setIndex}>
            {orderSet(set).map((tile) => (
              <Tile
                key={tile.id}
                tile={tile}
                selected={selected.includes(tile.id)}
                onClick={() => handleBoardTileTap(tile.id)}
              />
            ))}
            {holding && (
              <button
                className="add-here"
                onClick={() => handleSetTap(setIndex)}
              >
                +
              </button>
            )}
          </div>
        ))}
        {holding && (
          <button className="new-set" onClick={() => handleSetTap(NEW_SET)}>
            + New set
          </button>
        )}
      </section>

      {message && <p className="message">{message}</p>}

      <section className="rack">
        <div className="rack-grid">
          {slots.map((id, i) => (
            <div className="slot" key={i} onClick={() => handleSlotTap(i)}>
              {id !== null && (
                <Tile tile={findTile(id)} selected={selected.includes(id)} />
              )}
            </div>
          ))}
        </div>

        <div className="buttons">
          <button onClick={() => sortRack(sortByColor)}>789</button>
          <button onClick={() => sortRack(sortByNumber)}>777</button>
          {draft === null ? (
            <button onClick={handleDraw} disabled={!myTurn}>
              Draw
            </button>
          ) : (
            <>
              <button onClick={handleUndo}>Undo</button>
              <button onClick={handleDone}>Done</button>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
