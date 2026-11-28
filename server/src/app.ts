import cors from 'cors';
import express, { type ErrorRequestHandler, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { Server } from 'socket.io';
import { AuthService } from './auth.js';
import type { AppConfig } from './config.js';
import { openDatabase, type Db } from './db.js';
import { PlaylistStore } from './playlists.js';
import { RateLimiterMap } from './rateLimit.js';
import { RoomManager, type RoomEvents, type RoomManagerOptions, type TrackSource } from './rooms.js';
import { LOBBY_CHANNEL, registerSocketHandlers, userChannel, type IoServer } from './socket.js';
import { AppError, type ErrorCode, type User } from './types.js';
import { YouTubeDataApi, type VideoProvider } from './youtube.js';

export interface AppDeps {
  /** Replaces the YouTube Data API (used by tests). */
  videos?: VideoProvider;
  /** Already opened database (tests); otherwise `config.databasePath` is opened. */
  db?: Db;
  roomOptions?: Partial<RoomManagerOptions>;
}

const HTTP_STATUS: Record<ErrorCode, number> = {
  INVALID: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CODE_REQUIRED: 403,
  BAD_CODE: 403,
  LIMIT: 429,
  RATE_LIMITED: 429,
  UNAVAILABLE: 503,
  INTERNAL: 500,
};

const sendError = (res: Response, error: unknown): void => {
  if (error instanceof AppError) {
    res.status(HTTP_STATUS[error.code]).json({ error: error.message, code: error.code });
    return;
  }
  console.error('[http]', error);
  res.status(500).json({ error: 'Internal server error', code: 'INTERNAL' });
};

/** Pushes room changes to clients; lobby updates are batched. */
const createBroadcaster = (io: IoServer, getRooms: () => RoomManager): RoomEvents => {
  let lobbyTimer: NodeJS.Timeout | null = null;
  return {
    roomChanged: (room) => {
      io.to(room.id).emit('room:state', getRooms().toState(room));
    },
    chatMessage: (roomId, message) => {
      io.to(roomId).emit('chat:message', roomId, message);
    },
    lobbyChanged: () => {
      if (lobbyTimer) return;
      lobbyTimer = setTimeout(() => {
        lobbyTimer = null;
        io.to(LOBBY_CHANNEL).emit('lobby:rooms', getRooms().listRooms());
      }, 250);
      lobbyTimer.unref();
    },
  };
};

export const createApp = (config: AppConfig, deps: AppDeps = {}) => {
  const auth = new AuthService(config);
  const videos = deps.videos ?? new YouTubeDataApi(config.youtubeApiKey);
  const db = deps.db ?? openDatabase(config.databasePath);
  const playlists = new PlaylistStore(db, {
    maxPlaylists: config.maxPlaylists,
    maxItems: config.maxPlaylistItems,
    maxVideoDurationMs: config.maxVideoDurationMs,
  });

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');
  app.use(cors({ origin: config.clientOrigins }));
  app.use(express.json({ limit: '16kb' }));

  const httpServer = http.createServer(app);
  const io: IoServer = new Server(httpServer, {
    cors: { origin: config.clientOrigins },
    maxHttpBufferSize: 64 * 1024,
    serveClient: false,
  });

  const notifyPlaylists = (userId: string) => {
    io.to(userChannel(userId)).emit('playlists:changed', playlists.list(userId));
  };

  // The DJ rotation plays from the DJs' active playlists.
  const tracks: TrackSource = {
    hasTracks: (userId) => playlists.hasTracks(userId),
    nextTrack: (userId) => {
      const track = playlists.takeNextTrack(userId);
      if (track) notifyPlaylists(userId); // the song moved to the end of the playlist
      return track;
    },
  };

  const rooms: RoomManager = new RoomManager(
    {
      idleTtlMs: config.roomIdleTtlMs,
      maxVideoDurationMs: config.maxVideoDurationMs,
      maxWaitlist: config.maxWaitlist,
      maxRooms: config.maxRooms,
      maxRoomsPerUser: config.maxRoomsPerUser,
      ...deps.roomOptions,
    },
    createBroadcaster(io, () => rooms),
    tracks
  );

  for (const name of config.defaultRooms) {
    try {
      rooms.createRoom(name, false, null, true);
    } catch (error) {
      console.warn(`[rooms] default room "${name}" skipped:`, error instanceof Error ? error.message : error);
    }
  }

  registerSocketHandlers(io, { rooms, videos, auth, playlists, notifyPlaylists });

  // ------------------------------------------------------------- HTTP API

  const authLimiter = new RateLimiterMap(10, 60_000);
  const sendSession = async (res: Response, user: User) => {
    res.json({ token: await auth.issueSession(user), user });
  };

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  /** Lets the client know which sign-in methods are available. */
  app.get('/api/config', (_req, res) => {
    res.json({
      googleClientId: config.googleClientId,
      guestLoginEnabled: config.guestLoginEnabled,
      maxVideoMinutes: Math.round(config.maxVideoDurationMs / 60_000),
    });
  });

  app.post('/api/auth/google', async (req, res) => {
    try {
      if (!authLimiter.take(req.ip ?? 'unknown')) throw new AppError('RATE_LIMITED', 'Too many attempts, wait a minute.');
      const user = await auth.loginWithGoogle(req.body?.credential);
      playlists.upsertUser(user);
      await sendSession(res, user);
    } catch (error) {
      sendError(res, error);
    }
  });

  app.post('/api/auth/guest', async (req, res) => {
    try {
      if (!authLimiter.take(req.ip ?? 'unknown')) throw new AppError('RATE_LIMITED', 'Too many attempts, wait a minute.');
      await sendSession(res, auth.loginAsGuest(req.body?.name));
    } catch (error) {
      sendError(res, error);
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' });
  });

  // In production the built client can be served by this server (single origin, no CORS).
  const indexHtml = path.join(config.clientDistDir, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(express.static(config.clientDistDir, { index: false, maxAge: '1h' }));
    app.get('*', (_req, res) => {
      res.sendFile(indexHtml);
    });
  }

  const handleBadRequest: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    res.status(400).json({ error: 'Bad request', code: 'INVALID' });
  };
  app.use(handleBadRequest);

  const close = () =>
    new Promise<void>((resolve) => {
      rooms.shutdown();
      void io.close(() => {
        if (db.open) db.close();
        resolve();
      });
    });

  return { app, httpServer, io, rooms, playlists, auth, close };
};
