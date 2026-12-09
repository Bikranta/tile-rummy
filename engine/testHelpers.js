// Small helpers shared by the test files, so tests stay short and readable.
// The ids don't matter for the rules being tested, so they're fixed values.

// tile('red', 6)      → { id: 0, color: 'red', number: 6 }
// tile('red', 6, 42)  → { id: 42, color: 'red', number: 6 }  (when ids matter)
export function tile(color, number, id = 0) {
  return { id: id, color: color, number: number };
}

// joker()     → { id: 104, joker: true }
// joker(105)  → { id: 105, joker: true }
export function joker(id = 104) {
  return { id: id, joker: true };
}
