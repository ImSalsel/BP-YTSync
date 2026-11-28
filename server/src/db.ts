import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export type Db = Database.Database;

/**
 * Schema migrations, applied in order. The index + 1 is stored in `PRAGMA user_version`,
 * so a new migration is simply appended to the list (never edit an applied one).
 */
const MIGRATIONS: string[] = [
  // 1 – users and their playlists
  `
  CREATE TABLE users (
    id                 TEXT PRIMARY KEY,
    name               TEXT NOT NULL,
    avatar             TEXT,
    active_playlist_id TEXT REFERENCES playlists(id) ON DELETE SET NULL,
    created_at         INTEGER NOT NULL,
    updated_at         INTEGER NOT NULL
  );

  CREATE TABLE playlists (
    id         TEXT PRIMARY KEY,
    owner_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX playlists_owner ON playlists(owner_id);

  CREATE TABLE playlist_items (
    id          TEXT PRIMARY KEY,
    playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
    position    INTEGER NOT NULL,
    video_id    TEXT NOT NULL,
    title       TEXT NOT NULL,
    channel     TEXT NOT NULL,
    thumbnail   TEXT NOT NULL,
    duration_ms INTEGER NOT NULL,
    added_at    INTEGER NOT NULL,
    UNIQUE (playlist_id, video_id)
  );
  CREATE INDEX playlist_items_order ON playlist_items(playlist_id, position);
  `,
];

export const openDatabase = (file: string): Db => {
  if (file !== ':memory:') {
    fs.mkdirSync(path.dirname(file), { recursive: true });
  }
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  migrate(db);
  return db;
};

const migrate = (db: Db): void => {
  const version = db.pragma('user_version', { simple: true }) as number;
  for (let next = version; next < MIGRATIONS.length; next++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[next]);
      db.pragma(`user_version = ${next + 1}`);
    })();
  }
};
