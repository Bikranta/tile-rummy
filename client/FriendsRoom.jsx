// FriendsRoom.jsx — create a room (or join one from an invite link), share
// the link, set up the seats, then play the game online.
//   inviteCode — the code from the link you opened, or null
//   onBack     — go back to the solo lobby

import { useState, useEffect } from 'react';
import { socket } from './socket.js';
import { GameScreen } from './GameScreen.jsx';
import { GameOver } from './GameOver.jsx';

// Remember your name on this phone, so you only type it once.
const NAME_KEY = 'tile-rummy-name';

// How each kind of seat is described to the players.
const SEAT_LABELS = {
  invite: '✉️ waiting for a friend…',
  ai: '🤖 Bot',
  off: '— off —',
};

// The buttons the host gets for each seat.
const SEAT_CHOICES = [
  { choice: 'invite', label: 'Invite' },
  { choice: 'ai', label: 'AI' },
  { choice: 'off', label: 'Off' },
];

export function FriendsRoom({ inviteCode, onBack }) {
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? '');
  const [room, setRoom] = useState(null); // the room you're in (from the server)
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [gameView, setGameView] = useState(null); // your view of the game, once it starts

  // Listen to the server while this screen is showing.
  useEffect(() => {
    function handleKicked() {
      setRoom(null);
      setError('The host removed you from the room.');
    }
    socket.on('room', setRoom);
    socket.on('kicked', handleKicked);
    socket.on('game', setGameView);
    return () => {
      socket.off('room', setRoom);
      socket.off('kicked', handleKicked);
      socket.off('game', setGameView);
    };
  }, []);

  // Send a move to the server, and give back its answer when it arrives.
  // A Promise is "an answer that will come later" — GameScreen awaits it.
  function sendMove(move) {
    return new Promise((resolve) => socket.emit('move', move, resolve));
  }

  // Online, a play is sent as tile IDS only — the server looks up the real
  // tiles itself, so nobody can send made-up ones (see server/match.ts).
  function handlePlay(board) {
    const idBoard = board.map((set) => set.map((tile) => tile.id));
    return sendMove({ type: 'play', board: idBoard });
  }

  function handleDraw() {
    return sendMove({ type: 'draw' });
  }

  // Host only: change a seat — asking first if that would remove a friend.
  function handleSeatChoice(seatIndex, choice) {
    const seat = room.seats[seatIndex];
    if (seat.kind === choice) return; // already that
    if (
      seat.kind === 'human' &&
      !window.confirm(`Remove ${seat.name} from the room?`)
    ) {
      return; // the host changed their mind
    }
    socket.emit('setSeat', seatIndex, choice);
  }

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

  // The game has started: the same GameScreen as solo, wired to the server.
  if (gameView !== null && gameView.winner === null) {
    return (
      <GameScreen view={gameView} onPlay={handlePlay} onDraw={handleDraw} />
    );
  }
  if (gameView !== null) {
    // "Play again" goes back to the room, where the host can start a new game.
    return <GameOver view={gameView} onPlayAgain={() => setGameView(null)} />;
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
      <ol className="seats">
        {room.seats.map((seat, i) => (
          <li key={i} className={i === room.mySeat ? 'mine' : ''}>
            <span className="seat-name">
              {seat.kind === 'human'
                ? `${seat.name}${seat.isHost ? ' (host)' : ''}${i === room.mySeat ? ' — you' : ''}`
                : SEAT_LABELS[seat.kind]}
            </span>
            {/* Only the host gets buttons, and never on their own seat. */}
            {room.amHost && i !== room.mySeat && (
              <span className="seat-choices">
                {SEAT_CHOICES.map(({ choice, label }) => (
                  <button
                    key={choice}
                    className={seat.kind === choice ? 'chosen' : ''}
                    onClick={() => handleSeatChoice(i, choice)}
                  >
                    {label}
                  </button>
                ))}
              </span>
            )}
          </li>
        ))}
      </ol>
      <p className="hint">
        {room.startProblem ??
          (room.amHost ? 'Ready to start!' : 'Waiting for the host to start…')}
      </p>
      <div className="buttons">
        <button onClick={handleBack}>Leave room</button>
        {room.amHost && (
          <button
            onClick={() => socket.emit('startGame')}
            disabled={room.startProblem !== null}
          >
            Start game
          </button>
        )}
      </div>
    </main>
  );
}
