// draft.js — changing the DRAFT board while you plan your turn.
// The draft is UI state: the real game only changes when you press Done
// and playTurn says the play is legal.

// Pass this as `target` to start a new set instead of joining an existing one.
export const NEW_SET = 'new';

// Put `tiles` into set number `target` (or a new set), taking them out of
// wherever they were on the board first. Sets left empty disappear.
export function placeTiles(board, tiles, target) {
  const ids = tiles.map((tile) => tile.id);

  // 1. Take the tiles out of their old sets, if they were on the board at all.
  //    (Empty sets stay for now, so set numbers don't shift before step 2.)
  const without = board.map((set) => set.filter((t) => !ids.includes(t.id)));

  // 2. Put them in their new place.
  const placed =
    target === NEW_SET
      ? [...without, tiles]
      : without.map((set, i) => (i === target ? [...set, ...tiles] : set));

  // 3. Now it's safe to drop empty sets.
  return placed.filter((set) => set.length > 0);
}

// Take the tiles with these ids off the board (e.g. back to your rack).
// Sets left empty disappear.
export function takeTiles(board, ids) {
  const without = board.map((set) => set.filter((t) => !ids.includes(t.id)));
  return without.filter((set) => set.length > 0);
}
