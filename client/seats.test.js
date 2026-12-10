import { describe, test, expect } from 'vitest';
import { sideOf } from './seats.js';

describe('sideOf', () => {
  test('4 players: you at the bottom, then clockwise west, north, east', () => {
    expect(sideOf(0, 0, 4)).toBe('south');
    expect(sideOf(1, 0, 4)).toBe('west');
    expect(sideOf(2, 0, 4)).toBe('north');
    expect(sideOf(3, 0, 4)).toBe('east');
  });

  test('2 players: the other player sits opposite you', () => {
    expect(sideOf(1, 0, 2)).toBe('north');
  });

  test('3 players: one on each side of you', () => {
    expect(sideOf(1, 0, 3)).toBe('west');
    expect(sideOf(2, 0, 3)).toBe('east');
  });

  test("on a friend's phone, THEY are at the bottom (Phase 3)", () => {
    // Seen by seat 2 in a 4-player game: the order wraps around with %
    expect(sideOf(2, 2, 4)).toBe('south');
    expect(sideOf(3, 2, 4)).toBe('west');
    expect(sideOf(0, 2, 4)).toBe('north');
    expect(sideOf(1, 2, 4)).toBe('east');
  });
});
