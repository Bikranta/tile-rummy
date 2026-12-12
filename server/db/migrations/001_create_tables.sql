-- 001_create_tables.sql — the first shape of the database.
-- Migrations are applied in order, ONCE per database (see migrate.ts).
-- Never edit a migration after it has run somewhere: add a new file instead.

-- One row per phone profile. There are no passwords: each phone keeps a
-- random secret, and we store only a HASH of it (see profiles.ts), so even
-- someone who could read this table couldn't pretend to be a player.
CREATE TABLE profiles (
  id          UUID PRIMARY KEY,
  secret_hash TEXT NOT NULL,
  name        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One row per finished game. 'online' games were played on the server
-- (trusted: they count on the public leaderboard); 'solo' games were
-- reported by a phone (they only count in that player's own stats).
CREATE TABLE games (
  id          SERIAL PRIMARY KEY,
  mode        TEXT NOT NULL CHECK (mode IN ('online', 'solo')),
  finished_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One row per player in each game (a game has 2–4 of these).
CREATE TABLE game_players (
  game_id    INTEGER NOT NULL REFERENCES games (id) ON DELETE CASCADE,
  seat       INTEGER NOT NULL,
  profile_id UUID REFERENCES profiles (id) ON DELETE SET NULL,
  name       TEXT NOT NULL,
  is_bot     BOOLEAN NOT NULL,
  score      INTEGER NOT NULL,
  won        BOOLEAN NOT NULL,
  PRIMARY KEY (game_id, seat)
);

-- An INDEX is like the index at the back of a book: it makes "find every
-- game this profile played" fast, instead of reading the whole table.
CREATE INDEX game_players_by_profile ON game_players (profile_id);
