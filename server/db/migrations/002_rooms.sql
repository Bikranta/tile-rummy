-- 002_rooms.sql — rooms and games IN PROGRESS, so a server restart (like
-- every deploy) doesn't wipe them. One row per open room; its whole state
-- (seats, game, tiles…) is stored as JSON. The row is deleted when the room
-- closes, so this table only ever holds rooms that are still being used.

CREATE TABLE rooms (
  code       TEXT PRIMARY KEY,
  state      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
