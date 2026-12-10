// Tile.jsx — draws ONE tile. It's a component: a function that returns what to show.
// `tile` is a tile object from the engine, e.g. { id: 7, color: 'red', number: 7 }.

export function Tile({ tile }) {
  if (tile.joker) {
    return (
      <div className="tile joker">
        <span>★</span>
      </div>
    );
  }
  return <div className={`tile ${tile.color}`}>{tile.number}</div>;
}
