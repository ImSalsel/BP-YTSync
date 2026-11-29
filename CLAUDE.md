# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

SalselDJ (BP-YTSync) is a plug.dj-style app for synchronized YouTube listening rooms with a DJ rotation. `server/` (Node 22, Express, Socket.IO, better-sqlite3) and `client/` (React 18, Vite 6, styled-components 6) are separate npm packages. There is no root `package.json` or workspace, so run npm inside each folder. The README is in Czech; code, comments, UI strings and commit messages are in English.

## Commands

```bash
# server/
npm run dev          # http://localhost:4000, restarts on changes in src/ and .env
npm test             # node:test through tsx: src/**/*.test.ts
npx tsx --test src/rooms.test.ts                                  # one file
npx tsx --test --test-name-pattern="cancel" src/rooms.test.ts     # tests by name
npm run typecheck
npm run build && npm start   # production; also serves client/dist if it exists

# client/
npm run dev          # http://localhost:5173; proxies /api and /socket.io to :4000
npm run lint
npm run build        # tsc -b + vite build (tsc -b is also `npm run typecheck`)
npx tsc -p cypress/tsconfig.json                    # Cypress specs are not covered by tsc -b
npm run cy:run       # E2E; needs both dev servers running
npx cypress run --spec cypress/e2e/room.cy.ts       # one spec
```

Configuration lives in `server/.env` (template: `server/.env.example`). `.env` is gitignored, so never commit it. The app still starts without `YOUTUBE_API_KEY` or `GOOGLE_CLIENT_ID`, but search and DJing stop working. The SQLite database is `server/data/ytsync.db` (gitignored, created on first start).

## Server architecture

`app.ts` is the composition root. `createApp(config, deps)` wires everything together, and tests pass fakes through `deps` (`videos`, `db`, `roomOptions`). The layers:

- **`rooms.ts` – `RoomManager`.** Holds all live room state in memory: members, DJ waitlist, playback, votes, chat and timers. It has no network code. It talks to the outside through two injected interfaces:
  - `RoomEvents` – the broadcaster in `app.ts` emits `room:state`, `chat:message` and debounced `lobby:rooms`.
  - `TrackSource` – backed by `PlaylistStore`.

  Time is injectable (`options.now`), so the rotation is unit-tested with mock timers.
- **`playlists.ts` – `PlaylistStore`.** Users and playlists in SQLite. `takeNextTrack` moves the played song to the end of the active playlist.
- **`db.ts` – migrations.** `MIGRATIONS` is an append-only array tracked by `PRAGMA user_version`. Add a new entry and never edit one that has already been applied.
- **`socket.ts` – Socket.IO transport.** Every client event is registered through the local `on(event, handler)` helper:
  - The handler returns an object, which is sent as `{ ok: true, ...result }`.
  - Throwing `AppError(code, message)` sends `{ ok: false, error, code }`. Error codes are in `types.ts`.
  - Payloads are typed `unknown` and validated by hand (`requireString`, `field`).
  - Guards: `requireUser`, `requireGoogleUser`, `requireJoined` (the socket must be in that room).
  - Each event is throttled with a `RateLimiterMap` from `limits`.
  - Every connection of a user joins `user:<id>`, which is how `playlists:changed` reaches all of that user's tabs.
- **`auth.ts` – sign-in.** Verifies Google ID tokens and issues JWT sessions (jose) signed with `SESSION_SECRET`. The client stores the session in localStorage under `ytsync.session` and sends the token in the socket handshake.
- **`youtube.ts` – YouTube Data API behind the `VideoProvider` interface.** Search costs 100 quota units and runs only on an explicit submit. Link lookups (`getVideo`) cost 1 unit and run automatically. Results go through a `TtlCache`.

**Users and permissions.** Only Google users can have playlists, search, or DJ (`provider === 'google'`). Guests can listen, vote and chat.

**Sync model.** The server is the single source of truth.
- When a track starts, the server stores `startedAt` (server time) and sets a timer for its end: duration plus `endGraceMs`.
- Clients estimate their clock offset with `time:sync` pings (in `SocketContext`, keeping the sample with the lowest RTT). They play from `serverNow − startedAt` and re-seek when they drift more than 1.5 s.
- If most listeners report that a video cannot be played (`playback:error`), it is skipped.
- When enough "meh" votes come in, the track is skipped (`skipRatio`).

**DJ rotation model** (`rooms.ts`):
- A DJ's next turn is a `Turn { song, stays }`.
  - `song` is a one-off pick from `waitlist:song`, or `null` to play the next song from the active playlist.
  - `stays: false` means the DJ plays a single song and then leaves the rotation.
- Waiting DJs are `WaitlistEntry` items in `room.waitlist`.
- The current DJ is never in the waitlist. Their next turn is stored in `playback.next`. `advance()` puts them back in the waitlist only if `next.stays` is true or they picked a song.
- When picking the next track, `advance()` skips DJs who have no songs; they leave the rotation. A DJ whose song is too long or can't be played goes to the back of the line if `stays` is true. The loop is capped at 3 × waitlist length attempts.

## Client architecture

- Provider tree:
  - App level: `AuthProvider` → `SocketProvider` (one shared socket plus the clock offset) → router.
  - Room page: `RoomProvider` (implemented in `pages/room/useRoom.tsx`, consumed via `useRoomContext()` from `context/RoomContext.tsx`) → `PlaylistProvider`.
- `api/socket.ts` `emitWithAck` never rejects. On timeout it resolves `{ ok: false, code: 'TIMEOUT' }`, so callers always branch on `ok`.
- **Types are synced by hand.** `client/src/api/types.ts` mirrors `server/src/types.ts`. `client/src/utils/youtube.ts` mirrors the link parser in `server/src/youtube.ts`.
- When adding or changing a socket event, update:
  - the server handler,
  - both types files,
  - the client call site,
  - the events table in `README.md`.
- Component layout: `components/<name>/` holds `<Name>.tsx`, `styled.ts` (styled-components) and an optional `types.ts`.
  - Styled-component props are transient (`$prop`).
  - Design tokens (`colors`, `gradients`, `shadows`, `fonts`) live in `styles/theme.ts`. Shared buttons and inputs are in `components/ui/styled.ts`.
  - Responsive layout uses container queries.
- Image URLs that end up in CSS `url()` must go through `safeImageUrl` (`utils/format.ts`).

## Testing notes

- **Server tests** use an in-memory DB (`DATABASE_PATH: ':memory:'`) and a fake `VideoProvider`.
  - `server.test.ts` is an integration test that runs a real server on port 0 with `socket.io-client`.
  - Google sign-in can't run in tests, so tests create sessions directly with `auth.issueSession`.
- **Cypress** cannot sign in with Google. `cy.visitAsGuest(path)` signs in as a guest through the API, so E2E covers the lobby, private rooms, chat and guest restrictions. Playlists and the DJ rotation are covered by the server tests.
  - Selectors use `data-testid`.
