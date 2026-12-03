# Nova Chess

A polished browser chess game. Play **Nova**, a Stockfish-powered AI with chat comments, or send a friend a link to play live in real time. No sign-up.

**Play now:** [rajpootatif160-spec.github.io/nova-chess](https://rajpootatif160-spec.github.io/nova-chess/)

## Features

- Full legal chess (castling, en passant, promotion, check, mate, stalemate, threefold repetition, 50-move rule, insufficient material)
- Solo vs Nova at Easy, Medium, Hard, or Master, playing White, Black, or random
- Play a friend via a share link (peer-to-peer with PeerJS)
- Clocks (none, 5+0, 10+0), undo vs the AI, resign, draw offer, rematch
- Drag-and-drop or click-to-move, last-move and legal-move highlights, SAN move list, captured pieces
- Classic green or brown boards (plus more themes), crisp piece sets, move sounds, and a layout that works on phones

## New in v2

- **Bot vs Bot** with plain-English commentary on every move (what it does, how good it was by Stockfish eval, best-move comparison, opening name), eval bar, play/pause, speed and step controls
- **Capture hints** use a lichess/chess.com-style hollow translucent ring on every piece you can take, including en passant
- **Friend chat** with emoji reactions and an unread badge, plus **takeback requests** the opponent can accept or decline
- Board themes and 3 open-license piece sets (choice saved on the device)
- **Rankings**: local Elo-style profiles and leaderboard

## New in v4

- Capture hints use a lichess/chess.com-style hollow translucent ring (no pink glow)
- Default **Merida** pieces (GPLv2+), with Classic (cburnett, GPLv2+) and Chessnut (Apache 2.0) as alternatives
- Default board is chess.com-style classic green; a **Night** theme keeps black pieces readable with a light outline
- Wood-style sounds for move, capture, check, castle, promotion, game start/end and low time, with a mute toggle in the header

## Global rankings

The live site is built with a Supabase backend when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set at build time (never commit those values). Use the publishable key (or a legacy JWT anon key), not the secret / service_role key.

- The Rankings screen defaults to the **Global** board (top 50 by rating), with a **This device** tab for local profiles.
- After every rated game the current profile is upserted.
- If a name is already taken on the global board and this device has never used it, you will be asked to pick a unique name.
- If the network is down, ratings still update locally and the board falls back to This device.

Table: `public.players(name text primary key, rating, games, wins, losses, draws, updated_at)`. The anon role needs select, insert and update (name 1–24 characters).

## Run locally

Needs Node 20+ (the game was built with Node 24 and Vite 8).

```bash
npm install
npm run dev
```

Then open the URL Vite prints. Production build: `npm run build` and `npm run preview`.

## Credits

- Rules: [chess.js](https://github.com/jhlywa/chess.js)
- Engine: [Stockfish](https://stockfishchess.org/) (WASM, single-threaded)
- Piece sets from [Lichess](https://github.com/lichess-org/lila): Merida (GPLv2+), cburnett (GPLv2+), Chessnut (Apache 2.0)
