// Payloads exchanged with the server – keep in sync with server/src/types.ts.

export type AuthProvider = 'google' | 'guest';

export interface User {
  id: string;
  name: string;
  avatar: string | null;
  provider: AuthProvider;
}

export interface VideoInfo {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  durationMs: number;
}

/** A track played in a room – taken from the DJ's active playlist. */
export interface TrackItem extends VideoInfo {
  id: string;
  addedBy: { id: string; name: string };
  addedAt: number;
}

export type Vote = 'woot' | 'meh';

export interface RoomUser {
  id: string;
  name: string;
  avatar: string | null;
  /** Only users signed in with Google can have playlists and DJ. */
  canDj: boolean;
}

export interface Playback {
  item: TrackItem;
  /** Server timestamp (ms) at which the track was at position 0. */
  startedAt: number;
  djId: string;
  /** False when the DJ left the rotation (or played a single song) – no further turns from their playlist. */
  djStays: boolean;
  /** A song the DJ picked for their next turn (they come back for it even when `djStays` is false). */
  djNextSong: VideoInfo | null;
  woots: string[];
  mehs: string[];
}

/** A DJ waiting for their turn. */
export interface WaitlistEntry {
  userId: string;
  /** A song picked just for this turn (not necessarily from a playlist); otherwise the active playlist plays. */
  song: VideoInfo | null;
  /** Stays in the rotation after the turn. `false` = a single song, then the DJ leaves. */
  stays: boolean;
}

/** What the user plays on their next DJ turn. */
export type Turn = Omit<WaitlistEntry, 'userId'>;

export interface RoomState {
  id: string;
  name: string;
  isPrivate: boolean;
  ownerId: string | null;
  users: RoomUser[];
  /** DJs waiting for their turn, in order (the current DJ is not included). */
  waitlist: WaitlistEntry[];
  playback: Playback | null;
  serverTime: number;
}

export interface RoomSummary {
  id: string;
  name: string;
  isPrivate: boolean;
  userCount: number;
  djCount: number;
  nowPlaying: { title: string; thumbnail: string; djName: string } | null;
}

export interface ChatMessage {
  id: string;
  /** `null` for system messages. */
  user: Omit<RoomUser, 'canDj'> | null;
  text: string;
  sentAt: number;
}

export interface PlaylistItem extends VideoInfo {
  id: string;
}

export interface PlaylistSummary {
  id: string;
  name: string;
  isActive: boolean;
  itemCount: number;
  durationMs: number;
  nextTitle: string | null;
}

export interface Playlist {
  id: string;
  name: string;
  isActive: boolean;
  items: PlaylistItem[];
}

export interface ServerConfig {
  googleClientId: string | null;
  guestLoginEnabled: boolean;
  maxVideoMinutes: number;
}

export interface Session {
  token: string;
  user: User;
}

export type ErrorCode =
  | 'INVALID'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CODE_REQUIRED'
  | 'BAD_CODE'
  | 'LIMIT'
  | 'RATE_LIMITED'
  | 'UNAVAILABLE'
  | 'INTERNAL'
  | 'TIMEOUT';

export type AckResponse<T extends object = object> =
  | ({ ok: true } & T)
  | { ok: false; error: string; code: ErrorCode };

export interface JoinResult {
  state: RoomState;
  chat: ChatMessage[];
  code: string | null;
}
