// App.jsx — the whole game screen. For now, just a few sample tiles.

import { Tile } from './Tile.jsx';

export function App() {
  return (
    <main>
      <h1>Tile Rummy</h1>
      <div className="tiles">
        <Tile tile={{ id: 1, color: 'red', number: 11 }} />
        <Tile tile={{ id: 2, color: 'blue', number: 10 }} />
        <Tile tile={{ id: 3, color: 'orange', number: 13 }} />
        <Tile tile={{ id: 4, color: 'black', number: 13 }} />
        <Tile tile={{ id: 5, joker: true }} />
      </div>
    </main>
  );
}
