import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { RoomManager, type RoomEvents, type RoomManagerOptions, type TrackSource } from './rooms.js';
import {
  AppError,
  type AuthProvider,
  type ErrorCode,
  type RoomStateDTO,
  type User,
  type VideoInfo,
} from './types.js';

const makeUser = (id: string, provider: AuthProvider = 'google'): User => ({
  id,
  name: `User ${id}`,
  avatar: null,
  provider,
});

const makeVideo = (videoId: string, durationMs = 60_000): VideoInfo => ({
  videoId,
  title: `Video ${videoId}`,
  channel: 'Channel',
  thumbnail: '',
  durationMs,
});

/** In-memory stand-in for the users' active playlists. */
class FakeTracks implements TrackSource {
  readonly playlists = new Map<string, VideoInfo[]>();

  set(userId: string, videos: VideoInfo[]) {
    this.playlists.set(userId, [...videos]);
  }

  hasTracks(userId: string) {
    return (this.playlists.get(userId)?.length ?? 0) > 0;
  }

  nextTrack(userId: string) {
    const list = this.playlists.get(userId);
    const first = list?.shift();
    if (!list || !first) return null;
    list.push(first); // rotate like the real playlist store
    return first;
  }
}

const setup = (overrides: Partial<RoomManagerOptions> = {}) => {
  const chat: string[] = [];
  const events: RoomEvents = {
    roomChanged: () => {},
    lobbyChanged: () => {},
    chatMessage: (_roomId, message) => {
      chat.push(message.text);
    },
  };
  const tracks = new FakeTracks();
  const manager = new RoomManager(
    {
      idleTtlMs: 60_000,
      maxVideoDurationMs: 10 * 60_000,
      maxWaitlist: 3,
      maxRooms: 10,
      maxRoomsPerUser: 2,
      endGraceMs: 1000,
      now: () => Date.now(),
      ...overrides,
    },
    events,
    tracks
  );
  return { manager, chat, tracks };
};

const throwsCode = (fn: () => unknown, code: ErrorCode) =>
  assert.throws(fn, (error: unknown) => error instanceof AppError && error.code === code);

const waitlistIds = (state: RoomStateDTO) => state.waitlist.map((entry) => entry.userId);

