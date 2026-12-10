// App.jsx — the whole game screen. For now: your dealt rack, with sort buttons.

import { useState } from 'react';
import { createGame } from '../engine/game.js';
import { sortByColor, sortByNumber } from '../engine/rack.js';
import { Tile } from './Tile.jsx';

// A real game, dealt once when the page loads (step 3 will move this into state).
const game = createGame([
  { name: 'You', type: 'human' },
  { name: 'Bot 1', type: 'ai' },
]);

export function App() {
  // `rack` is a piece of STATE: data that can change while the page is open.
  // `setRack` replaces it — and React then redraws the screen to match.
  const [rack, setRack] = useState(game.players[0].rack);

  return (
    <main>
      <h1>Tile Rummy</h1>

      <div className="tiles">
        {rack.map((tile) => (
          <Tile key={tile.id} tile={tile} />
        ))}
      </div>

      <div className="buttons">
        <button onClick={() => setRack(sortByColor(rack))}>789</button>
        <button onClick={() => setRack(sortByNumber(rack))}>777</button>
      </div>
    </main>
  );
}
