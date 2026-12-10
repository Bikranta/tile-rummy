// arrange.js — how YOU like your rack arranged. This is screen-only (UI) state:
// the engine, the server and other players never need to know it.
//
//   rack  — your tiles, from the game (the truth about WHICH tiles you have)
//   order — tile ids in the order you arranged them, e.g. [42, 7, 13]
// Returns the rack in your order.

export function arrangeRack(rack, order) {
  // 1. Tiles you arranged, in your order — skipping any that left your rack.
  const arranged = order
    .map((id) => rack.find((tile) => tile.id === id))
    .filter((tile) => tile !== undefined); // find() gives undefined if not found

  // 2. Tiles you haven't arranged yet (e.g. just drawn), in the game's order.
  const unarranged = rack.filter((tile) => !order.includes(tile.id));

  return [...arranged, ...unarranged];
}