describe('RoomManager', () => {
  beforeEach(() => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1_000_000 });
  });
  afterEach(() => {
    mock.timers.reset();
  });

  describe('rooms and membership', () => {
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
      const guest = makeUser('guest', 'guest');
      const room = manager.createRoom('Secret', true, owner);

      manager.join(room.id, owner, 's-owner'); // the owner does not need the code
      throwsCode(() => manager.join(room.id, guest, 's-guest'), 'CODE_REQUIRED');
      throwsCode(() => manager.join(room.id, guest, 's-guest', 'WRONG1'), 'BAD_CODE');

      manager.join(room.id, guest, 's-guest', room.code?.toLowerCase());
      manager.leave(room.id, guest.id, 's-guest');
      manager.join(room.id, guest, 's-guest-2'); // no code needed the second time
      const users = manager.toState(room).users;
      assert.deepEqual(
        users.map((user) => [user.id, user.canDj]),
        [
          ['owner', true],
          ['guest', false],
        ]
      );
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
  });

  describe('DJ rotation', () => {
    it('takes turns between DJs and plays from their playlists on the server clock', () => {
      const { manager, tracks } = setup();
      const [a, b] = ['a', 'b'].map((id) => makeUser(id));
      const room = manager.createRoom('Party', false, a);
      manager.join(room.id, a, 's-a');
      manager.join(room.id, b, 's-b');
      tracks.set(a.id, [makeVideo('a1aaaaaaaaa', 60_000), makeVideo('a2aaaaaaaaa', 60_000)]);
      tracks.set(b.id, [makeVideo('b1bbbbbbbbb', 30_000)]);

      manager.joinWaitlist(room.id, a); // nobody plays → starts immediately
      let state = manager.toState(room);
      assert.equal(state.playback?.item.videoId, 'a1aaaaaaaaa');
      assert.equal(state.playback?.djId, 'a');
      assert.equal(state.playback?.startedAt, 1_000_000);
      assert.deepEqual(waitlistIds(state), []);

      manager.joinWaitlist(room.id, b);
      assert.deepEqual(waitlistIds(manager.toState(room)), ['b']);
      assert.equal(manager.toSummary(room).djCount, 2);

      mock.timers.tick(60_000 + 999); // duration + almost the whole grace period
      assert.equal(manager.toState(room).playback?.item.videoId, 'a1aaaaaaaaa');

      mock.timers.tick(1);
      state = manager.toState(room);
      assert.equal(state.playback?.item.videoId, 'b1bbbbbbbbb');
      assert.equal(state.playback?.startedAt, 1_000_000 + 61_000);
      assert.deepEqual(waitlistIds(state), ['a']); // the previous DJ went to the back

      mock.timers.tick(31_000);
      assert.equal(manager.toState(room).playback?.item.videoId, 'a2aaaaaaaaa');
      mock.timers.tick(61_000);
      assert.equal(manager.toState(room).playback?.item.videoId, 'b1bbbbbbbbb'); // b's playlist cycled
    });

    it('lets a lone DJ play through their whole playlist', () => {
      const { manager, tracks } = setup();
      const dj = makeUser('dj');
      const room = manager.createRoom('Solo', false, dj);
      manager.join(room.id, dj, 's1');
      tracks.set(dj.id, [makeVideo('x1xxxxxxxxx', 10_000), makeVideo('x2xxxxxxxxx', 10_000)]);

      manager.joinWaitlist(room.id, dj);
      mock.timers.tick(11_000);
      assert.equal(manager.toState(room).playback?.item.videoId, 'x2xxxxxxxxx');
      mock.timers.tick(11_000);
      assert.equal(manager.toState(room).playback?.item.videoId, 'x1xxxxxxxxx');
    });

    it('only lets members signed in with Google and with songs join', () => {
      const { manager, tracks } = setup();
      const [dj, empty, outsider] = ['dj', 'empty', 'outsider'].map((id) => makeUser(id));
      const guest = makeUser('guest', 'guest');
      const room = manager.createRoom('Rules', false, dj);
      [dj, empty, guest].forEach((user) => manager.join(room.id, user, `s-${user.id}`));
      tracks.set(dj.id, [makeVideo('aaaaaaaaaaa')]);
      tracks.set(outsider.id, [makeVideo('ooooooooooo')]);

      throwsCode(() => manager.joinWaitlist(room.id, guest), 'FORBIDDEN');
      throwsCode(() => manager.joinWaitlist(room.id, empty), 'INVALID');
      throwsCode(() => manager.joinWaitlist(room.id, outsider), 'FORBIDDEN');
      manager.joinWaitlist(room.id, dj);
      throwsCode(() => manager.joinWaitlist(room.id, dj), 'INVALID'); // already DJing
      throwsCode(() => manager.leaveWaitlist(room.id, empty), 'INVALID');
    });

    it('limits the size of the waitlist', () => {
      const { manager, tracks } = setup();
      const users = ['a', 'b', 'c', 'd', 'e'].map((id) => makeUser(id));
      const room = manager.createRoom('Crowded', false, users[0]);
      for (const user of users) {
        manager.join(room.id, user, `s-${user.id}`);
        tracks.set(user.id, [makeVideo(`${user.id}${'x'.repeat(10)}`)]);
      }
      users.slice(0, 4).forEach((user) => manager.joinWaitlist(room.id, user)); // 1 DJ + 3 waiting
      throwsCode(() => manager.joinWaitlist(room.id, users[4]), 'LIMIT');
    });

    it('lets DJs leave the rotation and removes those who leave the room', () => {
      const { manager, tracks } = setup();
      const [a, b, c] = ['a', 'b', 'c'].map((id) => makeUser(id));
      const room = manager.createRoom('Leaving', false, a);
      [a, b, c].forEach((user) => {
        manager.join(room.id, user, `s-${user.id}`);
        tracks.set(user.id, [makeVideo(`${user.id}${'x'.repeat(10)}`, 10_000)]);
      });
      [a, b, c].forEach((user) => manager.joinWaitlist(room.id, user));
      assert.deepEqual(waitlistIds(manager.toState(room)), ['b', 'c']);

      // The current DJ leaves the rotation: the song finishes, then a is not put back.
      manager.leaveWaitlist(room.id, a);
      assert.equal(manager.toState(room).playback?.djStays, false);
      // …and changes their mind while the song still plays.
      manager.joinWaitlist(room.id, a);
      assert.equal(manager.toState(room).playback?.djStays, true);
      manager.leaveWaitlist(room.id, a);

      manager.leave(room.id, c.id, 's-c'); // leaving the room removes c from the waitlist
      mock.timers.tick(11_000);
      const state = manager.toState(room);
      assert.equal(state.playback?.djId, 'b');
      assert.deepEqual(waitlistIds(state), []);

      // The DJ disconnects: their song keeps playing, but they get no further turn.
      manager.leave(room.id, b.id, 's-b');
      assert.equal(manager.toState(room).playback?.djId, 'b');
      mock.timers.tick(11_000);
      assert.equal(manager.toState(room).playback, null);
    });

    it('drops a DJ whose playlist is empty when their turn comes', () => {
      const { manager, tracks, chat } = setup();
      const [a, b] = ['a', 'b'].map((id) => makeUser(id));
      const room = manager.createRoom('Empty', false, a);
      [a, b].forEach((user) => manager.join(room.id, user, `s-${user.id}`));
      tracks.set(a.id, [makeVideo('aaaaaaaaaaa', 10_000)]);
      tracks.set(b.id, [makeVideo('bbbbbbbbbbb', 10_000)]);
      manager.joinWaitlist(room.id, a);
      manager.joinWaitlist(room.id, b);

      tracks.set(b.id, []); // b removed all songs while waiting
      mock.timers.tick(11_000);
      const state = manager.toState(room);
      assert.equal(state.playback?.djId, 'a'); // a plays again
      assert.deepEqual(waitlistIds(state), []);
      assert.ok(chat.some((text) => text.includes('has no songs')));
    });

    it('skips songs that are too long but keeps the DJ in the rotation', () => {
      const { manager, tracks, chat } = setup();
      const dj = makeUser('dj');
      const room = manager.createRoom('Long', false, dj);
      manager.join(room.id, dj, 's1');
      tracks.set(dj.id, [makeVideo('longlonglon', 11 * 60_000), makeVideo('shortshorts', 60_000)]);

      manager.joinWaitlist(room.id, dj);
      assert.equal(manager.toState(room).playback?.item.videoId, 'shortshorts');
      assert.ok(chat.some((text) => text.includes('too long')));
    });

    it('plays a single picked song and then lets the DJ leave the rotation', () => {
      const { manager, tracks } = setup();
      const [a, b] = ['a', 'b'].map((id) => makeUser(id));
      const room = manager.createRoom('Once', false, a);
      [a, b].forEach((user) => manager.join(room.id, user, `s-${user.id}`));
      tracks.set(a.id, [makeVideo('a1aaaaaaaaa', 10_000)]);

      manager.joinWaitlist(room.id, a);
      // b has no playlist at all, but can still play one song.
      manager.setNextSong(room.id, b, makeVideo('oneoneoneon', 20_000));
      let state = manager.toState(room);
      assert.deepEqual(state.waitlist, [{ userId: 'b', song: makeVideo('oneoneoneon', 20_000), stays: false }]);

      mock.timers.tick(11_000);
      state = manager.toState(room);
      assert.equal(state.playback?.item.videoId, 'oneoneoneon');
      assert.equal(state.playback?.djId, 'b');
      assert.equal(state.playback?.djStays, false);
      assert.deepEqual(waitlistIds(state), ['a']);

      mock.timers.tick(21_000);
      state = manager.toState(room);
      assert.equal(state.playback?.djId, 'a');
      assert.deepEqual(waitlistIds(state), []); // b did not come back
    });

    it('starts a picked song right away when nobody plays', () => {
      const { manager } = setup();
      const dj = makeUser('dj');
      const room = manager.createRoom('Quiet', false, dj);
      manager.join(room.id, dj, 's1');

      manager.setNextSong(room.id, dj, makeVideo('quietquietq', 10_000));
      assert.equal(manager.toState(room).playback?.item.videoId, 'quietquietq');
      mock.timers.tick(11_000);
      assert.equal(manager.toState(room).playback, null);
    });

    it('plays a picked song instead of the playlist without leaving the rotation', () => {
      const { manager, tracks } = setup();
      const [a, b] = ['a', 'b'].map((id) => makeUser(id));
      const room = manager.createRoom('Picked', false, a);
      [a, b].forEach((user) => manager.join(room.id, user, `s-${user.id}`));
      tracks.set(a.id, [makeVideo('a1aaaaaaaaa', 10_000)]);
      tracks.set(b.id, [makeVideo('b1bbbbbbbbb', 10_000), makeVideo('b2bbbbbbbbb', 10_000)]);
      manager.joinWaitlist(room.id, a);
      manager.joinWaitlist(room.id, b);

      manager.setNextSong(room.id, b, makeVideo('pickpickpic', 10_000));
      assert.deepEqual(manager.toState(room).waitlist[0], {
        userId: 'b',
        song: makeVideo('pickpickpic', 10_000),
        stays: true,
      });

      mock.timers.tick(11_000);
      let state = manager.toState(room);
      assert.equal(state.playback?.item.videoId, 'pickpickpic');
      assert.equal(state.playback?.djStays, true);
      assert.deepEqual(tracks.playlists.get(b.id)?.map((video) => video.videoId), ['b1bbbbbbbbb', 'b2bbbbbbbbb']);

      mock.timers.tick(11_000); // a
      mock.timers.tick(11_000);
      state = manager.toState(room);
      assert.equal(state.playback?.item.videoId, 'b1bbbbbbbbb'); // back to the playlist
    });

    it('lets the current DJ pick a song for their next turn', () => {
      const { manager, tracks } = setup();
      const [a, b] = ['a', 'b'].map((id) => makeUser(id));
      const room = manager.createRoom('Next', false, a);
      [a, b].forEach((user) => manager.join(room.id, user, `s-${user.id}`));
      tracks.set(a.id, [makeVideo('a1aaaaaaaaa', 10_000)]);
      tracks.set(b.id, [makeVideo('b1bbbbbbbbb', 10_000)]);
      manager.joinWaitlist(room.id, a);
      manager.joinWaitlist(room.id, b);

      // a leaves the rotation but still wants to play one more song.
      manager.leaveWaitlist(room.id, a);
      manager.setNextSong(room.id, a, makeVideo('encoreencor', 10_000));
      let state = manager.toState(room);
      assert.equal(state.playback?.djStays, false);
      assert.equal(state.playback?.djNextSong?.videoId, 'encoreencor');

      mock.timers.tick(11_000);
      state = manager.toState(room);
      assert.equal(state.playback?.djId, 'b');
      assert.deepEqual(state.waitlist, [{ userId: 'a', song: makeVideo('encoreencor', 10_000), stays: false }]);

      mock.timers.tick(11_000);
      assert.equal(manager.toState(room).playback?.item.videoId, 'encoreencor');
      mock.timers.tick(11_000);
      state = manager.toState(room);
      assert.equal(state.playback?.djId, 'b');
      assert.deepEqual(waitlistIds(state), []);
    });

    it('cancels a picked song and validates picks', () => {
      const { manager, tracks } = setup();
      const [a, b, c] = ['a', 'b', 'c'].map((id) => makeUser(id));
      const guest = makeUser('guest', 'guest');
      const room = manager.createRoom('Cancel', false, a);
      [a, b, c, guest].forEach((user) => manager.join(room.id, user, `s-${user.id}`));
      tracks.set(a.id, [makeVideo('a1aaaaaaaaa')]);
      tracks.set(c.id, [makeVideo('c1ccccccccc')]);
      manager.joinWaitlist(room.id, a);

      throwsCode(() => manager.setNextSong(room.id, guest, makeVideo('guestguestg')), 'FORBIDDEN');
      throwsCode(() => manager.setNextSong(room.id, b, makeVideo('toolongtool', 11 * 60_000)), 'LIMIT');
      throwsCode(() => manager.setNextSong(room.id, b, null), 'INVALID'); // nothing to cancel

      // A single-song DJ who cancels is out of the rotation…
      manager.setNextSong(room.id, b, makeVideo('bbbbbbbbbbb'));
      manager.setNextSong(room.id, b, null);
      assert.deepEqual(waitlistIds(manager.toState(room)), []);

      // …a playlist DJ stays and plays from the playlist again.
      manager.joinWaitlist(room.id, c);
      manager.setNextSong(room.id, c, makeVideo('ccccccccccc'));
      manager.setNextSong(room.id, c, null);
      assert.deepEqual(manager.toState(room).waitlist, [{ userId: 'c', song: null, stays: true }]);

      // A single-song DJ can decide to stay – but only with songs in their playlist.
      manager.setNextSong(room.id, b, makeVideo('bbbbbbbbbbb'));
      throwsCode(() => manager.joinWaitlist(room.id, b), 'INVALID');
      tracks.set(b.id, [makeVideo('b1bbbbbbbbb')]);
      manager.joinWaitlist(room.id, b);
      assert.equal(manager.toState(room).waitlist[1].stays, true);
    });

    it('only lets the room owner or the current DJ skip', () => {
      const { manager, tracks, chat } = setup();
      const [owner, dj, other] = ['owner', 'dj', 'other'].map((id) => makeUser(id));
      const room = manager.createRoom('Perms', false, owner);
      [owner, dj, other].forEach((user) => manager.join(room.id, user, `s-${user.id}`));
      tracks.set(dj.id, [makeVideo('aaaaaaaaaaa'), makeVideo('bbbbbbbbbbb')]);
      manager.joinWaitlist(room.id, dj);

      throwsCode(() => manager.skip(room.id, other), 'FORBIDDEN');
      manager.skip(room.id, dj);
      assert.equal(manager.toState(room).playback?.item.videoId, 'bbbbbbbbbbb');
      manager.skip(room.id, owner);
      assert.equal(manager.toState(room).playback?.item.videoId, 'aaaaaaaaaaa');
      assert.ok(chat.some((text) => text.startsWith('User owner skipped')));
    });
  });

  describe('voting', () => {
    /** Room with a DJ playing and the given listeners. */
    const votingRoom = (listenerIds: string[]) => {
      const context = setup();
      const dj = makeUser('dj');
      const listeners = listenerIds.map((id) => makeUser(id));
      const room = context.manager.createRoom('Votes', false, dj);
      [dj, ...listeners].forEach((user) => context.manager.join(room.id, user, `s-${user.id}`));
      context.tracks.set(dj.id, [makeVideo('aaaaaaaaaaa'), makeVideo('bbbbbbbbbbb')]);
      context.manager.joinWaitlist(room.id, dj);
      return { ...context, room, dj, listeners };
    };

    it('skips the track when most listeners vote meh', () => {
      const { manager, room, dj, listeners, chat } = votingRoom(['b', 'c']);
      const [b, c] = listeners;

      manager.vote(room.id, b, 'woot');
      manager.vote(room.id, b, 'woot'); // toggles the vote off
      assert.deepEqual(manager.toState(room).playback?.woots, []);

      manager.vote(room.id, b, 'meh');
      assert.equal(manager.toState(room).playback?.item.videoId, 'aaaaaaaaaaa'); // 1 of 3 is not enough

      manager.vote(room.id, c, 'meh');
      const state = manager.toState(room);
      assert.equal(state.playback?.item.videoId, 'bbbbbbbbbbb'); // the DJ's next song
      assert.equal(state.playback?.djId, dj.id);
      assert.deepEqual(state.playback?.mehs, []); // votes reset for the new track
      assert.ok(chat.some((text) => text.includes('skipped by vote')));
    });

    it('counts the DJ as a woot, so one listener cannot skip a song in a room of two', () => {
      const { manager, room, dj, listeners } = votingRoom(['listener']);
      manager.vote(room.id, listeners[0], 'meh');
      assert.equal(manager.toState(room).playback?.item.videoId, 'aaaaaaaaaaa');

      manager.vote(room.id, dj, 'meh'); // the DJ agrees
      assert.equal(manager.toState(room).playback?.item.videoId, 'bbbbbbbbbbb');
    });

    it('lets a lone listener skip a song whose DJ already left', () => {
      const { manager, room, dj, listeners } = votingRoom(['listener']);
      manager.leave(room.id, dj.id, `s-${dj.id}`);
      manager.vote(room.id, listeners[0], 'meh');
      assert.equal(manager.toState(room).playback, null);
    });

    it('does not skip when woots outweigh mehs, but re-checks when listeners leave', () => {
      const { manager, room, dj, listeners } = votingRoom(['b', 'c', 'd']);
      const [b, c, d] = listeners;
      manager.vote(room.id, dj, 'woot');
      manager.vote(room.id, b, 'woot');
      manager.vote(room.id, c, 'meh');
      manager.vote(room.id, d, 'meh');
      assert.equal(manager.toState(room).playback?.item.videoId, 'aaaaaaaaaaa'); // 2 mehs vs 2 woots

      manager.leave(room.id, b.id, 's-b'); // b's woot disappears: 2 mehs of 3 listeners, more than woots
      assert.equal(manager.toState(room).playback?.item.videoId, 'bbbbbbbbbbb');
    });

    it('skips a video that most listeners cannot play', () => {
      const { manager, room, dj, listeners, chat } = votingRoom(['b']);
      const itemId = manager.toState(room).playback?.item.id as string;

      manager.reportPlaybackError(room.id, dj, itemId);
      assert.equal(manager.toState(room).playback?.item.id, itemId);
      manager.reportPlaybackError(room.id, listeners[0], 'some-other-item'); // stale report is ignored
      assert.equal(manager.toState(room).playback?.item.id, itemId);
      manager.reportPlaybackError(room.id, listeners[0], itemId);
      assert.equal(manager.toState(room).playback?.item.videoId, 'bbbbbbbbbbb');
      assert.ok(chat.some((text) => text.includes('cannot be played')));
    });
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
