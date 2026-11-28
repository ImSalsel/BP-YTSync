import type { Server, Socket } from 'socket.io';
import type { AuthService } from './auth.js';
import type { PlaylistStore } from './playlists.js';
import { RateLimiterMap } from './rateLimit.js';
import type { RoomManager } from './rooms.js';
import {
  AppError,
  type AckResponse,
  type ChatMessageDTO,
  type PlaylistSummaryDTO,
  type RoomStateDTO,
  type RoomSummaryDTO,
  type User,
} from './types.js';
import { VIDEO_ID_PATTERN, type VideoProvider } from './youtube.js';

export const LOBBY_CHANNEL = 'lobby';
/** Every connection of a user joins this channel (all their tabs). */
export const userChannel = (userId: string) => `user:${userId}`;

export interface ServerToClientEvents {
  'lobby:rooms': (rooms: RoomSummaryDTO[]) => void;
  'room:state': (state: RoomStateDTO) => void;
  'chat:message': (roomId: string, message: ChatMessageDTO) => void;
  /** The user's playlists changed (in another tab, or a song was played by the DJ rotation). */
  'playlists:changed': (playlists: PlaylistSummaryDTO[]) => void;
}

// Incoming payloads are untrusted and validated by hand, hence `unknown`.
type ClientToServerEvents = Record<string, (...args: unknown[]) => void>;

export interface SocketData {
  user: User | null;
  /** The room this connection is currently in (one room per connection). */
  roomId: string | null;
}

export type IoServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type IoSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

export interface SocketDeps {
  rooms: RoomManager;
  videos: VideoProvider;
  auth: AuthService;
  playlists: PlaylistStore;
  /** Pushes the user's playlist summaries to all their connections. */
  notifyPlaylists: (userId: string) => void;
}

const field = (payload: unknown, key: string): unknown =>
  payload !== null && typeof payload === 'object' ? (payload as Record<string, unknown>)[key] : undefined;

const requireString = (payload: unknown, key: string, maxLength = 100): string => {
  const value = field(payload, key);
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > maxLength) {
    throw new AppError('INVALID', `Invalid or missing "${key}".`);
  }
  return value.trim();
};

