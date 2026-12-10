// App.jsx — owns the game, and picks which screen to show.
//
// For SOLO games the screen is derived from the game — nothing else is stored:
//   no game yet        → Lobby
//   someone has won    → Game over
//   otherwise          → the game itself
// Playing with friends is a separate choice you make, so that one IS stored.

import { useState } from 'react';
import { createGame } from '../engine/game.js';
import { Lobby } from './Lobby.jsx';
import { GameScreen } from './GameScreen.jsx';
import { GameOver } from './GameOver.jsx';
import { FriendsRoom } from './FriendsRoom.jsx';
import { socket } from './socket.js';

// If you opened an invite link like /?room=KQ7M, this is "KQ7M"; otherwise null.
const INVITE_CODE = new URLSearchParams(window.location.search).get('room');

export function App() {
  const [game, setGame] = useState(null); // null = no game yet (in the lobby)
  // The invite you arrived with; cleared when you go back, so it's used once.
  const [inviteCode, setInviteCode] = useState(INVITE_CODE);
  // An invite link takes you straight to the friends screen.
  const [withFriends, setWithFriends] = useState(
    INVITE_CODE !== null && socket !== null,
  );

  if (withFriends) {
    return (
      <FriendsRoom
        inviteCode={inviteCode}
        onBack={() => {
          setInviteCode(null);
          setWithFriends(false);
        }}
      />
    );
  }
  if (game === null) {
    return (
      <Lobby
        onStart={(players) => setGame(createGame(players))}
        onFriends={() => setWithFriends(true)}
      />
    );
  }
  if (game.winner !== null) {
    return <GameOver game={game} onPlayAgain={() => setGame(null)} />;
  }
  return <GameScreen game={game} setGame={setGame} />;
}
