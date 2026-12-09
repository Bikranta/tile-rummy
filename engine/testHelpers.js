// Small helpers shared by the test files, so tests stay short and readable.
// The ids don't matter for the rules being tested, so they're fixed values.

// tile('red', 6) → { id: 0, color: 'red', number: 6 }
export function tile(color, number) {
  return { id: 0, color: color, number: number };
}

// joker() → { id: 104, joker: true }
export function joker() {
  return { id: 104, joker: true };
}
