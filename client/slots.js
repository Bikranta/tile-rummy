// slots.js — your rack as rows of slots, like a real tile rack.
// This is screen-only (UI) state: the engine, the server and other players never see it.
//
// `slots` is an array of tile ids, or null for an empty slot. Each row has
// SLOTS_PER_ROW slots, so slots 0–9 are the top row and 10–19 the bottom row.

export const SLOTS_PER_ROW = 10;
const MIN_ROWS = 2;

// Make the saved slots match the tiles you really have (the game is the truth):
// tiles that left your rack leave gaps; new tiles go into the first empty slots.
export function syncSlots(rack, slots) {
  const rackIds = new Set(rack.map((tile) => tile.id));

  // 1. Keep each slot's tile only if it's still in your rack.
  const result = slots.map((id) => (rackIds.has(id) ? id : null));
  while (result.length < SLOTS_PER_ROW * MIN_ROWS) {
    result.push(null);
  }

  // 2. Put each tile that has no slot yet into the first empty slot.
  const placed = new Set(result);
  for (const tile of rack) {
    if (!placed.has(tile.id)) {
      if (!result.includes(null)) {
        result.push(...Array(SLOTS_PER_ROW).fill(null)); // full: add a row
      }
      result[result.indexOf(null)] = tile.id;
    }
  }
  return result;
}

// Slots holding `tiles` in this order from the top-left, then empty slots.
// Used by the 789 / 777 buttons.
export function fillSlots(tiles) {
  const rows = Math.max(MIN_ROWS, Math.ceil(tiles.length / SLOTS_PER_ROW));
  const empties = rows * SLOTS_PER_ROW - tiles.length;
  return [...tiles.map((tile) => tile.id), ...Array(empties).fill(null)];
}

// Move the tile in slot `from` to slot `to`. If `to` already holds a tile,
// the two swap places. (Moving into an empty slot is just swapping with null!)
export function moveTile(slots, from, to) {
  const result = [...slots];
  result[from] = slots[to];
  result[to] = slots[from];
  return result;
}
