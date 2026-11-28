import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { openDatabase } from './db.js';
import { PlaylistStore } from './playlists.js';
import { AppError, type ErrorCode, type User, type VideoInfo } from './types.js';

const google = (id: string): User => ({ id: `google:${id}`, name: id, avatar: null, provider: 'google' });
const video = (videoId: string, durationMs = 60_000): VideoInfo => ({
  videoId,
  title: `Video ${videoId}`,
  channel: 'Channel',
  thumbnail: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
  durationMs,
});

const LIMITS = { maxPlaylists: 2, maxItems: 3, maxVideoDurationMs: 10 * 60_000 };
const createStore = () => new PlaylistStore(openDatabase(':memory:'), LIMITS);

const throwsCode = (fn: () => unknown, code: ErrorCode) =>
  assert.throws(fn, (error: unknown) => error instanceof AppError && error.code === code);

const order = (store: PlaylistStore, user: User, playlistId: string) =>
  store.get(user.id, playlistId).items.map((item) => item.videoId);

describe('PlaylistStore', () => {
  it('only lets Google users own playlists', () => {
    const store = createStore();
    const guest: User = { id: 'guest:1', name: 'Guest', avatar: null, provider: 'guest' };
    throwsCode(() => store.create(guest, 'Mine'), 'FORBIDDEN');
  });

  it('creates playlists, makes the first one active and summarises them', () => {
    const store = createStore();
    const alice = google('alice');

    const first = store.create(alice, '  Chill  ');
    const second = store.create(alice, 'Party');
    assert.equal(first.name, 'Chill');
    assert.equal(first.isActive, true);
    assert.equal(second.isActive, false);
    throwsCode(() => store.create(alice, 'Third'), 'LIMIT');
    throwsCode(() => store.create(alice, '   '), 'INVALID');

    store.addItem(alice.id, second.id, video('aaaaaaaaaaa', 60_000));
    store.addItem(alice.id, second.id, video('bbbbbbbbbbb', 30_000));
    store.activate(alice.id, second.id);

    assert.deepEqual(
      store.list(alice.id).map(({ name, isActive, itemCount, durationMs }) => [name, isActive, itemCount, durationMs]),
      [
        ['Chill', false, 0, 0],
        ['Party', true, 2, 90_000],
      ]
    );
    assert.equal(store.rename(alice.id, second.id, 'Party hard').name, 'Party hard');
  });

  it('keeps playlists private to their owner', () => {
    const store = createStore();
    const alice = google('alice');
    const bob = google('bob');
    const playlist = store.create(alice, 'Secret');

    throwsCode(() => store.get(bob.id, playlist.id), 'NOT_FOUND');
    throwsCode(() => store.addItem(bob.id, playlist.id, video('aaaaaaaaaaa')), 'NOT_FOUND');
    throwsCode(() => store.delete(bob.id, playlist.id), 'NOT_FOUND');
    assert.deepEqual(store.list(bob.id), []);
  });

  it('validates added songs and supports adding to the top', () => {
    const store = createStore();
    const alice = google('alice');
    const playlist = store.create(alice, 'Mix');

    store.addItem(alice.id, playlist.id, video('aaaaaaaaaaa'));
    throwsCode(() => store.addItem(alice.id, playlist.id, video('aaaaaaaaaaa')), 'INVALID'); // duplicate
    throwsCode(() => store.addItem(alice.id, playlist.id, video('livelivelive', 0)), 'INVALID');
    throwsCode(() => store.addItem(alice.id, playlist.id, video('longlonglon', 11 * 60_000)), 'LIMIT');
    store.addItem(alice.id, playlist.id, video('bbbbbbbbbbb'));
    store.addItem(alice.id, playlist.id, video('ccccccccccc'), true);
    assert.deepEqual(order(store, alice, playlist.id), ['ccccccccccc', 'aaaaaaaaaaa', 'bbbbbbbbbbb']);
    throwsCode(() => store.addItem(alice.id, playlist.id, video('ddddddddddd')), 'LIMIT'); // max 3 items
  });

  it('reorders, removes and shuffles songs', () => {
    const store = createStore();
    const alice = google('alice');
    const playlist = store.create(alice, 'Order');
    const [a, , c] = ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc'].map((id) => store.addItem(alice.id, playlist.id, video(id)));

    store.moveItem(alice.id, playlist.id, c.id, 0);
    assert.deepEqual(order(store, alice, playlist.id), ['ccccccccccc', 'aaaaaaaaaaa', 'bbbbbbbbbbb']);
    store.moveItem(alice.id, playlist.id, c.id, 99); // clamped to the end
    assert.deepEqual(order(store, alice, playlist.id), ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc']);

    store.removeItem(alice.id, playlist.id, a.id);
    assert.deepEqual(order(store, alice, playlist.id), ['bbbbbbbbbbb', 'ccccccccccc']);
    throwsCode(() => store.removeItem(alice.id, playlist.id, a.id), 'NOT_FOUND');

    store.shuffle(alice.id, playlist.id);
    assert.deepEqual(order(store, alice, playlist.id).sort(), ['bbbbbbbbbbb', 'ccccccccccc']);
  });

  it('feeds the DJ rotation from the active playlist and cycles it', () => {
    const store = createStore();
    const alice = google('alice');
    assert.equal(store.hasTracks(alice.id), false);
    assert.equal(store.takeNextTrack(alice.id), null);

    const playlist = store.create(alice, 'Rotation');
    assert.equal(store.hasTracks(alice.id), false);
    ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc'].forEach((id) => store.addItem(alice.id, playlist.id, video(id)));
    assert.equal(store.hasTracks(alice.id), true);

    assert.equal(store.takeNextTrack(alice.id)?.videoId, 'aaaaaaaaaaa');
    assert.deepEqual(order(store, alice, playlist.id), ['bbbbbbbbbbb', 'ccccccccccc', 'aaaaaaaaaaa']);
    assert.equal(store.list(alice.id)[0].nextTitle, 'Video bbbbbbbbbbb');
    assert.equal(store.takeNextTrack(alice.id)?.videoId, 'bbbbbbbbbbb');
  });

  it('moves the active flag when the active playlist is deleted', () => {
    const store = createStore();
    const alice = google('alice');
    const first = store.create(alice, 'First');
    const second = store.create(alice, 'Second');

    store.delete(alice.id, first.id);
    assert.equal(store.activePlaylistId(alice.id), second.id);
    store.delete(alice.id, second.id);
    assert.equal(store.activePlaylistId(alice.id), null);
    assert.deepEqual(store.list(alice.id), []);
  });

  it('persists data in the database file across restarts', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ytsync-test-'));
    const file = path.join(dir, 'nested', 'test.db');
    try {
      const alice = google('alice');
      const db = openDatabase(file);
      const first = new PlaylistStore(db, LIMITS);
      const playlist = first.create(alice, 'Saved');
      first.addItem(alice.id, playlist.id, video('aaaaaaaaaaa'));
      db.close();

      const reopenedDb = openDatabase(file); // migrations must not run twice
      const reopened = new PlaylistStore(reopenedDb, LIMITS);
      assert.deepEqual(order(reopened, alice, playlist.id), ['aaaaaaaaaaa']);
      assert.equal(reopened.activePlaylistId(alice.id), playlist.id);
      reopenedDb.close();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
