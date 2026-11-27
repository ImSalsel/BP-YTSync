import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { RoomManager, type RoomEvents, type RoomManagerOptions } from './rooms.js';
import { AppError, type ErrorCode, type User, type VideoInfo } from './types.js';

const makeUser = (id: string): User => ({ id, name: `User ${id}`, avatar: null, provider: 'guest' });

const makeVideo = (videoId: string, durationMs = 60_000): VideoInfo => ({
  videoId,
  title: `Video ${videoId}`,
  channel: 'Channel',
  thumbnail: '',
  durationMs,
});

const setup = (overrides: Partial<RoomManagerOptions> = {}) => {
  const chat: string[] = [];
  const events: RoomEvents = {
    roomChanged: () => {},
    lobbyChanged: () => {},
    chatMessage: (_roomId, message) => {
      chat.push(message.text);
    },
  };
  const manager = new RoomManager(
    {
      idleTtlMs: 60_000,
      maxQueueLength: 5,
      maxQueuedPerUser: 3,
      maxVideoDurationMs: 10 * 60_000,
      maxRooms: 10,
      maxRoomsPerUser: 2,
      endGraceMs: 1000,
      now: () => Date.now(),
      ...overrides,
    },
    events
  );
  return { manager, chat };
};

const throwsCode = (fn: () => unknown, code: ErrorCode) =>
  assert.throws(fn, (error: unknown) => error instanceof AppError && error.code === code);

