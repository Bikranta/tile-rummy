// App.jsx — picks which screen to show.
//   playing with friends   → FriendsRoom (the room, then the online game)
//   a solo game chosen     → SoloGame (which shows the game, then game over)
//   otherwise              → Lobby
// The solo GAME itself now lives in SoloGame; App only remembers what you chose.

import { useState } from 'react';
import { Lobby } from './Lobby.jsx';
import { SoloGame } from './SoloGame.jsx';
import { FriendsRoom } from './FriendsRoom.jsx';
import { StatsScreen } from './StatsScreen.jsx';
import { socket } from './socket.js';
import { loadSession } from './session.js';
import { inviteCodeFrom } from './invite.js';

// If you opened an invite link like /?room=KQ7M, this is "KQ7M"; otherwise null.
const INVITE_CODE = inviteCodeFrom(window.location.search);

export function App() {
  // The seats for a solo game you started, or null while in the lobby.
  const [soloPlayers, setSoloPlayers] = useState(null);
  // The invite you arrived with; cleared when you go back, so it's used once.
  const [inviteCode, setInviteCode] = useState(INVITE_CODE);
  // An invite link — or a seat this tab was already sitting in (after a
  // refresh) — takes you straight to the friends screen.
  const [withFriends, setWithFriends] = useState(
    socket !== null && (INVITE_CODE !== null || loadSession() !== null),
  );

  // Showing the stats screen?
  const [showStats, setShowStats] = useState(false);

  if (showStats) {
    return <StatsScreen onBack={() => setShowStats(false)} />;
  }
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
    <Lobby
      onStart={setSoloPlayers}
      onFriends={() => setWithFriends(true)}
      onStats={() => setShowStats(true)}
    />
  );
}
