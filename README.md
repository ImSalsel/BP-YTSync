# BP-YTSync (SalselDJ)

Implementace webové aplikace pro synchronizované přehrávání YouTube videí ve virtuálních místnostech – ve stylu plug.dj.

- **Místnosti** – veřejné, nebo soukromé chráněné kódem (s pozvánkovým odkazem `…/room/<id>?code=XXXXXX`).
- **Synchronizované přehrávání** – server určuje, co hraje a od kdy, všichni posluchači slyší totéž ve stejný okamžik.
- **Rotace DJů** – jako v plug.dj: kdo chce hrát, zařadí se do fronty DJů. Na řadě hraje další skladbu ze svého aktivního playlistu (ta se přesune na konec playlistu) a sám se zařadí na konec fronty.
- **Zahrát jednou** – libovolnou skladbu z vyhledávání (nemusí být v playlistu) lze pustit na svůj příští tah. Kdo v rotaci není, zařadí se do fronty jen kvůli ní a po jejím dohrání se už znovu nezařadí; kdo v rotaci je, zahraje ji místo skladby z playlistu a pokračuje dál.
- **Playlisty** – vlastní playlisty uložené v SQLite, v panelu vysouvaném zespodu (tlačítko *Playlists* vlevo dole): vyhledávání na YouTube nebo vložení odkazu (načte se hned, bez Enteru), přetahování, „přesunout nahoru“, zamíchání, výběr aktivního playlistu, tlačítko **Grab** pro uložení právě hrající skladby.
- **Hlasování woot / meh** – když většina posluchačů dá „meh“, skladba se přeskočí (DJ se počítá jako „woot“ své skladby). DJ a majitel místnosti ji mohou přeskočit rovnou.
- **Chat a seznam posluchačů** v každé místnosti.
- **Přihlášení** přes Google (playlisty a DJování), nebo jako host pod přezdívkou (poslouchání, hlasování, chat).

## Rychlý start (vývoj)

