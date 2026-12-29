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

Connect Lichess with OAuth (`study:read` scope) to enable cross-device sync and import private studies. On OAuth return the browser exchanges the Lichess token once at `POST /auth/lichess` for a 90-day session token on `bookworm-api`; afterwards it syncs compact deltas of study membership/titles/training color, card progress, scope reset watermarks and gamification stats through `POST /sync` (the only sync endpoint). Card keys use canonical UCI paths (`studyId:chapterId:color:e2e4/e7e5/...`).

Each study also stores `color` (`white` or `black`): a newly imported study takes its initial color from the Lichess `Orientation` PGN header, afterwards manual color choices win (PGN refreshes keep them), and the chosen orientation syncs across devices and applies when the study is selected. Conflicts resolve last-write-wins per card (`reviewedAt`) and per study (`title` and `color` together by `updatedAt`). Sync uses an explicit per-user outbox where every entry carries a local revision (`{rev, value}`); a response ack clears an entry only if its `rev` still matches the sent one, so in-flight edits are never lost. Losing pushes receive the server's winning row in the same response and the client applies that winner with the same LWW rule. Sync never infers deletions by comparing study lists or local PGNs against server membership.

Chapter/study progress resets are not fanned out into thousands of card tombstones: a local reset writes one outbox watermark `{prefix, resetAt}` (for example `studyId:` or `studyId:chapterId:`) and clears matching local progress immediately. The server stores `scope_resets` (LWW by `resetAt`), tombstones older existing cards with that `resetAt`, and rejects any later-arriving offline review with `reviewedAt <= resetAt` — including cards the server had never seen before — while post-reset reviews (`reviewedAt > resetAt`) sync normally. Every `/sync` response carries all current reset watermarks for the user.

Every sync request is a `POST /sync` (`studies`, `progress`, `resets`, optional `stats` and `since`; an empty batch is a read-only pull that does not advance `seq`). The response carries changes since `cursor`, server winners for losing pushes, all current `resets`, current `stats` and the database `epoch`. If `epoch` changes (server SQLite file deleted and recreated), valid stateless session tokens still work: `/sync` recreates a missing `users` row without touching `token_enc`, and the client re-queues its local studies, cards and stats to re-seed the fresh server instead of wiping local progress. Study PGNs are always downloaded from `lichess.org` directly in the browser. Missing PGN downloads stay in `pendingStudyIds` and are retried with exponential backoff (30s up to 15 minutes, capped per round) without making a healthy server sync look offline.

**Clean protocol cutover — no compatibility with old clients.** Deploy `bookworm-api` first, then this frontend, and reload all open Bookworm tabs once. The API rejects legacy `chapterId` fields (and other unknown fields) and the new client requires `resets` and the new `POST /sync` shape. Open tabs running pre-cutover builds are expected to fail sync (HTTP 400) until reloaded.

Local sync scheduling is explicit: local edits enqueue sync through the store's local-edit notifications, while applying server responses never schedules another push. Sync rounds are bound to their `{userId, sessionToken}` pair and are cancelled (without touching folders or persisting cursor) if the user signs out or switches accounts in flight. Sync errors surface their server message in the account menu and retry with exponential backoff (5s up to 60s).

The sync API base URL defaults to `https://bookworm.dragunov.dev`. To develop against a locally running `bookworm-api` on port 50008, create an ignored `.env.local` with:

```sh
VITE_BOOKWORM_API_URL=http://localhost:50008
```

Add `http://localhost:5173` to the API's `ALLOWED_ORIGIN` for local development. Local data lives in IndexedDB (`bookworm` database, stores `states`, `sync`, `meta` and `backups`, `DB_VERSION` stays 1), hydrated before the Vue app mounts and flushed in debounced batches. Each `states` record atomically holds `state` (version 4) and its pending versioned `outbox` (`version: 1`); `sync` records hold the v3 session token, cursor, epoch and `pendingStudyIds` and commit in the same IndexedDB transaction when scheduled together. Pending outbox entries written in the immediately preceding bare `{value}`-less format are normalized to `{rev, value}` on first read; legacy mirror sync records are ignored, not converted. Unreadable or newer-version state records are backed up together with their outbox in `backups` and protected from overwrite for the session; `localStorage` is left only for small preferences like locale and Maia ELO.

There is one reactive library store (`activeLibraryState`) backed by the per-user cache — components do not run deep state watchers to persist or schedule syncs. Local preferences write through the store without touching the outbox. Database handles close on `versionchange` so future IndexedDB upgrades are not blocked forever by an idle tab.

Local folders are isolated per account (guest vs per-user keys). Switching accounts never moves studies between folders, except when signing in from the guest folder with local studies/progress: the user is offered an explicit one-time merge into the account. On confirmation, guest data is merged into the account (newer card reviews win per card), a guest snapshot is saved under a separate local backup key and the active guest folder is cleared — so signing out and back in never re-merges or resurrects previously removed guest studies. Signing out deletes the account's stored session token and Lichess tab token, shows the guest library and keeps the account's local folder, outbox and cursor on disk. The Lichess OAuth token is tagged with its owner's `lichess_id` in `sessionStorage` and discarded if it belongs to anyone else; while signed in, a tab without a token can also retrieve its own stored Lichess token from `bookworm-api`. Sessions are stateless 90-day bearer tokens stored in IndexedDB, so sign-out clears them locally rather than revoking them server-wide.
