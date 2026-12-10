// FriendsRoom.jsx — create a room (or join one from an invite link), share
// the link, and see who's in the room. Starting the game comes in step 4.
//   inviteCode — the code from the link you opened, or null
//   onBack     — go back to the solo lobby

import { useState, useEffect } from 'react';
import { socket } from './socket.js';

// Remember your name on this phone, so you only type it once.
const NAME_KEY = 'tile-rummy-name';

export function FriendsRoom({ inviteCode, onBack }) {
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? '');
  const [room, setRoom] = useState(null); // the room you're in (from the server)
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  // Listen for room updates from the server while this screen is showing.
  useEffect(() => {
    socket.on('room', setRoom);
    return () => socket.off('room', setRoom);
  }, []);

  function handleReply(result) {
    setError(result.ok ? null : result.reason);
  }

  function handleEnter() {
    localStorage.setItem(NAME_KEY, name);
    if (inviteCode === null) {
      socket.emit('createRoom', name, handleReply);
    } else {
      socket.emit('joinRoom', inviteCode, name, handleReply);
    }
  }

  function handleBack() {
    socket.emit('leaveRoom');
    window.history.replaceState(null, '', '/'); // forget the ?room=… in the address bar
    onBack();
  }

  // Before you're in a room: ask your name.
  if (room === null) {
    return (
      <main className="lobby">
        <h1>Play with friends</h1>
        <p>
          {inviteCode
            ? `You're invited to room ${inviteCode}`
            : 'Start a room and invite your friends.'}
        </p>
        <input
          className="name-input"
          placeholder="Your name"
          maxLength={20}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        {error && <p className="message">{error}</p>}
        <div className="buttons">
          <button onClick={handleBack}>Back</button>
          <button onClick={handleEnter} disabled={name.trim() === ''}>
            {inviteCode ? 'Join room' : 'Create room'}
          </button>
        </div>
      </main>
    );
  }

  // In a room: show the code, the link to share, and who's here.
  const link = `${window.location.origin}/?room=${room.code}`;

  async function handleShare() {
    if (navigator.share) {
      await navigator.share({
        title: 'Tile Rummy',
        text: 'Join my game!',
        url: link,
      });
    } else {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    }
  }

  return (
    <main className="lobby">
      <h1>Room {room.code}</h1>
      <p className="hint">{link}</p>
      <div className="buttons">
        <button onClick={handleShare}>
          {copied ? 'Link copied ✓' : 'Share invite link'}
        </button>
      </div>
      <ul className="members">
        {room.members.map((member, i) => (
          <li key={i}>{member}</li>
        ))}
      </ul>
      <p className="hint">
        Waiting for friends… (starting the game comes next)
      </p>
      <div className="buttons">
        <button onClick={handleBack}>Leave room</button>
      </div>
    </main>
  );
}