Potřeba: Node.js 22+ a [YouTube Data API v3 klíč](https://console.cloud.google.com/apis/library/youtube.googleapis.com).

```bash
# 1) server
cd server
npm install
cp .env.example .env        # doplň YOUTUBE_API_KEY, GOOGLE_CLIENT_ID a SESSION_SECRET
npm run dev                 # http://localhost:4000 (restartuje se i po změně .env)

# 2) klient (v druhém terminálu)
cd client
npm install
npm run dev                 # http://localhost:5173
```

Vite v režimu vývoje přeposílá `/api` a `/socket.io` na server (viz `client/vite.config.ts`), takže není potřeba řešit CORS.
Bez `YOUTUBE_API_KEY` aplikace běží, ale nejde vyhledávat ani přidávat skladby do playlistů.
Bez `GOOGLE_CLIENT_ID` funguje jen přihlášení hosta – hosté mohou poslouchat, hlasovat a chatovat, ale nemají playlisty, takže nemohou DJovat.

Playlisty se ukládají do SQLite souboru `server/data/ytsync.db` (jiná cesta přes `DATABASE_PATH`). Databáze a tabulky se vytvoří samy při prvním spuštění.

### Google přihlášení

1. V Google Cloud Console vytvoř *OAuth 2.0 Client ID* typu „Web application“.
2. Do *Authorized JavaScript origins* přidej `http://localhost:5173` (a produkční adresu).
3. Client ID vlož do `server/.env` jako `GOOGLE_CLIENT_ID`. Klient si ho načte ze serveru (`GET /api/config`).

## Produkce

```bash
cd client && npm run build      # vytvoří client/dist
cd ../server && npm run build && npm start
```

Server sám servíruje `client/dist`, takže aplikace běží na jedné adrese (např. `http://localhost:4000`).
Pokud chceš klienta hostovat jinde, nastav při buildu klienta `VITE_SERVER_URL` a na serveru `CLIENT_ORIGIN`.
Nastav `SESSION_SECRET`, jinak se po každém restartu serveru všichni odhlásí.

## Testy

```bash
cd server && npm test           # rotace DJů, playlisty nad SQLite, YouTube parser + integrační test Socket.IO serveru
cd client && npm run lint && npm run build
cd client && npm run cy:run     # E2E (Cypress) – musí běžet server i klient
```

Cypress se nedokáže přihlásit přes Google, proto testuje hlavně lobby, soukromé místnosti, chat a omezení pro hosty. Playlisty a rotaci DJů pokrývají testy serveru.

## Architektura

```
client/  React + Vite + styled-components
  src/context/AuthContext.tsx     přihlášení (session token v localStorage)
  src/context/SocketContext.tsx   jedno Socket.IO spojení + synchronizace hodin se serverem
  src/context/PlaylistContext.tsx playlisty přihlášeného uživatele (živé aktualizace)
  src/pages/room/useRoom.tsx      stav místnosti a akce (rotace DJů, hlasování, chat)
  src/components/syncedPlayer/    YouTube IFrame API přehrávač, který sleduje server
  src/components/waitlist/        panel rotace DJů
  src/components/playlistDrawer/  vysouvací panel: playlisty, vyhledávání, „zahrát jednou“
server/  Node + Express + Socket.IO + SQLite (better-sqlite3)
  src/rooms.ts      RoomManager – místnosti, rotace DJů, časovače, hlasování (bez síťového kódu)
  src/playlists.ts  PlaylistStore – playlisty v SQLite, výběr další skladby pro rotaci
  src/db.ts         otevření databáze a verzované migrace schématu (PRAGMA user_version)
  src/socket.ts     Socket.IO události, validace vstupů, rate limiting
  src/youtube.ts    YouTube Data API (vyhledávání, ověření videa, cache kvůli kvótě)
  src/auth.ts       ověření Google ID tokenu, host, podepsané session tokeny
  src/app.ts        Express + Socket.IO + HTTP API
```

### Jak funguje synchronizace

1. Server je jediný zdroj pravdy. Když začne skladba, uloží si `startedAt` (čas serveru) a nastaví časovač na její konec. Pak předá slovo dalšímu DJovi ve frontě.
2. Klient si po připojení změří posun svých hodin vůči serveru (několik `time:sync` pingů, použije se vzorek s nejmenším RTT).
3. Pozice přehrávání je `serverNow − startedAt`. Nový posluchač začne přesně tam, kde ostatní.
4. Každé 2 s klient porovná pozici přehrávače s očekávanou. Při odchylce nad 1,5 s se přetočí, a když video stojí (pauza, buffering, reklama), znovu ho spustí.
5. Když prohlížeč zablokuje automatické přehrávání se zvukem (otevření odkazu bez kliknutí), video hraje ztlumeně a zobrazí se tlačítko „Click to enable sound“.
6. Když video nejde přehrát u většiny posluchačů (zakázané vkládání, odstraněné video…), server ho přeskočí.

### Socket.IO události

| Klient → server (s potvrzením `{ ok, … }`) | Popis |
| --- | --- |
| `lobby:subscribe` / `lobby:unsubscribe` | odběr seznamu místností |
| `room:create { name, isPrivate }` | vytvoří místnost → `{ roomId }` |
| `room:join { roomId, code? }` | vstup → `{ state, chat, code }`, chyby `CODE_REQUIRED`, `BAD_CODE`, `NOT_FOUND` |
| `room:leave { roomId }` | odchod |
| `waitlist:join { roomId }` / `waitlist:leave { roomId }` | zařazení do rotace DJů / odchod (DJ na řadě dohraje skladbu) |
| `waitlist:song { roomId, videoId }` | skladba na příští tah mimo playlist (bez rotace = jen na tuto skladbu); `videoId: null` výběr zruší |
| `playback:vote { roomId, vote }`, `playback:skip { roomId }`, `playback:error { roomId, itemId }` | přehrávání |
| `search { query }` | vyhledání / rozpoznání odkazu → `{ results }` (jen Google) |
| `playlists:list`, `playlist:get { playlistId }` | seznam playlistů / obsah playlistu |
| `playlist:create { name }`, `playlist:rename`, `playlist:delete`, `playlist:activate` | správa playlistů |
| `playlist:add { playlistId, videoId }`, `playlist:remove`, `playlist:move { itemId, toIndex }`, `playlist:shuffle` | skladby v playlistu |
| `chat:send { roomId, text }` | chat |
| `time:sync` | vrátí čas serveru |

| Server → klient | Popis |
| --- | --- |
| `lobby:rooms` | seznam místností (počet posluchačů a DJů, co hraje) |
| `room:state` | kompletní stav místnosti (uživatelé, fronta DJů, přehrávání, hlasy) |
| `chat:message` | nová zpráva v chatu |
| `playlists:changed` | změna playlistů uživatele (jiná záložka, nebo rotace přehrála skladbu) |

## Omezení a možná rozšíření

- Playlisty jsou v SQLite, ale živý stav místností (kdo je uvnitř, fronta DJů, chat) je jen v paměti serveru – po restartu zmizí (kromě výchozích místností).
- Server běží jako jedna instance. Pro více instancí by bylo potřeba sdílené úložiště a Socket.IO Redis adapter.
- Možná rozšíření: historie přehrávání místnosti, import YouTube playlistu podle odkazu, moderátoři a nastavení místnosti.
- Výchozí kvóta YouTube Data API je 10 000 jednotek denně a jedno vyhledávání stojí 100. Výsledky se proto cachují a vyhledávání je omezené na 5 dotazů za 15 s na uživatele.
