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
- Keyboard shortcuts (matched by physical `event.code` positions, so they work identically on English, Russian and other keyboard layouts): `F` for the main status-panel action (continue/review), `G` to play with Maia (from a finished line, to start the game in setup or to restart it mid-game), `H` to reveal a move, `B` to show/hide branches, `Esc` to return to training, `Q`/`R`/`B`/`N` to pick a promotion piece and `Esc` to cancel promotion
- Premoves during opponent replies in both repertoire training and Maia continuation; illegal or off-repertoire premoves are silently dropped
- No ads, analytics or tracking; the optional sync API stores only study IDs, titles, an encrypted Lichess token and per-card review state — never PGNs or move trees

Maia runs locally in a Web Worker via `onnxruntime-web`: the model is fetched on first use (about 27 MB with the runtime, model kept in Cache Storage) and is never downloaded during ordinary repertoire training. Continuation moves use concentrated sampling (temperature 0.5, top-p 0.9) over legal moves: for training, the opponent keeps typical human moves at the chosen Lichess blitz Elo but skips the low-probability blunder tail, so it plays noticeably stronger and blunders less than full-softmax rating-matched sampling (which t-chess uses instead). The Maia 3 model weights are AGPL-3.0 (`public/maia3/COPYING.txt`), originally from CSSLab's [Maia 3](https://github.com/CSSLab/maia3).

Each training session walks the board along the exact move path to the next scheduled card (context moves run at 2× standard speed — 90 ms slides stepped every 90 ms so CSS transitions never overlap — and only the final move into the review position plays the standard 180 ms animation) so you see how the position arises instead of teleporting into mid-line, and the queue order matches the stat tiles from left to right: due reviews (oldest `due` first), then learning cards (`interval = 0` in FIFO due order, no timers to wait out), then new cards in PGN order. Once you are on that position, you play the variation out normally — opponent replies lead further down the same branch until the line ends and shows the summary (Continue goes to the next scheduled card, so remaining due reviews are served before any learning cards or mistakes picked up along the way). On the selected card's starting position the prompt and target refer to its chosen move (a new card shows a hint arrow on that target move and stays in learning until recalled without hints); further down the line positions with unseen replies show hints for their new moves. Review positions show no arrows until you open branches (blue for new, gold for needs review, gray for learned). A mistake or reveal marks the failed move (`interval = 0`, `lapses + 1`) and shows its hint immediately; playing the right reply continues the current line (`guided` keeps a move in learning, while unaided `recalled` graduates it). Reloading the page plays the path preview from chapter start to your saved position and then restores your exact target, prompt and mistake state (unless you left on the summary screen, which is restored directly) Any correct unaided recall graduates a learning card or advances a due review to the next day (subsequent intervals double); extra practice before a graduated review card's deadline keeps its current interval and due date. Once nothing is due, extra practice rotates already-studied cards by least recent review and never sneaks in new cards.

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

Connect Lichess with OAuth (`study:read` scope) to enable cross-device sync and import private studies. On OAuth return the browser exchanges the Lichess token once at `POST /auth/lichess` for a 90-day session token on `bookworm-api`; afterwards it syncs compact deltas of study membership/titles/training color, card progress, scope reset watermarks and gamification stats through `POST /sync` (the only sync endpoint). Card keys use canonical UCI paths (`studyId:chapterId:color:e2e4/e7e5/...`).

Each study also stores `color` (`white` or `black`): a newly imported study takes its initial color from the Lichess `Orientation` PGN header, afterwards manual color choices win (PGN refreshes keep them), and the chosen orientation syncs across devices and applies when the study is selected. Conflicts resolve last-write-wins per card (`reviewedAt`) and per study (`title` and `color` together by `updatedAt`); study `updatedAt` is bumped only when `title` or `color` actually change, so a PGN-only refresh never overwrites another device's title/color choice. Sync uses an explicit per-user outbox where every entry carries a local revision (`{rev, value}`); `ackSentEntries` clears a sent entry only if its `rev` still matches the sent one, so in-flight edits are never lost, and server delta rows never delete pending outbox entries. Losing pushes receive the server's winning row in the same response and the client applies that winner with the same LWW rule. Sync never infers deletions by comparing study lists or local PGNs against server membership.

