import type { Server, Socket } from 'socket.io';
import type { AuthService } from './auth.js';
import { RateLimiterMap } from './rateLimit.js';
import type { RoomManager } from './rooms.js';
import {
  AppError,
  type AckResponse,
  type ChatMessageDTO,
  type RoomStateDTO,
  type RoomSummaryDTO,
  type User,
} from './types.js';
import { VIDEO_ID_PATTERN, type VideoProvider } from './youtube.js';

export const LOBBY_CHANNEL = 'lobby';

export interface ServerToClientEvents {
  'lobby:rooms': (rooms: RoomSummaryDTO[]) => void;
  'room:state': (state: RoomStateDTO) => void;
  'chat:message': (roomId: string, message: ChatMessageDTO) => void;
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

export const registerSocketHandlers = (io: IoServer, { rooms, videos, auth }: SocketDeps): void => {
  const limits = {
    create: new RateLimiterMap(3, 60_000),
    join: new RateLimiterMap(15, 60_000),
    search: new RateLimiterMap(5, 15_000),
    queue: new RateLimiterMap(6, 10_000),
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
    const requireUser = (): User => {
      const user = socket.data.user;
      if (!user) throw new AppError('UNAUTHORIZED', 'Please sign in first.');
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

    // Clock synchronisation: the client measures round-trip time and the offset of its clock.
    socket.on('time:sync', (ack: unknown) => {
      if (typeof ack === 'function') ack(Date.now());
    });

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

    on('search', async (payload) => {
      requireUser();
      throttle(limits.search);
      const query = requireString(payload, 'query', 200);
      return { results: await videos.search(query) };
    });

    on('queue:add', async (payload) => {
      const { user, roomId } = requireJoined(payload);
      throttle(limits.queue);
      const videoId = requireString(payload, 'videoId', 20);
      if (!VIDEO_ID_PATTERN.test(videoId)) {
        throw new AppError('INVALID', 'Invalid YouTube video id.');
      }
      // Title and duration come from YouTube, never from the client.
      const video = await videos.getVideo(videoId);
      return { item: rooms.addToQueue(roomId, user, video) };
    });

    on('queue:remove', (payload) => {
      const { user, roomId } = requireJoined(payload);
      rooms.removeFromQueue(roomId, user, requireString(payload, 'itemId'));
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

    socket.on('disconnect', leaveCurrentRoom);
  });
};
