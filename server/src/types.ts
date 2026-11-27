// Shared domain types and the payloads exchanged with the client.
// The client keeps a copy of the DTOs in client/src/api/types.ts – keep them in sync.

export type AuthProvider = 'google' | 'guest';

export interface User {
  id: string;
  name: string;
  avatar: string | null;
  provider: AuthProvider;
}

/** Metadata of a playable YouTube video, as validated by the server. */
export interface VideoInfo {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  durationMs: number;
}

export interface QueueItem extends VideoInfo {
  /** Unique id of this queue entry (the same video can be queued again later). */
  id: string;
  addedBy: { id: string; name: string };
  addedAt: number;
}

export type Vote = 'woot' | 'meh';

export interface RoomUserDTO {
  id: string;
  name: string;
  avatar: string | null;
}

export interface PlaybackDTO {
  item: QueueItem;
  /** Server timestamp (ms since epoch) at which the track started at position 0. */
  startedAt: number;
  woots: string[];
  mehs: string[];
}

export interface RoomStateDTO {
  id: string;
  name: string;
  isPrivate: boolean;
  ownerId: string | null;
  users: RoomUserDTO[];
  queue: QueueItem[];
  playback: PlaybackDTO | null;
  serverTime: number;
}

export interface RoomSummaryDTO {
  id: string;
  name: string;
  isPrivate: boolean;
  userCount: number;
  nowPlaying: { title: string; thumbnail: string } | null;
}

export interface ChatMessageDTO {
  id: string;
  /** `null` for system messages (skips, errors, …). */
  user: RoomUserDTO | null;
  text: string;
  sentAt: number;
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
  | 'INTERNAL';

/** Error with a machine readable code; its message is safe to show to users. */
export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export type AckResponse<T extends object = object> =
  | ({ ok: true } & T)
  | { ok: false; error: string; code: ErrorCode };
