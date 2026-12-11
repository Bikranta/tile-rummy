// Opponent.jsx — another player at the table, shown as the BACK of their rack:
// one face-down tile for each tile they hold.
//   player — what we can see of this player (a PlayerView)
//   side   — 'north', 'west' or 'east' (where they sit on your screen)
//   active — true while it's their turn

const MAX_BACKS = 14; // beyond this, the number alone tells the story

export function Opponent({ player, side, active }) {
  const count = player.tileCount; // the view only HAS the count

  return (
    <div className={`opponent ${side}${active ? ' active' : ''}`}>
      <span>
        {player.name}
        {active && ' 💭'}
      </span>
      <div className="tile-backs">
        {/* Only the COUNT is used — never which tiles they are. */}
        {Array.from({ length: Math.min(count, MAX_BACKS) }, (_, i) => (
          <div className="tile-back" key={i} />
        ))}
      </div>
      <span>{count}</span>
    </div>
  );
}