describe('RoomManager', () => {
  beforeEach(() => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  });
  afterEach(() => {
    mock.timers.reset();
  });

  it('creates rooms with unique URL slugs and codes for private rooms', () => {
    const { manager } = setup();
    const owner = makeUser('owner');

    const room = manager.createRoom('  Hudba na   Pátek ', false, owner);
    assert.equal(room.id, 'hudba-na-patek');
    assert.equal(room.name, 'Hudba na Pátek');
    assert.equal(room.code, null);

    const similar = manager.createRoom('Hudba na patek!', true, owner);
    assert.equal(similar.id, 'hudba-na-patek-2');
    assert.match(similar.code ?? '', /^[A-Z2-9]{6}$/);

    throwsCode(() => manager.createRoom('hudba na pátek', false, makeUser('x')), 'INVALID');
    throwsCode(() => manager.createRoom('x', false, owner), 'INVALID');
    throwsCode(() => manager.createRoom('Third room', false, owner), 'LIMIT');
  });

  it('protects private rooms with a code and remembers users who entered it', () => {
    const { manager } = setup();
    const owner = makeUser('owner');
    const guest = makeUser('guest');
    const room = manager.createRoom('Secret', true, owner);

    manager.join(room.id, owner, 's-owner'); // the owner does not need the code
    throwsCode(() => manager.join(room.id, guest, 's-guest'), 'CODE_REQUIRED');
    throwsCode(() => manager.join(room.id, guest, 's-guest', 'WRONG1'), 'BAD_CODE');

    manager.join(room.id, guest, 's-guest', room.code?.toLowerCase());
    manager.leave(room.id, guest.id, 's-guest');
    manager.join(room.id, guest, 's-guest-2'); // no code needed the second time
    assert.equal(manager.toState(room).users.length, 2);
  });

  it('plays the queue in order, driven by the server clock', () => {
    const { manager } = setup();
    const dj = makeUser('dj');
    const room = manager.createRoom('Party', false, dj);
    manager.join(room.id, dj, 's1');

    manager.addToQueue(room.id, dj, makeVideo('aaaaaaaaaaa', 60_000));
    manager.addToQueue(room.id, dj, makeVideo('bbbbbbbbbbb', 30_000));

    let state = manager.toState(room);
    assert.equal(state.playback?.item.videoId, 'aaaaaaaaaaa');
    assert.equal(state.playback?.startedAt, 1_000_000);
    assert.equal(state.queue.length, 1);

    mock.timers.tick(60_000 + 999); // duration + almost the whole grace period
    assert.equal(manager.toState(room).playback?.item.videoId, 'aaaaaaaaaaa');

    mock.timers.tick(1);
    state = manager.toState(room);
    assert.equal(state.playback?.item.videoId, 'bbbbbbbbbbb');
    assert.equal(state.playback?.startedAt, 1_000_000 + 61_000);
    assert.equal(state.queue.length, 0);

    mock.timers.tick(31_000);
    assert.equal(manager.toState(room).playback, null);
  });

  it('counts a user with several tabs once', () => {
    const { manager } = setup();
    const user = makeUser('u');
    const room = manager.createRoom('Tabs', false, user);
    manager.join(room.id, user, 'tab-1');
    manager.join(room.id, user, 'tab-2');
    assert.equal(manager.toSummary(room).userCount, 1);

    manager.leave(room.id, user.id, 'tab-1');
    assert.equal(manager.toSummary(room).userCount, 1);
    manager.leave(room.id, user.id, 'tab-2');
    assert.equal(manager.toSummary(room).userCount, 0);
  });

  it('skips the track when most listeners vote meh', () => {
    const { manager, chat } = setup();
    const [a, b, c] = ['a', 'b', 'c'].map(makeUser);
    const room = manager.createRoom('Votes', false, a);
    [a, b, c].forEach((user) => manager.join(room.id, user, `s-${user.id}`));
    manager.addToQueue(room.id, a, makeVideo('aaaaaaaaaaa'));
    manager.addToQueue(room.id, a, makeVideo('bbbbbbbbbbb'));

    manager.vote(room.id, a, 'woot');
    manager.vote(room.id, a, 'woot'); // toggles the vote off
    assert.deepEqual(manager.toState(room).playback?.woots, []);

    manager.vote(room.id, b, 'meh');
    assert.equal(manager.toState(room).playback?.item.videoId, 'aaaaaaaaaaa'); // 1 of 3 is not enough

    manager.vote(room.id, c, 'meh');
    const state = manager.toState(room);
    assert.equal(state.playback?.item.videoId, 'bbbbbbbbbbb');
    assert.deepEqual(state.playback?.mehs, []); // votes reset for the new track
    assert.ok(chat.some((text) => text.includes('skipped by vote')));
  });

  it('counts the DJ as a woot, so one listener cannot skip a song in a room of two', () => {
    const { manager } = setup();
    const [dj, listener] = ['dj', 'listener'].map(makeUser);
    const room = manager.createRoom('Duo', false, dj);
    manager.join(room.id, dj, 's-dj');
    manager.join(room.id, listener, 's-listener');
    manager.addToQueue(room.id, dj, makeVideo('aaaaaaaaaaa'));

    manager.vote(room.id, listener, 'meh');
    assert.notEqual(manager.toState(room).playback, null);

    manager.vote(room.id, dj, 'meh'); // the DJ agrees
    assert.equal(manager.toState(room).playback, null);
  });

  it('lets a lone listener skip a song whose DJ already left', () => {
    const { manager } = setup();
    const [dj, listener] = ['dj', 'listener'].map(makeUser);
    const room = manager.createRoom('Gone', false, dj);
    manager.join(room.id, dj, 's-dj');
    manager.join(room.id, listener, 's-listener');
    manager.addToQueue(room.id, dj, makeVideo('aaaaaaaaaaa'));
    manager.leave(room.id, dj.id, 's-dj');

    manager.vote(room.id, listener, 'meh');
    assert.equal(manager.toState(room).playback, null);
  });

  it('does not skip when woots outweigh mehs, but re-checks when listeners leave', () => {
    const { manager } = setup();
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map(makeUser);
    const room = manager.createRoom('Leaving', false, a);
    [a, b, c, d].forEach((user) => manager.join(room.id, user, `s-${user.id}`));
    manager.addToQueue(room.id, a, makeVideo('aaaaaaaaaaa'));

    manager.vote(room.id, a, 'woot');
    manager.vote(room.id, b, 'woot');
    manager.vote(room.id, c, 'meh');
    manager.vote(room.id, d, 'meh');
    assert.notEqual(manager.toState(room).playback, null); // 2 mehs vs 2 woots

    manager.leave(room.id, b.id, 's-b'); // b's woot disappears: 2 mehs of 3 listeners, more than woots
    assert.equal(manager.toState(room).playback, null);
  });

  it('skips a video that most listeners cannot play', () => {
    const { manager, chat } = setup();
    const [a, b] = ['a', 'b'].map(makeUser);
    const room = manager.createRoom('Broken', false, a);
    manager.join(room.id, a, 's-a');
    manager.join(room.id, b, 's-b');
    const item = manager.addToQueue(room.id, a, makeVideo('aaaaaaaaaaa'));

    manager.reportPlaybackError(room.id, a, item.id);
    assert.notEqual(manager.toState(room).playback, null);
    manager.reportPlaybackError(room.id, b, 'some-other-item'); // stale report is ignored
    assert.notEqual(manager.toState(room).playback, null);
    manager.reportPlaybackError(room.id, b, item.id);
    assert.equal(manager.toState(room).playback, null);
    assert.ok(chat.some((text) => text.includes('cannot be played')));
  });

  it('only lets the owner or the person who added a song remove or skip it', () => {
    const { manager } = setup();
    const [owner, dj, other] = ['owner', 'dj', 'other'].map(makeUser);
    const room = manager.createRoom('Perms', false, owner);
    [owner, dj, other].forEach((user) => manager.join(room.id, user, `s-${user.id}`));

    manager.addToQueue(room.id, dj, makeVideo('aaaaaaaaaaa'));
    const queued = manager.addToQueue(room.id, dj, makeVideo('bbbbbbbbbbb'));
    const second = manager.addToQueue(room.id, dj, makeVideo('ccccccccccc'));

    throwsCode(() => manager.removeFromQueue(room.id, other, queued.id), 'FORBIDDEN');
    throwsCode(() => manager.skip(room.id, other), 'FORBIDDEN');

    manager.removeFromQueue(room.id, dj, queued.id);
    manager.removeFromQueue(room.id, owner, second.id);
    assert.equal(manager.toState(room).queue.length, 0);

    manager.skip(room.id, dj);
    assert.equal(manager.toState(room).playback, null);
    throwsCode(() => manager.skip(room.id, owner), 'INVALID');
  });

  it('enforces queue limits and rejects duplicates, live streams and long videos', () => {
    const { manager } = setup();
    const [a, b, outsider] = ['a', 'b', 'outsider'].map(makeUser);
    const room = manager.createRoom('Limits', false, a);
    manager.join(room.id, a, 's-a');
    manager.join(room.id, b, 's-b');

    throwsCode(() => manager.addToQueue(room.id, outsider, makeVideo('aaaaaaaaaaa')), 'FORBIDDEN');
    throwsCode(() => manager.addToQueue(room.id, a, makeVideo('aaaaaaaaaaa', 0)), 'INVALID');
    throwsCode(() => manager.addToQueue(room.id, a, makeVideo('aaaaaaaaaaa', 11 * 60_000)), 'LIMIT');

    manager.addToQueue(room.id, a, makeVideo('aaaaaaaaaaa')); // starts playing
    throwsCode(() => manager.addToQueue(room.id, b, makeVideo('aaaaaaaaaaa')), 'INVALID');
    manager.addToQueue(room.id, a, makeVideo('a1aaaaaaaaa'));
    throwsCode(() => manager.addToQueue(room.id, b, makeVideo('a1aaaaaaaaa')), 'INVALID');
    manager.addToQueue(room.id, a, makeVideo('a2aaaaaaaaa'));
    manager.addToQueue(room.id, a, makeVideo('a3aaaaaaaaa'));
    throwsCode(() => manager.addToQueue(room.id, a, makeVideo('a4aaaaaaaaa')), 'LIMIT'); // 3 per user

    manager.addToQueue(room.id, b, makeVideo('b1bbbbbbbbb'));
    manager.addToQueue(room.id, b, makeVideo('b2bbbbbbbbb'));
    throwsCode(() => manager.addToQueue(room.id, b, makeVideo('b3bbbbbbbbb')), 'LIMIT'); // queue of 5 is full
  });

  it('deletes empty rooms after the idle timeout, but never permanent ones', () => {
    const { manager } = setup();
    const user = makeUser('u');
    const permanent = manager.createRoom('Lobby radio', false, null, true);
    const abandoned = manager.createRoom('Abandoned', false, user);
    const visited = manager.createRoom('Visited', false, user);

    manager.join(visited.id, user, 's1');
    mock.timers.tick(59_000);
    manager.leave(visited.id, user.id, 's1');

    mock.timers.tick(1_000);
    throwsCode(() => manager.getRoom(abandoned.id), 'NOT_FOUND');
    assert.equal(manager.getRoom(visited.id), visited); // its timer started only when it became empty

    mock.timers.tick(30_000);
    manager.join(visited.id, user, 's2'); // coming back cancels the deletion
    mock.timers.tick(120_000);
    assert.equal(manager.getRoom(visited.id), visited);
    assert.equal(manager.getRoom(permanent.id), permanent);
  });

  it('validates chat messages and keeps a bounded history', () => {
    const { manager } = setup();
    const user = makeUser('u');
    const room = manager.createRoom('Chatty', false, user);
    manager.join(room.id, user, 's1');

    throwsCode(() => manager.sendChat(room.id, user, '   '), 'INVALID');
    throwsCode(() => manager.sendChat(room.id, user, 'x'.repeat(301)), 'INVALID');
    throwsCode(() => manager.sendChat(room.id, user, 42), 'INVALID');

    const message = manager.sendChat(room.id, user, '  hello\n\u0000 world ');
    assert.equal(message.text, 'hello world');
    for (let i = 0; i < 120; i++) manager.sendChat(room.id, user, `message ${i}`);
    assert.equal(room.chat.length, 100);
    assert.equal(manager.chatHistory(room).length, 50);
  });
});
