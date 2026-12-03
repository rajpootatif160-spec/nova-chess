# Nova Chess

A polished browser chess game. Play **Nova**, a Stockfish-powered AI with chat comments, or send a friend a link to play live in real time. No sign-up.

**Play now:** [rajpootatif160-spec.github.io/nova-chess](https://rajpootatif160-spec.github.io/nova-chess/)

## Features

- Full legal chess (castling, en passant, promotion, check, mate, stalemate, threefold repetition, 50-move rule, insufficient material)
- Solo vs Nova at Easy, Medium, Hard, or Master, playing White, Black, or random
- Play a friend via a share link (peer-to-peer with PeerJS)
- Clocks (none, 5+0, 10+0), undo vs the AI, resign, draw offer, rematch
- Drag-and-drop or click-to-move, last-move and legal-move highlights, SAN move list, captured pieces
- Three board themes, move sounds, and a layout that works on phones

## New in v2

- **Bot vs Bot** with plain-English commentary on every move (what it does, how good it was by Stockfish eval, best-move comparison, opening name), eval bar, play/pause, speed and step controls
- **Pink capture glow** for every piece you can take, including en passant
- **Friend chat** with emoji reactions and an unread badge, plus **takeback requests** the opponent can accept or decline
- 9 board themes and 4 open-license piece sets (choice saved on the device)
- **Rankings**: local Elo-style profiles and leaderboard

## Global rankings (optional)

Ratings are local by default. To make the leaderboard global, create a free Supabase project, run
`create table players(name text primary key, rating int, games int, wins int, losses int, draws int, updated_at timestamptz default now());`
enable row level security with insert/update/select policies for the anon role, and build with
`VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... npm run build`. The adapter lives in `src/rank.js`.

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
- Piece sets from [Lichess](https://github.com/lichess-org/lila): cburnett (GPLv2+), Merida (GPLv2+), Chessnut (Apache 2.0), RhosGFX (CC0)
