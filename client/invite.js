// invite.js — reading the room code out of an invite link.

// Links get mangled on their way between phones: chat apps and share
// menus can glue text onto the end ("?room=KQ7M Join my game!"), or change
// the case. So instead of trusting the whole value, pick out the first
// 4-character code in it. Returns the code in capitals, or null.
export function inviteCodeFrom(search) {
  const value = new URLSearchParams(search).get('room');
  if (value === null) return null;
  const match = value.match(/[A-Za-z0-9]{4}/); // the first 4 letters/digits in a row
  return match === null ? null : match[0].toUpperCase();
}
