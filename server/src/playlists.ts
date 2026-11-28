import { randomInt, randomUUID } from 'node:crypto';
import type { Db } from './db.js';
import { requireLabel } from './text.js';
import {
  AppError,
  type PlaylistDTO,
  type PlaylistItemDTO,
  type PlaylistSummaryDTO,
  type User,
  type VideoInfo,
} from './types.js';

export interface PlaylistLimits {
  maxPlaylists: number;
  maxItems: number;
  maxVideoDurationMs: number;
}

interface ItemRow {
  id: string;
  video_id: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration_ms: number;
}

interface SummaryRow {
  id: string;
  name: string;
  is_active: number | null;
  item_count: number;
  duration_ms: number;
  next_title: string | null;
}

const toItem = (row: ItemRow): PlaylistItemDTO => ({
  id: row.id,
  videoId: row.video_id,
  title: row.title,
  channel: row.channel,
  thumbnail: row.thumbnail,
  durationMs: row.duration_ms,
});

/**
 * Personal playlists stored in SQLite. Only users signed in with Google have a stable
 * identity, so only they can own playlists (and therefore DJ).
 * Items are kept with compact positions 0..n-1.
 */
export class PlaylistStore {
  constructor(
    private readonly db: Db,
    private readonly limits: PlaylistLimits,
    private readonly now: () => number = Date.now
  ) {}

  /** Stores or refreshes the profile of a Google user. */
  upsertUser(user: User): void {
    this.requireGoogle(user);
    this.db
      .prepare(
        `INSERT INTO users (id, name, avatar, created_at, updated_at)
         VALUES (@id, @name, @avatar, @now, @now)
         ON CONFLICT (id) DO UPDATE SET name = excluded.name, avatar = excluded.avatar, updated_at = excluded.updated_at`
      )
      .run({ id: user.id, name: user.name, avatar: user.avatar, now: this.now() });
  }

