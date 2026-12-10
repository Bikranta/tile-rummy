// draft.js — changing the DRAFT board while you plan your turn.
// The draft is UI state: the real game only changes when you press Done
// and playTurn says the play is legal.

// Pass this as `target` to start a new set instead of joining an existing one.
export const NEW_SET = 'new';

// Put `tile` into set number `target` (or a new set), taking it out of
// wherever it was on the board first. Sets left empty disappear.
export function placeTile(board, tile, target) {
  // 1. Take the tile out of its old set, if it was on the board at all.
  //    (Empty sets stay for now, so set numbers don't shift before step 2.)
  const without = board.map((set) => set.filter((t) => t.id !== tile.id));

  // 2. Put it in its new place.
  const placed =
    target === NEW_SET
      ? [...without, [tile]]
      : without.map((set, i) => (i === target ? [...set, tile] : set));

  // 3. Now it's safe to drop empty sets.
  return placed.filter((set) => set.length > 0);
}

// Take the tile with this id off the board (e.g. back to your rack).
// Sets left empty disappear.
export function takeTile(board, id) {
  const without = board.map((set) => set.filter((t) => t.id !== id));
  return without.filter((set) => set.length > 0);
}
