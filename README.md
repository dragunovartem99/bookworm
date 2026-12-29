# Bookworm

Bookworm turns public and private Lichess studies into opening practice. Play your side of the line and revisit the moves that haven’t stuck yet.

Paste a study link, choose a chapter and a color, then play your repertoire on the board. Bookworm plays the other side and schedules your next reviews. Your progress is saved in this browser — and, if you sign in through Lichess, synced across your devices via [bookworm-api](https://github.com/dragunovartem99/bookworm-api).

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
- Optional Lichess sign-in for cross-device progress and study-list sync (local-first: works offline and syncs later)
- “My Lichess studies” picker modal with search and checkboxes for public, unlisted and private studies
- Optional continuation against Maia 3 at the end of a line: choose a Lichess blitz rating (600–2600) and play on with no training hints or schedule changes
- Piece picker on pawn promotion (queen, rook, bishop or knight)
- Premoves during opponent replies in both repertoire training and Maia continuation; illegal or off-repertoire premoves are silently dropped
- No ads, analytics or tracking; the optional sync API stores only study IDs, titles, an encrypted Lichess token and per-card review state — never PGNs or move trees

Maia runs locally in a Web Worker via `onnxruntime-web`: the model is fetched on first use (about 27 MB with the runtime, model kept in Cache Storage) and is never downloaded during ordinary repertoire training. Continuation moves use concentrated sampling (temperature 0.5, top-p 0.9) over legal moves: for training, the opponent keeps typical human moves at the chosen Lichess blitz Elo but skips the low-probability blunder tail, so it plays noticeably stronger and blunders less than full-softmax rating-matched sampling (which t-chess uses instead). The Maia 3 model weights are AGPL-3.0 (`public/maia3/COPYING.txt`), originally from CSSLab's [Maia 3](https://github.com/CSSLab/maia3).

A new move is first shown with an arrow, then returns for unaided recall after 10 minutes. New lines follow the study tree in a stable depth-first order: the main line first, then its variations in PGN order. While a position has new replies, only those replies are automatically hinted, but every repertoire reply is accepted. Review positions have no automatic arrows. At a fork, Show branches uses blue for new, gold for every reply that needs review and gray for replies that can wait. Linear reviews have no extra move hints. Reviews rotate by the oldest due date, so replaying one variation sends it to the back of the queue. A mistake ends the current line after its correction and makes that position immediately available again. A correct unaided answer on a learning card or a due review schedules it for the next day (subsequent intervals double); extra early practice on an already graduated review card before its deadline keeps the current interval and due date. Due reviews are selected by date; new cards are introduced while learning cards wait. When no new cards remain, learning resumes at the nearest due date.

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

The production build is a static site in `dist`. Public and unlisted studies work without authentication. Standard chess is supported.

## Lichess sync

Connect Lichess with OAuth (`study:read` scope) to enable cross-device sync and import private studies. On OAuth return the browser exchanges the Lichess token once at `POST /auth/lichess` for a 90-day session token on `bookworm-api`; afterwards it syncs compact deltas of card progress, study membership/titles and gamification stats through `POST /sync`. Card keys use canonical UCI paths (`studyId:chapterId:color:e2e4/e7e5/...`). Conflicts resolve last-write-wins per card (`reviewedAt`) and per study (`updatedAt`); explicit local removals and chapter/study resets write `deleted: true` tombstones into a per-user outbox, which is applied to server deltas with last-write-wins and cleared once the server confirms the exact sent values. Sync never infers deletions by comparing study lists, so a study whose PGN is still downloading (or failed to download) is never tombstoned: studies to download live in `pendingStudyIds` and are retried on later syncs. Every sync batch is a `POST /sync` (an empty batch is a read-only pull and does not advance the server sequence); the response carries all changes since `cursor` plus the server's winning rows for any losing pushes. Each response also carries the database `epoch`: if it changes (server DB recreated), the client re-queues its local state to re-seed the server instead of wiping local progress. Study PGNs are always downloaded from `lichess.org` directly in the browser (a study's content is refreshed per device via the explicit study-sync action), never proxied by the sync API.

Deploy `bookworm-api` before deploying this frontend: the API accepts older frontend payloads, while the new client sends `stats`, `study.updatedAt` and `progress.deleted` that older API builds reject.

The sync API base URL defaults to `https://bookworm.dragunov.dev`. To develop against a locally running `bookworm-api` on port 50008, create an ignored `.env.local` with:

```sh
VITE_BOOKWORM_API_URL=http://localhost:50008
```

Add `http://localhost:5173` to the API's `ALLOWED_ORIGIN` for local development. Local data lives in IndexedDB (`bookworm` database, stores `states`, `sync`, `meta` and `backups`), hydrated before the Vue app mounts and flushed in debounced atomic batches: each `states` record holds both `state` (version 4) and its pending `outbox`, and `sync` records hold only the v3 session token, cursor, epoch and `pendingStudyIds`, so state and sync metadata commit in one transaction. On first run, legacy v2 mirror records already in IndexedDB are converted once into outbox entries so unpushed local edits survive. Unreadable or newer-version state records are backed up in the `backups` store and protected from overwrite for the session rather than silently replaced with an empty library; `localStorage` is left only for small preferences like locale and Maia ELO.

Local folders are isolated per account (guest vs per-user keys). Switching accounts never moves studies between folders, except when signing in from the guest folder with local studies/progress: the user is offered an explicit merge into the account (newer card reviews win per card; the guest folder on disk is kept as a backup). Signing out deletes the account's stored session token and Lichess tab token (so the next person on a shared computer cannot use them), shows the guest library on screen, and keeps the account's local folder, outbox and cursor on disk so signing back in resumes from a server delta. The Lichess OAuth token is tagged with its owner's `lichess_id` in `sessionStorage` and discarded if it belongs to anyone else; while signed in, a tab without a token can also retrieve its own stored Lichess token from `bookworm-api`. Sessions are stateless 90-day bearer tokens stored in IndexedDB, so sign-out clears them locally rather than revoking them server-wide.