  list(userId: string): PlaylistSummaryDTO[] {
    const rows = this.db
      .prepare(
        `SELECT p.id, p.name, u.active_playlist_id = p.id AS is_active,
                COUNT(i.id) AS item_count, COALESCE(SUM(i.duration_ms), 0) AS duration_ms,
                (SELECT title FROM playlist_items WHERE playlist_id = p.id ORDER BY position, rowid LIMIT 1) AS next_title
           FROM playlists p
           JOIN users u ON u.id = p.owner_id
           LEFT JOIN playlist_items i ON i.playlist_id = p.id
          WHERE p.owner_id = ?
          GROUP BY p.id
          ORDER BY p.created_at, p.rowid`
      )
      .all(userId) as SummaryRow[];
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      isActive: row.is_active === 1,
      itemCount: row.item_count,
      durationMs: row.duration_ms,
      nextTitle: row.next_title,
    }));
  }

  get(userId: string, playlistId: string): PlaylistDTO {
    const playlist = this.requireOwned(userId, playlistId);
    return {
      id: playlist.id,
      name: playlist.name,
      isActive: this.activePlaylistId(userId) === playlist.id,
      items: this.items(playlist.id).map(toItem),
    };
  }

  create(user: User, rawName: unknown): PlaylistDTO {
    const name = requireLabel(rawName, 'Playlist name', 1, 40);
    this.upsertUser(user);
    const count = (this.db.prepare('SELECT COUNT(*) AS n FROM playlists WHERE owner_id = ?').get(user.id) as { n: number }).n;
    if (count >= this.limits.maxPlaylists) {
      throw new AppError('LIMIT', `You can have at most ${this.limits.maxPlaylists} playlists.`);
    }

    const id = randomUUID();
    const now = this.now();
    this.db.transaction(() => {
      this.db
        .prepare('INSERT INTO playlists (id, owner_id, name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
        .run(id, user.id, name, now, now);
      // The first playlist becomes the active one automatically.
      this.db.prepare('UPDATE users SET active_playlist_id = ? WHERE id = ? AND active_playlist_id IS NULL').run(id, user.id);
    })();
    return this.get(user.id, id);
  }

  rename(userId: string, playlistId: string, rawName: unknown): PlaylistDTO {
    this.requireOwned(userId, playlistId);
    const name = requireLabel(rawName, 'Playlist name', 1, 40);
    this.db.prepare('UPDATE playlists SET name = ?, updated_at = ? WHERE id = ?').run(name, this.now(), playlistId);
    return this.get(userId, playlistId);
  }

  delete(userId: string, playlistId: string): void {
    this.requireOwned(userId, playlistId);
    this.db.transaction(() => {
      const wasActive = this.activePlaylistId(userId) === playlistId;
      this.db.prepare('DELETE FROM playlists WHERE id = ?').run(playlistId);
      if (wasActive) {
        // Fall back to the oldest remaining playlist (or none).
        const next = this.db
          .prepare('SELECT id FROM playlists WHERE owner_id = ? ORDER BY created_at, rowid LIMIT 1')
          .get(userId) as { id: string } | undefined;
        this.db.prepare('UPDATE users SET active_playlist_id = ? WHERE id = ?').run(next?.id ?? null, userId);
      }
    })();
  }

  /** The active playlist is the one the DJ rotation plays from. */
  activate(userId: string, playlistId: string): void {
    this.requireOwned(userId, playlistId);
    this.db.prepare('UPDATE users SET active_playlist_id = ?, updated_at = ? WHERE id = ?').run(playlistId, this.now(), userId);
  }

  addItem(userId: string, playlistId: string, video: VideoInfo, toTop = false): PlaylistItemDTO {
    this.requireOwned(userId, playlistId);
    const { maxItems, maxVideoDurationMs } = this.limits;

    if (video.durationMs <= 0) {
      throw new AppError('INVALID', 'Live streams and videos without a duration cannot be played.');
    }
    if (video.durationMs > maxVideoDurationMs) {
      throw new AppError('LIMIT', `Videos can be at most ${Math.round(maxVideoDurationMs / 60_000)} minutes long.`);
    }
    const ids = this.itemIds(playlistId);
    if (ids.length >= maxItems) {
      throw new AppError('LIMIT', `A playlist can have at most ${maxItems} songs.`);
    }
    const exists = this.db
      .prepare('SELECT 1 FROM playlist_items WHERE playlist_id = ? AND video_id = ?')
      .get(playlistId, video.videoId);
    if (exists) {
      throw new AppError('INVALID', 'This song is already in the playlist.');
    }

    const item: PlaylistItemDTO = {
      id: randomUUID(),
      videoId: video.videoId,
      title: video.title,
      channel: video.channel,
      thumbnail: video.thumbnail,
      durationMs: video.durationMs,
    };
    this.db.transaction(() => {
      this.db
        .prepare(
          `INSERT INTO playlist_items (id, playlist_id, position, video_id, title, channel, thumbnail, duration_ms, added_at)
           VALUES (@id, @playlistId, @position, @videoId, @title, @channel, @thumbnail, @durationMs, @now)`
        )
        .run({ ...item, playlistId, position: ids.length, now: this.now() });
      if (toTop) this.writeOrder([item.id, ...ids]);
      this.touch(playlistId);
    })();
    return item;
  }

  removeItem(userId: string, playlistId: string, itemId: string): void {
    this.requireOwned(userId, playlistId);
    const ids = this.itemIds(playlistId);
    if (!ids.includes(itemId)) {
      throw new AppError('NOT_FOUND', 'This song is no longer in the playlist.');
    }
    this.db.transaction(() => {
      this.db.prepare('DELETE FROM playlist_items WHERE id = ?').run(itemId);
      this.writeOrder(ids.filter((id) => id !== itemId));
      this.touch(playlistId);
    })();
  }

  moveItem(userId: string, playlistId: string, itemId: string, toIndex: number): void {
    this.requireOwned(userId, playlistId);
    const ids = this.itemIds(playlistId);
    const from = ids.indexOf(itemId);
    if (from === -1) {
      throw new AppError('NOT_FOUND', 'This song is no longer in the playlist.');
    }
    if (!Number.isInteger(toIndex)) {
      throw new AppError('INVALID', 'Invalid position.');
    }
    const target = Math.min(Math.max(toIndex, 0), ids.length - 1);
    ids.splice(from, 1);
    ids.splice(target, 0, itemId);
    this.db.transaction(() => {
      this.writeOrder(ids);
      this.touch(playlistId);
    })();
  }

  shuffle(userId: string, playlistId: string): void {
    this.requireOwned(userId, playlistId);
    const ids = this.itemIds(playlistId);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    this.db.transaction(() => {
      this.writeOrder(ids);
      this.touch(playlistId);
    })();
  }

  /** Whether the user could DJ right now (has a song in the active playlist). */
  hasTracks(userId: string): boolean {
    const active = this.activePlaylistId(userId);
    return active !== null && this.itemIds(active).length > 0;
  }

  /**
   * DJ rotation: returns the first song of the user's active playlist and moves it
   * to the end, so the playlist cycles like in plug.dj.
   */
  takeNextTrack(userId: string): VideoInfo | null {
    const active = this.activePlaylistId(userId);
    if (!active) return null;
    return this.db.transaction((): VideoInfo | null => {
      const rows = this.items(active);
      if (rows.length === 0) return null;
      const [first, ...rest] = rows;
      this.writeOrder([...rest.map((row) => row.id), first.id]);
      return {
        videoId: first.video_id,
        title: first.title,
        channel: first.channel,
        thumbnail: first.thumbnail,
        durationMs: first.duration_ms,
      };
    })();
  }

  activePlaylistId(userId: string): string | null {
    const row = this.db.prepare('SELECT active_playlist_id AS id FROM users WHERE id = ?').get(userId) as
      | { id: string | null }
      | undefined;
    return row?.id ?? null;
  }

  // ------------------------------------------------------------ internals

  private requireGoogle(user: User): void {
    if (user.provider !== 'google') {
      throw new AppError('FORBIDDEN', 'Sign in with Google to create playlists and DJ.');
    }
  }

  private requireOwned(userId: string, playlistId: string): { id: string; name: string } {
    const playlist = this.db
      .prepare('SELECT id, name FROM playlists WHERE id = ? AND owner_id = ?')
      .get(playlistId, userId) as { id: string; name: string } | undefined;
    if (!playlist) {
      throw new AppError('NOT_FOUND', 'Playlist not found.');
    }
    return playlist;
  }

  private items(playlistId: string): ItemRow[] {
    return this.db
      .prepare(
        `SELECT id, video_id, title, channel, thumbnail, duration_ms
           FROM playlist_items WHERE playlist_id = ? ORDER BY position, rowid`
      )
      .all(playlistId) as ItemRow[];
  }

  private itemIds(playlistId: string): string[] {
    return this.items(playlistId).map((row) => row.id);
  }

  /** Rewrites positions 0..n-1 in the given order (call inside a transaction). */
  private writeOrder(ids: string[]): void {
    const update = this.db.prepare('UPDATE playlist_items SET position = ? WHERE id = ?');
    ids.forEach((id, position) => update.run(position, id));
  }

  private touch(playlistId: string): void {
    this.db.prepare('UPDATE playlists SET updated_at = ? WHERE id = ?').run(this.now(), playlistId);
  }
}
