// GameScreen.jsx — the screen while a game is being played. It works the
// same for solo and online games, because it never touches a game directly:
//   view   — what this player can see (a GameView: see shared/protocol.ts)
//   onPlay — called with the board you want; answers { ok } or { ok: false, reason }
//   onDraw — called when you draw a tile
// Solo passes functions that run the engine right here; online passes
// functions that send your move to the server. The screen can't tell.

import { useState } from 'react';
import { sortByColor, sortByNumber, orderSet } from '../engine/rack.js';
import { syncSlots, fillSlots, moveTilesTo } from './slots.js';
import { placeTiles, takeTiles, NEW_SET } from './draft.js';
import { Tile } from './Tile.jsx';
import { Opponent } from './Opponent.jsx';
import { sideOf } from './seats.js';

export function GameScreen({ view, onPlay, onDraw }) {
  // UI state — only your screen cares about these:
  const [savedSlots, setSlots] = useState([]); // where your tiles sit in your rack
  const [selected, setSelected] = useState([]); // ids of the tiles you picked up
  const [draft, setDraft] = useState(null); // the board you're building, or null if untouched
  const [message, setMessage] = useState(null); // why a play was rejected, or null
  const [waiting, setWaiting] = useState(false); // sent a move, waiting for the answer

  // DERIVED values: calculated fresh on every redraw, never stored.
  const me = view.mySeat;
  const myRack = view.myRack;
  const board = draft ?? view.board; // `??` means: use draft, unless it's null
  const onBoard = new Set(board.flat().map((tile) => tile.id));
  const inHand = myRack.filter((tile) => !onBoard.has(tile.id)); // not yet played
  const slots = syncSlots(inHand, savedSlots);
  const myTurn = view.currentPlayer === me && view.winner === null && !waiting;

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

  // `async` lets us WAIT for the answer with `await` — online, it has to
  // travel to the server and back. (Solo answers at once; await is fine with that.)
  async function handleDone() {
    setWaiting(true);
    const result = await onPlay(draft);
    setWaiting(false);
    if (!result.ok) {
      setMessage(result.reason);
      return;
    }
    setDraft(null);
    setSelected([]);
    setMessage(null);
  }

  async function handleDraw() {
    setWaiting(true);
    await onDraw();
    setWaiting(false);
    setSelected([]);
  }

  const holding = myTurn && selected.length > 0; // show the drop targets?

  return (
    <main>
      <header className="status">
        <span>{view.players[me].name}</span>
        <span>Pool: {view.poolCount}</span>
        <span>{myTurn ? 'Your turn' : ''}</span>
      </header>

      <div className="table">
        {view.players.map((player, i) =>
          i === me ? null : (
            <Opponent
              key={i}
              player={player}
              side={sideOf(i, me, view.players.length)}
              active={i === view.currentPlayer}
            />
          ),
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
      </div>

      {message && <p className="message">{message}</p>}

      <section className="rack">
        <div className={`rack-grid${myTurn ? ' active' : ''}`}>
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
              <button onClick={handleUndo} disabled={waiting}>
                Undo
              </button>
              <button onClick={handleDone} disabled={waiting}>
                Done
              </button>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