export const registerSocketHandlers = (
  io: IoServer,
  { rooms, videos, auth, playlists, notifyPlaylists }: SocketDeps
): void => {
  const limits = {
    create: new RateLimiterMap(3, 60_000),
    join: new RateLimiterMap(15, 60_000),
    search: new RateLimiterMap(5, 15_000),
    addSong: new RateLimiterMap(10, 10_000),
    playlist: new RateLimiterMap(30, 10_000),
    waitlist: new RateLimiterMap(10, 10_000),
    vote: new RateLimiterMap(10, 10_000),
    chat: new RateLimiterMap(6, 6_000),
  };

  // Identify the user from the session token issued by /api/auth/*.
  // Connections without a token are allowed, but can only browse the lobby.
  io.use((socket, next) => {
    socket.data.user = null;
    socket.data.roomId = null;
    const token: unknown = socket.handshake.auth?.token;
    if (typeof token !== 'string' || token.length === 0) {
      next();
      return;
    }
    auth
      .verifySession(token)
      .then((user) => {
        socket.data.user = user;
        next();
      })
      .catch(() => next(new Error('invalid_token')));
  });

  io.on('connection', (socket: IoSocket) => {
    if (socket.data.user) void socket.join(userChannel(socket.data.user.id));

    const requireUser = (): User => {
      const user = socket.data.user;
      if (!user) throw new AppError('UNAUTHORIZED', 'Please sign in first.');
      return user;
    };

    /** Playlists (and therefore DJing and searching) need a stable Google identity. */
    const requireGoogleUser = (): User => {
      const user = requireUser();
      if (user.provider !== 'google') {
        throw new AppError('FORBIDDEN', 'Sign in with Google to create playlists and DJ.');
      }
      return user;
    };

    /** The action must target the room this connection has joined. */
    const requireJoined = (payload: unknown): { user: User; roomId: string } => {
      const user = requireUser();
      const roomId = requireString(payload, 'roomId');
      if (socket.data.roomId !== roomId || !rooms.isMember(roomId, user.id)) {
        throw new AppError('FORBIDDEN', 'Join the room first.');
      }
      return { user, roomId };
    };

    const throttle = (limiter: RateLimiterMap): void => {
      if (!limiter.take(socket.data.user?.id ?? socket.id)) {
        throw new AppError('RATE_LIMITED', 'Slow down a little and try again.');
      }
    };

    const leaveCurrentRoom = (): void => {
      const { roomId, user } = socket.data;
      if (!roomId) return;
      void socket.leave(roomId);
      socket.data.roomId = null;
      if (user) rooms.leave(roomId, user.id, socket.id);
    };

    /**
     * Registers a handler that answers through the acknowledgement callback with
     * `{ ok: true, ...result }` or `{ ok: false, error, code }`. Errors never escape,
     * so a malformed message cannot crash the process.
     */
    const on = (event: string, handler: (payload: unknown) => object | Promise<object>): void => {
      socket.on(event, async (payload: unknown, ack?: unknown) => {
        if (typeof payload === 'function' && ack === undefined) {
          ack = payload;
          payload = undefined;
        }
        const reply = typeof ack === 'function' ? (ack as (response: AckResponse) => void) : undefined;
        try {
          const result = await handler(payload);
          reply?.({ ok: true, ...result });
        } catch (error) {
          if (error instanceof AppError) {
            reply?.({ ok: false, error: error.message, code: error.code });
          } else {
            console.error(`[socket] "${event}" failed:`, error);
            reply?.({ ok: false, error: 'Something went wrong on the server.', code: 'INTERNAL' });
          }
        }
      });
    };

    /** Playlist mutation: runs it, tells all the user's tabs, returns the updated playlist. */
    const onPlaylistChange = (event: string, change: (user: User, playlistId: string, payload: unknown) => void) =>
      on(event, (payload) => {
        const user = requireGoogleUser();
        throttle(limits.playlist);
        const playlistId = requireString(payload, 'playlistId');
        change(user, playlistId, payload);
        notifyPlaylists(user.id);
        return { playlist: playlists.get(user.id, playlistId) };
      });

    // Clock synchronisation: the client measures round-trip time and the offset of its clock.
    socket.on('time:sync', (ack: unknown) => {
      if (typeof ack === 'function') ack(Date.now());
    });

    // ------------------------------------------------------------ lobby

    on('lobby:subscribe', () => {
      void socket.join(LOBBY_CHANNEL);
      return { rooms: rooms.listRooms() };
    });

    on('lobby:unsubscribe', () => {
      void socket.leave(LOBBY_CHANNEL);
      return {};
    });

    on('room:create', (payload) => {
      const user = requireUser();
      throttle(limits.create);
      const room = rooms.createRoom(field(payload, 'name'), field(payload, 'isPrivate') === true, user);
      return { roomId: room.id };
    });

    // ------------------------------------------------------------- room

    on('room:join', (payload) => {
      const user = requireUser();
      throttle(limits.join);
      const roomId = requireString(payload, 'roomId');
      const code = field(payload, 'code');

      if (socket.data.roomId && socket.data.roomId !== roomId) {
        leaveCurrentRoom();
      }
      const room = rooms.join(roomId, user, socket.id, typeof code === 'string' ? code.slice(0, 20) : null);
      void socket.join(room.id);
      socket.data.roomId = room.id;

      return {
        state: rooms.toState(room),
        chat: rooms.chatHistory(room),
        // Members of a private room may see its code so they can invite others.
        code: room.code,
      };
    });

    on('room:leave', (payload) => {
      if (field(payload, 'roomId') === socket.data.roomId) leaveCurrentRoom();
      return {};
    });

    on('waitlist:join', (payload) => {
      const { user, roomId } = requireJoined(payload);
      throttle(limits.waitlist);
      rooms.joinWaitlist(roomId, user);
      return {};
    });

    // A single song for the next turn (not necessarily from a playlist); `videoId: null` cancels it.
    on('waitlist:song', async (payload) => {
      const { user, roomId } = requireJoined(payload);
      throttle(limits.addSong);
      const videoId = field(payload, 'videoId');
      if (videoId === null) {
        rooms.setNextSong(roomId, user, null);
        return {};
      }
      if (typeof videoId !== 'string' || !VIDEO_ID_PATTERN.test(videoId)) {
        throw new AppError('INVALID', 'Invalid YouTube video id.');
      }
      if (user.provider !== 'google') {
        throw new AppError('FORBIDDEN', 'Sign in with Google to DJ.'); // before spending API quota
      }
      // Title and duration come from YouTube, never from the client.
      rooms.setNextSong(roomId, user, await videos.getVideo(videoId));
      return {};
    });

    on('waitlist:leave', (payload) => {
      const { user, roomId } = requireJoined(payload);
      throttle(limits.waitlist);
      rooms.leaveWaitlist(roomId, user);
      return {};
    });

    on('playback:skip', (payload) => {
      const { user, roomId } = requireJoined(payload);
      rooms.skip(roomId, user);
      return {};
    });

    on('playback:vote', (payload) => {
      const { user, roomId } = requireJoined(payload);
      throttle(limits.vote);
      const vote = field(payload, 'vote');
      if (vote !== 'woot' && vote !== 'meh') {
        throw new AppError('INVALID', 'Invalid vote.');
      }
      rooms.vote(roomId, user, vote);
      return {};
    });

    on('playback:error', (payload) => {
      const { user, roomId } = requireJoined(payload);
      rooms.reportPlaybackError(roomId, user, requireString(payload, 'itemId'));
      return {};
    });

    on('chat:send', (payload) => {
      const { user, roomId } = requireJoined(payload);
      throttle(limits.chat);
      const text = field(payload, 'text');
      if (typeof text === 'string' && text.length > 2000) {
        throw new AppError('INVALID', 'The message is too long.');
      }
      return { message: rooms.sendChat(roomId, user, text) };
    });

    // --------------------------------------------------------- playlists

    on('search', async (payload) => {
      requireGoogleUser();
      throttle(limits.search);
      const query = requireString(payload, 'query', 200);
      return { results: await videos.search(query) };
    });

    on('playlists:list', () => {
      const user = requireGoogleUser();
      return { playlists: playlists.list(user.id) };
    });

    on('playlist:get', (payload) => {
      const user = requireGoogleUser();
      return { playlist: playlists.get(user.id, requireString(payload, 'playlistId')) };
    });

    on('playlist:create', (payload) => {
      const user = requireGoogleUser();
      throttle(limits.playlist);
      const playlist = playlists.create(user, field(payload, 'name'));
      notifyPlaylists(user.id);
      return { playlist };
    });

    on('playlist:delete', (payload) => {
      const user = requireGoogleUser();
      throttle(limits.playlist);
      playlists.delete(user.id, requireString(payload, 'playlistId'));
      notifyPlaylists(user.id);
      return {};
    });

    onPlaylistChange('playlist:rename', (user, playlistId, payload) => {
      playlists.rename(user.id, playlistId, field(payload, 'name'));
    });

    onPlaylistChange('playlist:activate', (user, playlistId) => {
      playlists.activate(user.id, playlistId);
    });

    onPlaylistChange('playlist:remove', (user, playlistId, payload) => {
      playlists.removeItem(user.id, playlistId, requireString(payload, 'itemId'));
    });

    onPlaylistChange('playlist:move', (user, playlistId, payload) => {
      const toIndex = field(payload, 'toIndex');
      if (typeof toIndex !== 'number') throw new AppError('INVALID', 'Invalid position.');
      playlists.moveItem(user.id, playlistId, requireString(payload, 'itemId'), toIndex);
    });

    onPlaylistChange('playlist:shuffle', (user, playlistId) => {
      playlists.shuffle(user.id, playlistId);
    });

    // Adding needs the YouTube API (title and duration come from YouTube, never from the client).
    on('playlist:add', async (payload) => {
      const user = requireGoogleUser();
      throttle(limits.addSong);
      const playlistId = requireString(payload, 'playlistId');
      const videoId = requireString(payload, 'videoId', 20);
      if (!VIDEO_ID_PATTERN.test(videoId)) {
        throw new AppError('INVALID', 'Invalid YouTube video id.');
      }
      playlists.get(user.id, playlistId); // fail fast before spending API quota
      const video = await videos.getVideo(videoId);
      const item = playlists.addItem(user.id, playlistId, video, field(payload, 'toTop') === true);
      notifyPlaylists(user.id);
      return { item, playlist: playlists.get(user.id, playlistId) };
    });

    socket.on('disconnect', leaveCurrentRoom);
  });
};
