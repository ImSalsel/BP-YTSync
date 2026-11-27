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

export interface QueueItem extends VideoInfo {
  id: string;
  addedBy: { id: string; name: string };
  addedAt: number;
}

export type Vote = 'woot' | 'meh';

export interface RoomUser {
  id: string;
  name: string;
  avatar: string | null;
}

export interface Playback {
  item: QueueItem;
  /** Server timestamp (ms) at which the track was at position 0. */
  startedAt: number;
  woots: string[];
  mehs: string[];
}

export interface RoomState {
  id: string;
  name: string;
  isPrivate: boolean;
  ownerId: string | null;
  users: RoomUser[];
  queue: QueueItem[];
  playback: Playback | null;
  serverTime: number;
}

export interface RoomSummary {
  id: string;
  name: string;
  isPrivate: boolean;
  userCount: number;
  nowPlaying: { title: string; thumbnail: string } | null;
}

export interface ChatMessage {
  id: string;
  /** `null` for system messages. */
  user: RoomUser | null;
  text: string;
  sentAt: number;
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
