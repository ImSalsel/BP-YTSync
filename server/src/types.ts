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

/** A track played in a room – taken from the DJ's active playlist. */
export interface TrackItem extends VideoInfo {
  /** Unique id of this play (the same video can be played again later). */
  id: string;
  addedBy: { id: string; name: string };
  addedAt: number;
}

export type Vote = 'woot' | 'meh';

export interface RoomUserDTO {
  id: string;
  name: string;
  avatar: string | null;
  /** Only users signed in with Google can have playlists and DJ. */
  canDj: boolean;
}

export interface PlaybackDTO {
  item: TrackItem;
  /** Server timestamp (ms since epoch) at which the track started at position 0. */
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
export interface WaitlistEntryDTO {
  userId: string;
  /** A song picked just for this turn (it does not have to be in a playlist). Otherwise the active playlist plays. */
  song: VideoInfo | null;
  /** Stays in the rotation after the turn. `false` = a single song, then the DJ leaves. */
  stays: boolean;
}

export interface RoomStateDTO {
  id: string;
  name: string;
  isPrivate: boolean;
  ownerId: string | null;
  users: RoomUserDTO[];
  /** DJs waiting for their turn, in order (the current DJ is not included). */
  waitlist: WaitlistEntryDTO[];
  playback: PlaybackDTO | null;
  serverTime: number;
}

export interface RoomSummaryDTO {
  id: string;
  name: string;
  isPrivate: boolean;
  userCount: number;
  djCount: number;
  nowPlaying: { title: string; thumbnail: string; djName: string } | null;
}

export interface ChatMessageDTO {
  id: string;
  /** `null` for system messages (skips, errors, …). */
  user: Omit<RoomUserDTO, 'canDj'> | null;
  text: string;
  sentAt: number;
}

export interface PlaylistItemDTO extends VideoInfo {
  id: string;
}

export interface PlaylistSummaryDTO {
  id: string;
  name: string;
  isActive: boolean;
  itemCount: number;
  durationMs: number;
  /** Title of the song that plays next from this playlist. */
  nextTitle: string | null;
}

export interface PlaylistDTO {
  id: string;
  name: string;
  isActive: boolean;
  items: PlaylistItemDTO[];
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
