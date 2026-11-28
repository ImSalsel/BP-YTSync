import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface AppConfig {
  port: number;
  /** Origins allowed by CORS (only needed when the client is served from another origin). */
  clientOrigins: string[];
  youtubeApiKey: string | null;
  googleClientId: string | null;
  guestLoginEnabled: boolean;
  sessionSecret: string;
  /** True when SESSION_SECRET was not provided and a random one was generated. */
  sessionSecretGenerated: boolean;
  /** Rooms that always exist and are never deleted. */
  defaultRooms: string[];
  /** How long an empty room survives before it is deleted. */
  roomIdleTtlMs: number;
  maxVideoDurationMs: number;
  /** Max number of DJs waiting in one room. */
  maxWaitlist: number;
  maxPlaylists: number;
  maxPlaylistItems: number;
  maxRooms: number;
  maxRoomsPerUser: number;
  /** SQLite database file (users and playlists). `:memory:` keeps it in memory only. */
  databasePath: string;
  /** Built client (Vite `dist`) served by this server in production, if it exists. */
  clientDistDir: string;
}

const positiveInt = (value: string | undefined, fallback: number): number => {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const list = (value: string | undefined): string[] =>
  (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const here = path.dirname(fileURLToPath(import.meta.url));

export const loadConfig = (env: NodeJS.ProcessEnv = process.env): AppConfig => {
  const sessionSecret = env.SESSION_SECRET?.trim() ?? '';
  // FRONTEND_ADDRESS is the variable name used by the first version of the project.
  const origins = list(env.CLIENT_ORIGIN ?? env.FRONTEND_ADDRESS);

  return {
    port: positiveInt(env.PORT, 4000),
    clientOrigins: origins.length > 0 ? origins : ['http://localhost:5173'],
    youtubeApiKey: env.YOUTUBE_API_KEY?.trim() || null,
    googleClientId: env.GOOGLE_CLIENT_ID?.trim() || null,
    guestLoginEnabled: env.GUEST_LOGIN !== 'false',
    sessionSecret: sessionSecret || randomBytes(32).toString('hex'),
    sessionSecretGenerated: !sessionSecret,
    defaultRooms: env.DEFAULT_ROOMS !== undefined ? list(env.DEFAULT_ROOMS) : ['music', 'Rave in the grave'],
    roomIdleTtlMs: positiveInt(env.ROOM_IDLE_TTL_SECONDS, 300) * 1000,
    maxVideoDurationMs: positiveInt(env.MAX_VIDEO_MINUTES, 20) * 60_000,
    maxWaitlist: positiveInt(env.MAX_WAITLIST, 50),
    maxPlaylists: positiveInt(env.MAX_PLAYLISTS_PER_USER, 25),
    maxPlaylistItems: positiveInt(env.MAX_PLAYLIST_ITEMS, 500),
    maxRooms: positiveInt(env.MAX_ROOMS, 100),
    maxRoomsPerUser: positiveInt(env.MAX_ROOMS_PER_USER, 3),
    databasePath: env.DATABASE_PATH?.trim() || path.resolve(here, '../data/ytsync.db'),
    clientDistDir: env.CLIENT_DIST_DIR ?? path.resolve(here, '../../client/dist'),
  };
};
