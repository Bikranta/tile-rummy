// session.js — remembers which room you're in, and your seat's secret token,
// so you can get your seat back after a refresh or a dropped connection.
//
// sessionStorage (not localStorage): it survives a refresh, but each browser
// TAB has its own — so two tabs are two different players, as they should be.

const KEY = 'tile-rummy-session';

// { code, token } or null
export function loadSession() {
  const saved = sessionStorage.getItem(KEY);
  return saved === null ? null : JSON.parse(saved);
}

export function saveSession(code, token) {
  sessionStorage.setItem(KEY, JSON.stringify({ code, token }));
}

export function clearSession() {
  sessionStorage.removeItem(KEY);
}
