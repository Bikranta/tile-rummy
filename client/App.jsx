// App.jsx — the whole game screen.

import { useState } from 'react';
import { createGame, drawTile, playTurn } from '../engine/game.js';
import { sortByColor, sortByNumber } from '../engine/rack.js';
import { syncSlots, fillSlots, moveTile } from './slots.js';
import { placeTile, takeTile, NEW_SET } from './draft.js';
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
  const [selected, setSelected] = useState(null); // id of the tile you picked up, or null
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
    setSelected(null);
  }

  // Tapping a rack slot: pick up a tile, move/swap within the rack,
  // or bring a tile you played this turn back from the board.
  function handleSlotTap(i) {
    if (selected === null) {
      if (slots[i] !== null) setSelected(slots[i]);
      return;
    }
    const from = slots.indexOf(selected);
    if (from !== -1) {
      // The picked-up tile is in your rack: move or swap it.
      setSlots(moveTile(slots, from, i));
    } else if (myRack.some((tile) => tile.id === selected)) {
      // It's on the board, but it came from YOUR rack: take it back.
      setDraft(takeTile(board, selected));
      if (slots[i] === null) {
        setSlots(slots.map((id, j) => (j === i ? selected : id)));
      }
    }
    setSelected(null);
  }

  // Tapping a set on the board (or + New set): put the picked-up tile there.
  function handleSetTap(target) {
    if (selected === null || !myTurn) return;
    setDraft(placeTile(board, findTile(selected), target));
    setSelected(null);
    setMessage(null);
  }

  // Tapping a tile on the board: pick it up, or (if holding one) drop it in this set.
  function handleBoardTileTap(event, setIndex, id) {
    event.stopPropagation(); // don't ALSO count this as tapping the set around it
    if (selected === null) {
      if (myTurn) setSelected(id);
    } else {
      handleSetTap(setIndex);
    }
  }

  function handleUndo() {
    setDraft(null);
    setSelected(null);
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
    setSelected(null);
    setMessage(null);
  }

  function handleDraw() {
    setGame(playBots(drawTile(game)));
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

      {game.winner !== null && (
        <p className="banner">{game.players[game.winner].name} won! 🎉</p>
      )}

      <section className="board">
        {board.length === 0 && <p className="hint">The table is empty.</p>}
        {board.map((set, setIndex) => (
          <div
            className="tiles set"
            key={setIndex}
            onClick={() => handleSetTap(setIndex)}
          >
            {set.map((tile) => (
              <Tile
                key={tile.id}
                tile={tile}
                selected={tile.id === selected}
                onClick={(event) =>
                  handleBoardTileTap(event, setIndex, tile.id)
                }
              />
            ))}
          </div>
        ))}
        {myTurn && selected !== null && (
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
                <Tile tile={findTile(id)} selected={id === selected} />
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
