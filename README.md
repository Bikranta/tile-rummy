# Tile Rummy (working title)

A rummy-style tile game you play in your phone's browser — online with friends, or solo against AI players.

## Features

- **Solo play** against computer players, right in the browser
- **Online play** with friends: create a room, share the invite link or code, fill empty seats with AI
- **Reconnects** if your connection drops; a bot takes over a seat if someone leaves
- **Private views** — each phone only ever sees its own rack
- **Smarter bots** — they borrow tiles from the table, split runs, and save jokers for when they matter
- **Stats and leaderboard** — finished games are saved to a database
- **Games survive server restarts** — rooms in progress are saved and restored
- **Installable** — add it to your home screen and it runs full-screen like an app

## Status

🎮 Playable. Solo and online games work end to end. Still adding polish and smarter bots.

## Getting started

You need [Node.js](https://nodejs.org) **24 or newer**.

```bash
npm install       # download the tools this project uses (into node_modules/)
npm run server    # start the game server   → http://localhost:3001
npm run dev       # start the web page      → http://localhost:5173
```

Run the server and the web page in two separate terminals, then open http://localhost:5173.
On your computer, the server keeps its database in a local `.data/` folder — no setup needed.

### Other commands

```bash
npm test               # run the automated tests
npm run typecheck      # check the TypeScript types
npm run format         # tidy up code formatting
npm run build          # build the web page for deployment (into dist/)
npm start              # run the server without auto-restart (used when hosted)
npm run bench          # race bot strategies against each other
npm run sql            # an SQL playground to experiment with
```

## Project layout

```
engine/    the game rules and the bot (pure logic, no screen or network)
client/    the web page players see on their phones (React)
server/    connects players, runs online games, saves results (Socket.IO)
server/db/ database setup and migrations (Postgres, or PGlite locally)
shared/    code both client and server use: messages and game views
scripts/   developer tools: bot benchmark, SQL playground
public/    app icons and the install manifest
```

## Deploying

The server reads these settings from environment variables:

| Variable        | What it's for                                                      |
| --------------- | ------------------------------------------------------------------ |
| `DATABASE_URL`  | A hosted Postgres connection string. **Secret — never commit it.** |
| `CLIENT_ORIGIN` | The web page's address(es), comma-separated, allowed to connect    |
| `PORT`          | The port to listen on (default `3001`)                             |

The web page needs `VITE_SERVER_URL` set to the server's address when it's built.

Every push to GitHub runs formatting, type checks, tests, and a build (see `.github/workflows/ci.yml`).
