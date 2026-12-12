// screens.test.jsx — RENDER tests: draw each screen the way React would,
// and fail if drawing crashes. The other tests check logic; these catch
// mistakes in the screens themselves (like using a variable that doesn't
// exist), which neither the logic tests nor the typecheck can see in .jsx.

import { describe, test, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { createGame } from '../engine/game.js';
import { gameViewFor } from '../shared/views.ts';
import { GameScreen } from './GameScreen.jsx';
import { GameOver } from './GameOver.jsx';
import { SoloGame } from './SoloGame.jsx';
import { Lobby } from './Lobby.jsx';
import { ConnectionBanner } from './ConnectionBanner.jsx';
import { StatsScreen } from './StatsScreen.jsx';

const players = [
  { name: 'You', type: 'human' },
  { name: 'Bot 1', type: 'ai' },
  { name: 'Bot 2', type: 'ai' },
];
const game = createGame(players, () => 0);
const nothing = () => {};

describe('screens draw without crashing', () => {
  test('the lobby', () => {
    const html = renderToString(
      <Lobby onStart={nothing} onFriends={nothing} />,
    );
    expect(html).toContain('How many players?');
  });

  test('a solo game', () => {
    const html = renderToString(
      <SoloGame players={players} onPlayAgain={nothing} />,
    );
    expect(html).toContain('Your turn');
  });

  test('the game screen, from any seat', () => {
    for (let seat = 0; seat < players.length; seat++) {
      const view = gameViewFor(game, seat);
      const html = renderToString(
        <GameScreen view={view} onPlay={nothing} onDraw={nothing} />,
      );
      expect(html).toContain('Pool: ');
    }
  });

  test('the game-over screen', () => {
    const view = gameViewFor({ ...game, winner: 1 }, 0);
    const html = renderToString(<GameOver view={view} onPlayAgain={nothing} />);
    expect(html).toContain('Bot 1 won');
  });
});

describe('connection messages', () => {
  test('say "Connecting…" at first, not an error', () => {
    const html = renderToString(<ConnectionBanner />);
    expect(html).toContain('Connecting');
  });

  test('during a game, a drop says your seat is saved', () => {
    const html = renderToString(<ConnectionBanner playing />);
    expect(html).toContain('reconnecting');
  });
});

describe('stats screen', () => {
  test('draws (while it waits for the server)', () => {
    const html = renderToString(<StatsScreen onBack={nothing} />);
    expect(html).toContain('Stats');
  });
});
