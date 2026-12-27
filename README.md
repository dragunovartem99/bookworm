# Bookworm

Bookworm turns public and private Lichess studies into opening practice. Play your side of the line and revisit the moves that haven’t stuck yet.

Paste a study link, choose a chapter and a color, then play your repertoire on the board. Bookworm plays the other side and schedules your next reviews. Your progress is saved in this browser.

## MVP

- Multiple public or private Lichess studies, imported by URL or ID
- Optional Lichess sign-in with OAuth PKCE and read-only study access
- Study sync that mirrors the Lichess tree (pruning removed chapters and branches) while keeping move IDs and progress for surviving moves
- All chapters and PGN variations
- White or Black training with an interactive board
- Guided first encounters, followed by unaided recall
- Automatic opponent moves and multiple accepted repertoire moves
- Spaced repetition per study, chapter, color and repertoire move
- Browser-local study data, preferences and progress
- Optional continuation against Maia 3 at the end of a line: choose a Lichess blitz rating (600–2600) and play on with no training hints or schedule changes
- Piece picker on pawn promotion (queen, rook, bishop or knight)
- No backend or tracking

Maia runs locally in a Web Worker via `onnxruntime-web`: the model is fetched on first use (about 27 MB with the runtime, model kept in Cache Storage) and is never downloaded during ordinary repertoire training. Continuation moves use concentrated sampling (temperature 0.5, top-p 0.9) over legal moves: for training, the opponent keeps typical human moves at the chosen Lichess blitz Elo but skips the low-probability blunder tail, so it plays noticeably stronger and blunders less than full-softmax rating-matched sampling (which t-chess uses instead). The Maia 3 model weights are AGPL-3.0 (`public/maia3/COPYING.txt`), originally from CSSLab's [Maia 3](https://github.com/CSSLab/maia3).

A new move is first shown with an arrow, then returns for unaided recall after 10 minutes. New lines follow the study tree in a stable depth-first order: the main line first, then its variations in PGN order. While a position has new replies, only those replies are automatically hinted, but every repertoire reply is accepted. Review positions have no automatic arrows. At a fork, Show branches uses blue for new, gold for every reply that needs review and gray for replies that can wait. Linear reviews have no extra move hints. Reviews rotate by the oldest due date, so replaying one variation sends it to the back of the queue. A mistake ends the current line after its correction and makes that position immediately available again. A correct unaided answer schedules a card for the next day; subsequent intervals double. Due reviews are selected by date; new cards are introduced while learning cards wait. When no new cards remain, learning starts automatically by the nearest due date.

## Development

Requires Node 24+.

```sh
npm install
npm run dev
```

Checks:

```sh
npm run format:check
npm run types:check
npm run lint:check
npm test
npm run build
```

The production build is a static site in `dist`. Public and unlisted studies work without authentication. To import or sync private studies, connect Lichess with OAuth; Bookworm requests only the `study:read` scope. The access token and PKCE login state are kept in `sessionStorage`, so the connection survives redirects and reloads in the current tab but is not saved permanently. Standard chess is supported.
