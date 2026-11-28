import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { io as connect, type Socket } from 'socket.io-client';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import {
  AppError,
  type ChatMessageDTO,
  type PlaylistDTO,
  type PlaylistSummaryDTO,
  type RoomStateDTO,
  type User,
  type VideoInfo,
} from './types.js';
import type { VideoProvider } from './youtube.js';

const video = (videoId: string): VideoInfo => ({
  videoId,
  title: `Video ${videoId}`,
  channel: 'Channel',
  thumbnail: '',
  durationMs: 120_000,
});

const fakeVideos: VideoProvider = {
  search: async () => [video('aaaaaaaaaaa')],
  getVideo: async (videoId) => {
    if (videoId === 'unplayable1') throw new AppError('INVALID', 'Embedding disabled.');
    return video(videoId);
  },
};

// Shape of acknowledgement responses as seen by the tests.
type Ack = { ok: boolean; code?: string; error?: string; [key: string]: unknown };

describe('socket server (integration)', () => {
  let app: ReturnType<typeof createApp>;
  let baseUrl = '';
  const sockets: Socket[] = [];

  before(async () => {
    const config = loadConfig({
      SESSION_SECRET: 'integration-test-secret',
      DEFAULT_ROOMS: 'music',
      DATABASE_PATH: ':memory:',
      CLIENT_DIST_DIR: 'does-not-exist',
    } as NodeJS.ProcessEnv);
    app = createApp(config, { videos: fakeVideos });
    await new Promise<void>((resolve) => app.httpServer.listen(0, resolve));
    baseUrl = `http://localhost:${(app.httpServer.address() as AddressInfo).port}`;
  });

  after(async () => {
    sockets.forEach((socket) => socket.disconnect());
    await app.close();
  });

  const signInAsGuest = async (name: string) => {
    const response = await fetch(`${baseUrl}/api/auth/guest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    assert.equal(response.status, 200);
    return (await response.json()) as { token: string; user: User };
  };

  /** Google sign-in cannot run in tests, so we mint the session the server would issue. */
  const signInWithGoogle = async (name: string) => {
    const user: User = { id: `google:${name.toLowerCase()}`, name, avatar: null, provider: 'google' };
    app.playlists.upsertUser(user);
    return { token: await app.auth.issueSession(user), user };
  };

  const connectClient = (token?: string) =>
    new Promise<Socket>((resolve, reject) => {
      const socket = connect(baseUrl, {
        auth: token ? { token } : {},
        transports: ['websocket'],
        forceNew: true,
        reconnection: false,
      });
      sockets.push(socket);
      socket.once('connect', () => resolve(socket));
      socket.once('connect_error', reject);
    });

  const call = (socket: Socket, event: string, payload?: unknown): Promise<Ack> =>
    payload === undefined
      ? socket.timeout(2000).emitWithAck(event)
      : socket.timeout(2000).emitWithAck(event, payload);

  const nextState = (socket: Socket, predicate: (state: RoomStateDTO) => boolean = () => true) =>
    new Promise<RoomStateDTO>((resolve) => {
      const listener = (state: RoomStateDTO) => {
        if (!predicate(state)) return;
        socket.off('room:state', listener);
        resolve(state);
      };
      socket.on('room:state', listener);
    });

  /** Creates a playlist with the given songs; returns its id. */
  const preparePlaylist = async (socket: Socket, name: string, videoIds: string[]) => {
    const created = await call(socket, 'playlist:create', { name });
    assert.equal(created.ok, true, created.error);
    const playlistId = (created.playlist as PlaylistDTO).id;
    for (const videoId of videoIds) {
      const added = await call(socket, 'playlist:add', { playlistId, videoId });
      assert.equal(added.ok, true, added.error);
    }
    return playlistId;
  };

  it('rejects forged session tokens', async () => {
    await assert.rejects(connectClient('not-a-real-token'), /invalid_token/);
  });

  it('lets anonymous visitors browse the lobby but not create rooms', async () => {
    const anonymous = await connectClient();
    const lobby = await call(anonymous, 'lobby:subscribe');
    assert.equal(lobby.ok, true);
    assert.deepEqual(
      (lobby.rooms as { id: string }[]).map((room) => room.id),
      ['music']
    );

    const created = await call(anonymous, 'room:create', { name: 'Nope', isPrivate: false });
    assert.equal(created.code, 'UNAUTHORIZED');
  });

  it('keeps playlists, search and DJing for Google users', async () => {
    const guest = await signInAsGuest('Guest');
    const socket = await connectClient(guest.token);
    assert.equal((await call(socket, 'search', { query: 'x' })).code, 'FORBIDDEN');
    assert.equal((await call(socket, 'playlist:create', { name: 'Mine' })).code, 'FORBIDDEN');
    assert.equal((await call(socket, 'room:join', { roomId: 'music' })).ok, true); // guests can listen
    assert.equal((await call(socket, 'waitlist:join', { roomId: 'music' })).code, 'FORBIDDEN');
    assert.equal((await call(socket, 'waitlist:song', { roomId: 'music', videoId: 'aaaaaaaaaaa' })).code, 'FORBIDDEN');
  });

  it('runs a private room with a DJ rotation end to end', async () => {
    const alice = await signInWithGoogle('Alice');
    const bob = await signInWithGoogle('Bob');
    const a = await connectClient(alice.token);
    const b = await connectClient(bob.token);

    // Lobby subscribers are told about the new room.
    await call(b, 'lobby:subscribe');
    const lobbyUpdate = new Promise<{ id: string; isPrivate: boolean }[]>((resolve) => b.once('lobby:rooms', resolve));
    const created = await call(a, 'room:create', { name: 'Integration', isPrivate: true });
    assert.equal(created.ok, true);
    const roomId = created.roomId as string;
    assert.ok((await lobbyUpdate).some((room) => room.id === roomId && room.isPrivate));

    const aliceJoin = await call(a, 'room:join', { roomId });
    const code = aliceJoin.code as string;
    assert.match(code, /^[A-Z2-9]{6}$/);

    // The code is enforced by the server, not just by the UI.
    assert.equal((await call(b, 'room:join', { roomId })).code, 'CODE_REQUIRED');
    assert.equal((await call(b, 'room:join', { roomId, code: 'WRONG9' })).code, 'BAD_CODE');
    assert.equal((await call(b, 'waitlist:join', { roomId })).code, 'FORBIDDEN');
    const aliceSeesBob = nextState(a, (state) => state.users.length === 2);
    assert.equal((await call(b, 'room:join', { roomId, code: code.toLowerCase() })).ok, true);
    await aliceSeesBob;

    // Playlists: an empty one is not enough to DJ, unplayable videos are rejected.
    assert.equal((await call(a, 'waitlist:join', { roomId })).code, 'INVALID');
    const alicePlaylist = await preparePlaylist(a, 'Alice mix', ['aaaaaaaaaaa', 'a2aaaaaaaaa']);
    const rejected = await call(a, 'playlist:add', { playlistId: alicePlaylist, videoId: 'unplayable1' });
    assert.deepEqual([rejected.ok, rejected.code, rejected.error], [false, 'INVALID', 'Embedding disabled.']);
    assert.equal((await call(b, 'playlist:get', { playlistId: alicePlaylist })).code, 'NOT_FOUND');

    // Alice joins the rotation: her first song plays for everybody with a shared timestamp,
    // and the song moves to the end of her playlist.
    const bobSeesPlayback = nextState(b, (state) => state.playback !== null);
    const alicePlaylistsChanged = new Promise<PlaylistSummaryDTO[]>((resolve) => a.once('playlists:changed', resolve));
    const before = Date.now();
    assert.equal((await call(a, 'waitlist:join', { roomId })).ok, true);
    const playing = await bobSeesPlayback;
    assert.equal(playing.playback?.item.videoId, 'aaaaaaaaaaa');
    assert.equal(playing.playback?.djId, alice.user.id);
    assert.ok(playing.playback!.startedAt >= before && playing.playback!.startedAt <= Date.now());
    await alicePlaylistsChanged;
    const reordered = await call(a, 'playlist:get', { playlistId: alicePlaylist });
    assert.deepEqual(
      (reordered.playlist as PlaylistDTO).items.map((item) => item.videoId),
      ['a2aaaaaaaaa', 'aaaaaaaaaaa']
    );

    // Bob joins the waitlist.
    await preparePlaylist(b, 'Bob mix', ['bbbbbbbbbbb']);
    const bobWaiting = nextState(a, (state) => state.waitlist.some((entry) => entry.userId === bob.user.id));
    assert.equal((await call(b, 'waitlist:join', { roomId })).ok, true);
    await bobWaiting;

    const serverTime = (await b.timeout(2000).emitWithAck('time:sync')) as number;
    assert.ok(Math.abs(serverTime - Date.now()) < 1000);

    // Chat is delivered to the whole room.
    const bobGetsMessage = new Promise<ChatMessageDTO>((resolve) => b.once('chat:message', (_id, message) => resolve(message)));
    assert.equal((await call(a, 'chat:send', { roomId, text: 'hi bob' })).ok, true);
    assert.equal((await bobGetsMessage).text, 'hi bob');

    // Only the owner / DJ may skip; skipping hands the turn to Bob.
    assert.equal((await call(b, 'playback:skip', { roomId })).code, 'FORBIDDEN');
    const bobsTurn = nextState(b, (state) => state.playback?.djId === bob.user.id);
    assert.equal((await call(a, 'playback:skip', { roomId })).ok, true);
    const turn = await bobsTurn;
    assert.equal(turn.playback?.item.videoId, 'bbbbbbbbbbb');
    assert.deepEqual(turn.waitlist, [{ userId: alice.user.id, song: null, stays: true }]);

    // Alice picks a song outside her playlists for her next turn (metadata comes from YouTube).
    assert.equal((await call(a, 'waitlist:song', { roomId, videoId: 'not an id' })).code, 'INVALID');
    assert.equal((await call(a, 'waitlist:song', { roomId, videoId: 'unplayable1' })).code, 'INVALID');
    const alicePicked = nextState(b, (state) => state.waitlist[0]?.song !== null);
    assert.equal((await call(a, 'waitlist:song', { roomId, videoId: 'ccccccccccc' })).ok, true);
    assert.deepEqual((await alicePicked).waitlist, [{ userId: alice.user.id, song: video('ccccccccccc'), stays: true }]);

    // Disconnecting removes the user from the room and the rotation.
    const aliceAlone = nextState(a, (state) => state.users.length === 1);
    b.disconnect();
    const alone = await aliceAlone;
    assert.equal(alone.playback?.djStays, false);
  });

  it('survives malformed messages', async () => {
    const carol = await signInWithGoogle('Carol');
    const c = await connectClient(carol.token);

    assert.equal((await call(c, 'room:join', null)).code, 'INVALID');
    assert.equal((await call(c, 'room:join', { roomId: 'no-such-room' })).code, 'NOT_FOUND');
    assert.equal((await call(c, 'playlist:add', { playlistId: 42 })).code, 'INVALID');
    assert.equal((await call(c, 'playlist:move', { playlistId: 'x', itemId: 'y', toIndex: 'top' })).code, 'INVALID');
    c.emit('room:join', { roomId: 'no-such-room' }); // no acknowledgement callback
    c.emit('chat:send', 'garbage');

    const health = await fetch(`${baseUrl}/api/health`);
    assert.equal(health.status, 200);
    assert.equal((await call(c, 'lobby:subscribe')).ok, true);
  });

  it('validates HTTP sign-in input', async () => {
    const response = await fetch(`${baseUrl}/api/auth/guest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'x' }),
    });
    assert.equal(response.status, 400);

    const google = await fetch(`${baseUrl}/api/auth/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"credential": "abc"}',
    });
    assert.equal(google.status, 503); // Google sign-in not configured in this test
  });
});