Chapter/study progress resets are watermarks only — no server-side per-card tombstone fan-out: a local reset writes one outbox watermark `{prefix, resetAt}` (for example `studyId:` or `studyId:chapterId:`) and clears matching local progress immediately. The server stores `scope_resets` (LWW by `resetAt`), never writes incoming cards with `reviewedAt <= resetAt` (even cards it has never seen before), and filters reset-covered stored rows out of every response. The client applies `resets` after progress and study deltas, removing covered local progress and outbox cards. Study deletion also writes a `studyId:` watermark so never-before-seen offline branches cannot revive progress after a re-import. Every `/sync` response carries all current reset watermarks for the user.

Every sync request is a `POST /sync` (`studies`, `progress`, `resets`, optional `stats` and `since`). Only batches with `studies` or `progress` advance `seq`; pull-only, reset-only and stats-only batches leave `seq` unchanged. The response carries changes since `cursor` (a full snapshot if any push loses, which includes every server winner), all current `resets`, current `stats` (always returned in full when present, last-write-wins by `stats.updatedAt`) and the database `epoch`. If `epoch` changes (server SQLite file deleted and recreated), valid stateless session tokens still work: `/sync` recreates a missing `users` row without touching `token_enc`, and the client re-queues its local studies, cards and stats to re-seed the fresh server instead of wiping local progress. Study PGNs are always downloaded from `lichess.org` directly in the browser. Missing PGN downloads are tracked in `pendingStudies` (server metadata persisted together with `cursor`, so delayed retries keep the server's `color`/`title`/`updatedAt` instead of PGN header defaults) and retried with exponential backoff (30s up to 15 minutes, capped per round, with scheduled sync wakeups) without making a healthy server sync look offline.

**Forward-compatible protocol and schema.** Deploy `bookworm-api` before frontend changes that read new response fields. The API ignores unknown request JSON fields (no `DisallowUnknownFields`), and `openapi.yaml` allows extra properties — new features must be added as optional fields with defaults rather than new required shapes. Client state parsing tolerates version bumps and extra fields as long as core fields are valid; unreadable or structurally malformed state records are backed up together with their outbox in `backups` and protected from overwrite for the session.

Local sync scheduling is explicit: local edits enqueue sync through the store's local-edit notifications, while applying server responses never schedules another push. Sync rounds are bound to their `{userId, sessionToken}` pair and are cancelled (without touching folders or persisting cursor) if the user signs out or switches accounts in flight. Sync errors surface their server message in the account menu and retry with exponential backoff (5s up to 60s).

The sync API base URL defaults to `https://bookworm.dragunov.dev`. To develop against a locally running `bookworm-api` on port 50008, create an ignored `.env.local` with:

```sh
VITE_BOOKWORM_API_URL=http://localhost:50008
```

Add `http://localhost:5173` to the API's `ALLOWED_ORIGIN` for local development. Local data lives in IndexedDB (`bookworm` database, stores `states`, `sync`, `meta` and `backups`, `DB_VERSION` stays 1), hydrated before the Vue app mounts and flushed in debounced batches. Each `states` record atomically holds `state` (version 4) and its versioned `outbox` (`version: 1`, entries `{rev, value}` with stored revisions preserved on read); `sync` records hold the v3 session token, cursor, epoch and `pendingStudies` and commit in the same IndexedDB transaction when scheduled together. Legacy bare (non-`{rev, value}`) outbox entries and legacy v2 mirror sync records are ignored on read, not converted. `localStorage` is left only for small preferences like locale and Maia ELO.

There is one reactive library store (`activeLibraryState`) backed by the per-user cache — components do not run deep state watchers to persist or schedule syncs. Local preferences write through the store without touching the outbox. Database handles close on `versionchange` so future IndexedDB upgrades are not blocked forever by an idle tab.

Local folders are isolated per account (guest vs per-user keys). Switching accounts never moves studies between folders, except when signing in from the guest folder with local studies/progress: the user is offered an explicit one-time merge into the account. On confirmation, guest data is merged into the account (newer card reviews win per card), a guest snapshot is saved under a separate local backup key and the active guest folder is cleared — so signing out and back in never re-merges or resurrects previously removed guest studies. Signing out deletes the account's stored session token and Lichess tab token, shows the guest library and keeps the account's local folder, outbox and cursor on disk. The Lichess OAuth token is tagged with its owner's `lichess_id` in `sessionStorage` and discarded if it belongs to anyone else; while signed in, a tab without a token can also retrieve its own stored Lichess token from `bookworm-api`. Sessions are stateless 90-day bearer tokens stored in IndexedDB, so sign-out clears them locally rather than revoking them server-wide.
