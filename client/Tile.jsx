// Tile.jsx — draws ONE tile. It's a component: a function that returns what to show.
//   tile     — a tile object from the engine, e.g. { id: 7, color: 'red', number: 7 }
//   selected — optional; true lifts the tile up to show it's been picked

export function Tile({ tile, selected = false }) {
  const lifted = selected ? ' selected' : '';

  if (tile.joker) {
    return (
      <div className={`tile joker${lifted}`}>
        <span>★</span>
      </div>
    );
  }
  return <div className={`tile ${tile.color}${lifted}`}>{tile.number}</div>;
}
