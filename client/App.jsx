// App.jsx — picks which screen to show.
//   playing with friends   → FriendsRoom (the room, then the online game)
//   a solo game chosen     → SoloGame (which shows the game, then game over)
//   otherwise              → Lobby
// The solo GAME itself now lives in SoloGame; App only remembers what you chose.

import { useState } from 'react';
import { Lobby } from './Lobby.jsx';
import { SoloGame } from './SoloGame.jsx';
import { FriendsRoom } from './FriendsRoom.jsx';
import { socket } from './socket.js';

// If you opened an invite link like /?room=KQ7M, this is "KQ7M"; otherwise null.
const INVITE_CODE = new URLSearchParams(window.location.search).get('room');

export function App() {
  // The seats for a solo game you started, or null while in the lobby.
  const [soloPlayers, setSoloPlayers] = useState(null);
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
  if (soloPlayers !== null) {
    return (
      <SoloGame
        players={soloPlayers}
        onPlayAgain={() => setSoloPlayers(null)}
      />
    );
  }
  return (
    <Lobby onStart={setSoloPlayers} onFriends={() => setWithFriends(true)} />
  );
}
