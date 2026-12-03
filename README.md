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
- Piece set: [cburnett](https://github.com/lichess-org/lila) (Lichess)
