import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { io as connect, type Socket } from 'socket.io-client';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { AppError, type ChatMessageDTO, type RoomStateDTO, type VideoInfo } from './types.js';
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
    return (await response.json()) as { token: string; user: { id: string; name: string } };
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

  it('runs a private room end to end', async () => {
    const alice = await signInAsGuest('Alice');
    const bob = await signInAsGuest('Bob');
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
    assert.equal(aliceJoin.ok, true);
    const code = aliceJoin.code as string;
    assert.match(code, /^[A-Z2-9]{6}$/);

    // The code is enforced by the server, not just by the UI.
    assert.equal((await call(b, 'room:join', { roomId })).code, 'CODE_REQUIRED');
    assert.equal((await call(b, 'room:join', { roomId, code: 'WRONG9' })).code, 'BAD_CODE');
    assert.equal((await call(b, 'queue:add', { roomId, videoId: 'bbbbbbbbbbb' })).code, 'FORBIDDEN');

    const aliceSeesBob = nextState(a, (state) => state.users.length === 2);
    const bobJoin = await call(b, 'room:join', { roomId, code: code.toLowerCase() });
    assert.equal(bobJoin.ok, true);
    await aliceSeesBob;

    // Adding a song starts playback for everybody with a shared server timestamp.
    const bobSeesPlayback = nextState(b, (state) => state.playback !== null);
    const before = Date.now();
    const added = await call(a, 'queue:add', { roomId, videoId: 'bbbbbbbbbbb' });
    assert.equal(added.ok, true);
    const playing = await bobSeesPlayback;
    assert.equal(playing.playback?.item.videoId, 'bbbbbbbbbbb');
    assert.equal(playing.playback?.item.addedBy.name, 'Alice');
    assert.ok(playing.playback!.startedAt >= before && playing.playback!.startedAt <= Date.now());

    const serverTime = (await b.timeout(2000).emitWithAck('time:sync')) as number;
    assert.ok(Math.abs(serverTime - Date.now()) < 1000);

    const rejected = await call(a, 'queue:add', { roomId, videoId: 'unplayable1' });
    assert.deepEqual([rejected.ok, rejected.code, rejected.error], [false, 'INVALID', 'Embedding disabled.']);

    // Chat is delivered to the whole room.
    const bobGetsMessage = new Promise<ChatMessageDTO>((resolve) => b.once('chat:message', (_id, message) => resolve(message)));
    assert.equal((await call(a, 'chat:send', { roomId, text: 'hi bob' })).ok, true);
    assert.equal((await bobGetsMessage).text, 'hi bob');

    // Only the owner / DJ may skip.
    assert.equal((await call(b, 'playback:skip', { roomId })).code, 'FORBIDDEN');
    const stopped = nextState(b, (state) => state.playback === null);
    assert.equal((await call(a, 'playback:skip', { roomId })).ok, true);
    await stopped;

    // Disconnecting removes the user from the room.
    const aliceAlone = nextState(a, (state) => state.users.length === 1);
    b.disconnect();
    await aliceAlone;
  });

  it('survives malformed messages', async () => {
    const carol = await signInAsGuest('Carol');
    const c = await connectClient(carol.token);

    assert.equal((await call(c, 'room:join', null)).code, 'INVALID');
    assert.equal((await call(c, 'room:join', { roomId: 'no-such-room' })).code, 'NOT_FOUND');
    assert.equal((await call(c, 'queue:add', { roomId: 42 })).code, 'INVALID');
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
