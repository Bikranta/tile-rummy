// profile.js — this phone's profile: who you are, so your stats are yours.
// Kept in localStorage (not sessionStorage) because stats should LAST:
// closing the tab or restarting the phone must not start you over.
//
// Every time the page connects to the server, it signs in automatically.
// No passwords: the phone's secret is the proof (the server keeps a hash).

import { socket } from './socket.js';

const PROFILE_KEY = 'tile-rummy-profile';
export const NAME_KEY = 'tile-rummy-name'; // your display name, shared with FriendsRoom

function savedProfile() {
  const saved = localStorage.getItem(PROFILE_KEY);
  return saved === null ? null : JSON.parse(saved);
}

function currentName() {
  return localStorage.getItem(NAME_KEY) || 'Player';
}

// Ask the server for a brand-new profile, and keep it.
function createProfile() {
  socket.emit('newProfile', currentName(), (result) => {
    if (result.ok) {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(result.profile));
    }
  });
}

// Sign in with the saved profile, or make one if this phone has none.
export function signIn() {
  const profile = savedProfile();
  if (profile === null) {
    createProfile();
    return;
  }
  socket.emit('signIn', profile, currentName(), (result) => {
    // The server doesn't know this profile (e.g. its database was reset):
    if (!result.ok) {
      createProfile();
    }
  });
}

// Sign in on every connection: the first one, and every reconnection.
// (Also call signIn() again after changing your name, to update it.)
if (socket !== null) {
  socket.on('connect', signIn);
}
