import { describe, test, expect } from 'vitest';
import { inviteCodeFrom } from './invite.js';

describe('inviteCodeFrom', () => {
  test('reads the code from a normal invite link', () => {
    expect(inviteCodeFrom('?room=KQ7M')).toBe('KQ7M');
  });

  test('ignores text that got glued onto the link (the F6XT bug)', () => {
    expect(inviteCodeFrom('?room=F6XT%20Join%20my%20game!')).toBe('F6XT');
    expect(inviteCodeFrom('?room=F6XT Join my game!')).toBe('F6XT');
  });

  test('accepts lowercase', () => {
    expect(inviteCodeFrom('?room=kq7m')).toBe('KQ7M');
  });

  test('is null when there is no invite', () => {
    expect(inviteCodeFrom('')).toBe(null);
    expect(inviteCodeFrom('?room=')).toBe(null);
    expect(inviteCodeFrom('?other=1')).toBe(null);
  });
});
