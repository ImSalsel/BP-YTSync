import { randomInt, randomUUID } from 'node:crypto';
import { cleanText, requireLabel, slugify } from './text.js';
import {
  AppError,
  type ChatMessageDTO,
  type QueueItem,
  type RoomStateDTO,
  type RoomSummaryDTO,
  type RoomUserDTO,
  type User,
  type VideoInfo,
  type Vote,
} from './types.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
const CODE_LENGTH = 6;
const CHAT_HISTORY = 100;
const CHAT_MAX_LENGTH = 300;

/** Callbacks used to push changes to connected clients. */
export interface RoomEvents {
  roomChanged(room: Room): void;
  lobbyChanged(): void;
  chatMessage(roomId: string, message: ChatMessageDTO): void;
}

export interface RoomManagerOptions {
  idleTtlMs: number;
  maxQueueLength: number;
  maxQueuedPerUser: number;
  maxVideoDurationMs: number;
  maxRooms: number;
  maxRoomsPerUser: number;
  /** Extra time after a track's duration before switching, so slower clients can finish it. */
  endGraceMs?: number;
  /** Share of present users whose "meh" votes skip the current track. */
  skipRatio?: number;
  now?: () => number;
}

interface Member {
  user: User;
  /** A user can have the room open in several tabs. */
  sockets: Set<string>;
}

interface Playback {
  item: QueueItem;
  startedAt: number;
  woots: Set<string>;
  mehs: Set<string>;
  /** Users whose player reported that the video cannot be played. */
  failedFor: Set<string>;
}

export interface Room {
  id: string;
  name: string;
  isPrivate: boolean;
  code: string | null;
  ownerId: string | null;
  permanent: boolean;
  createdAt: number;
  queue: QueueItem[];
  playback: Playback | null;
  members: Map<string, Member>;
  /** Users that already proved they know the code of a private room. */
  allowedUsers: Set<string>;
  chat: ChatMessageDTO[];
  advanceTimer: NodeJS.Timeout | null;
  idleTimer: NodeJS.Timeout | null;
}

const toUserDTO = (user: User): RoomUserDTO => ({ id: user.id, name: user.name, avatar: user.avatar });

const generateCode = (): string =>
  Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');

/**
 * In-memory state of all rooms. The server is the single source of truth:
 * it decides what plays and when (`startedAt`), clients only follow it.
 */
export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private readonly endGraceMs: number;
  private readonly skipRatio: number;
  private readonly now: () => number;

  constructor(
    private readonly options: RoomManagerOptions,
    private readonly events: RoomEvents
  ) {
    this.endGraceMs = options.endGraceMs ?? 1500;
    this.skipRatio = options.skipRatio ?? 0.5;
    this.now = options.now ?? Date.now;
  }

  // ---------------------------------------------------------------- rooms

  createRoom(rawName: unknown, isPrivate: boolean, owner: User | null, permanent = false): Room {
    const name = requireLabel(rawName, 'Room name', 2, 32);

    if (!permanent) {
      if (this.rooms.size >= this.options.maxRooms) {
        throw new AppError('LIMIT', 'There are too many rooms right now, try again later.');
      }
      const owned = owner ? [...this.rooms.values()].filter((room) => room.ownerId === owner.id).length : 0;
      if (owned >= this.options.maxRoomsPerUser) {
        throw new AppError('LIMIT', `You can own at most ${this.options.maxRoomsPerUser} rooms at a time.`);
      }
    }

    const lowerName = name.toLocaleLowerCase();
    if ([...this.rooms.values()].some((room) => room.name.toLocaleLowerCase() === lowerName)) {
      throw new AppError('INVALID', 'A room with this name already exists.');
    }

    const room: Room = {
      id: this.uniqueSlug(name),
      name,
      isPrivate,
      code: isPrivate ? generateCode() : null,
      ownerId: owner?.id ?? null,
      permanent,
      createdAt: this.now(),
      queue: [],
      playback: null,
      members: new Map(),
      allowedUsers: new Set(owner ? [owner.id] : []),
      chat: [],
      advanceTimer: null,
      idleTimer: null,
    };
    this.rooms.set(room.id, room);
    // Nobody is inside yet – the room disappears if its creator never shows up.
    this.scheduleIdleCleanup(room);
    this.events.lobbyChanged();
    return room;
  }

  getRoom(roomId: string): Room {
    const room = this.rooms.get(roomId);
    if (!room) {
      throw new AppError('NOT_FOUND', 'This room does not exist (anymore).');
    }
    return room;
  }

  listRooms(): RoomSummaryDTO[] {
    return [...this.rooms.values()]
      .map((room) => this.toSummary(room))
      .sort((a, b) => b.userCount - a.userCount || a.name.localeCompare(b.name));
  }

  // ----------------------------------------------------------- membership

  join(roomId: string, user: User, socketId: string, code?: string | null): Room {
    const room = this.getRoom(roomId);

    if (room.isPrivate && !room.allowedUsers.has(user.id)) {
      const normalized = (code ?? '').trim().toUpperCase();
      if (!normalized) {
        throw new AppError('CODE_REQUIRED', 'This room is private. Enter its code to join.');
      }
      if (normalized !== room.code) {
        throw new AppError('BAD_CODE', 'Incorrect room code.');
      }
      room.allowedUsers.add(user.id);
    }

    const member = room.members.get(user.id);
    if (member) {
      member.user = user;
      member.sockets.add(socketId);
    } else {
      room.members.set(user.id, { user, sockets: new Set([socketId]) });
    }

    this.cancelIdleCleanup(room);
    this.events.roomChanged(room);
    this.events.lobbyChanged();
    return room;
  }

  leave(roomId: string, userId: string, socketId: string): void {
    const room = this.rooms.get(roomId);
    const member = room?.members.get(userId);
    if (!room || !member || !member.sockets.delete(socketId)) return;
    if (member.sockets.size > 0) return; // still connected from another tab

    room.members.delete(userId);
    room.playback?.woots.delete(userId);
    room.playback?.mehs.delete(userId);
    room.playback?.failedFor.delete(userId);

    if (room.members.size === 0) {
      this.scheduleIdleCleanup(room);
    }
    // Fewer listeners can mean the remaining votes are now enough to skip.
    if (!this.evaluateSkip(room)) {
      this.events.roomChanged(room);
    }
    this.events.lobbyChanged();
  }

  isMember(roomId: string, userId: string): boolean {
    return this.rooms.get(roomId)?.members.has(userId) ?? false;
  }

  // ---------------------------------------------------------------- queue

  addToQueue(roomId: string, user: User, video: VideoInfo): QueueItem {
    const room = this.requireMember(roomId, user.id);
    const { maxVideoDurationMs, maxQueueLength, maxQueuedPerUser } = this.options;

    if (video.durationMs <= 0) {
      throw new AppError('INVALID', 'Live streams and videos without a duration cannot be played.');
    }
    if (video.durationMs > maxVideoDurationMs) {
      throw new AppError('LIMIT', `Videos can be at most ${Math.round(maxVideoDurationMs / 60_000)} minutes long.`);
    }
    if (room.queue.length >= maxQueueLength) {
      throw new AppError('LIMIT', 'The queue is full.');
    }
    if (room.queue.filter((item) => item.addedBy.id === user.id).length >= maxQueuedPerUser) {
      throw new AppError('LIMIT', `You can have at most ${maxQueuedPerUser} songs in the queue.`);
    }
    if (room.playback?.item.videoId === video.videoId) {
      throw new AppError('INVALID', 'This video is playing right now.');
    }
    if (room.queue.some((item) => item.videoId === video.videoId)) {
      throw new AppError('INVALID', 'This video is already in the queue.');
    }

    const item: QueueItem = {
      id: randomUUID(),
      videoId: video.videoId,
      title: video.title,
      channel: video.channel,
      thumbnail: video.thumbnail,
      durationMs: video.durationMs,
      addedBy: { id: user.id, name: user.name },
      addedAt: this.now(),
    };

    if (room.playback) {
      room.queue.push(item);
      this.events.roomChanged(room);
    } else {
      this.startPlayback(room, item);
      this.events.roomChanged(room);
      this.events.lobbyChanged();
    }
    return item;
  }

  removeFromQueue(roomId: string, user: User, itemId: string): void {
    const room = this.requireMember(roomId, user.id);
    const index = room.queue.findIndex((item) => item.id === itemId);
    if (index === -1) {
      throw new AppError('NOT_FOUND', 'This song is no longer in the queue.');
    }
    if (!this.isOwner(room, user.id) && room.queue[index].addedBy.id !== user.id) {
      throw new AppError('FORBIDDEN', 'Only the room owner or the person who added the song can remove it.');
    }
    room.queue.splice(index, 1);
    this.events.roomChanged(room);
  }

  // ------------------------------------------------------------- playback

  skip(roomId: string, user: User): void {
    const room = this.requireMember(roomId, user.id);
    const playback = room.playback;
    if (!playback) {
      throw new AppError('INVALID', 'Nothing is playing.');
    }
    if (!this.isOwner(room, user.id) && playback.item.addedBy.id !== user.id) {
      throw new AppError('FORBIDDEN', 'Only the room owner or the current DJ can skip.');
    }
    this.postSystemMessage(room, `${user.name} skipped "${playback.item.title}".`);
    this.advance(room);
  }

  /** Woot/meh for the current track. Voting the same way again removes the vote. */
  vote(roomId: string, user: User, vote: Vote): void {
    const room = this.requireMember(roomId, user.id);
    const playback = room.playback;
    if (!playback) {
      throw new AppError('INVALID', 'Nothing is playing.');
    }
    const [same, other] = vote === 'woot' ? [playback.woots, playback.mehs] : [playback.mehs, playback.woots];
    other.delete(user.id);
    if (same.has(user.id)) {
      same.delete(user.id);
    } else {
      same.add(user.id);
    }
    if (!this.evaluateSkip(room)) {
      this.events.roomChanged(room);
    }
  }

  /** A client could not play the current video (removed, embedding disabled, region lock, …). */
  reportPlaybackError(roomId: string, user: User, itemId: string): void {
    const room = this.requireMember(roomId, user.id);
    if (room.playback?.item.id !== itemId) return;
    room.playback.failedFor.add(user.id);
    this.evaluateSkip(room);
  }

  // ----------------------------------------------------------------- chat

  sendChat(roomId: string, user: User, rawText: unknown): ChatMessageDTO {
    const room = this.requireMember(roomId, user.id);
    const text = typeof rawText === 'string' ? cleanText(rawText) : '';
    if (!text) {
      throw new AppError('INVALID', 'The message is empty.');
    }
    if ([...text].length > CHAT_MAX_LENGTH) {
      throw new AppError('INVALID', `Messages can be at most ${CHAT_MAX_LENGTH} characters long.`);
    }
    return this.pushChat(room, { id: randomUUID(), user: toUserDTO(user), text, sentAt: this.now() });
  }

  chatHistory(room: Room, limit = 50): ChatMessageDTO[] {
    return room.chat.slice(-limit);
  }

  // ------------------------------------------------------------------ DTOs

  toState(room: Room): RoomStateDTO {
    const { playback } = room;
    return {
      id: room.id,
      name: room.name,
      isPrivate: room.isPrivate,
      ownerId: room.ownerId,
      users: [...room.members.values()].map((member) => toUserDTO(member.user)),
      queue: room.queue,
      playback: playback
        ? {
            item: playback.item,
            startedAt: playback.startedAt,
            woots: [...playback.woots],
            mehs: [...playback.mehs],
          }
        : null,
      serverTime: this.now(),
    };
  }

  toSummary(room: Room): RoomSummaryDTO {
    return {
      id: room.id,
      name: room.name,
      isPrivate: room.isPrivate,
      userCount: room.members.size,
      nowPlaying: room.playback
        ? { title: room.playback.item.title, thumbnail: room.playback.item.thumbnail }
        : null,
    };
  }

  /** Stops all timers (used on shutdown and in tests). */
  shutdown(): void {
    for (const room of this.rooms.values()) {
      if (room.advanceTimer) clearTimeout(room.advanceTimer);
      if (room.idleTimer) clearTimeout(room.idleTimer);
      room.advanceTimer = null;
      room.idleTimer = null;
    }
  }

  // ------------------------------------------------------------ internals

  private requireMember(roomId: string, userId: string): Room {
    const room = this.getRoom(roomId);
    if (!room.members.has(userId)) {
      throw new AppError('FORBIDDEN', 'Join the room first.');
    }
    return room;
  }

  private isOwner(room: Room, userId: string): boolean {
    return room.ownerId !== null && room.ownerId === userId;
  }

  private startPlayback(room: Room, item: QueueItem): void {
    if (room.advanceTimer) clearTimeout(room.advanceTimer);
    room.playback = {
      item,
      startedAt: this.now(),
      woots: new Set(),
      mehs: new Set(),
      failedFor: new Set(),
    };
    room.advanceTimer = setTimeout(() => this.advance(room), item.durationMs + this.endGraceMs);
    room.advanceTimer.unref?.();
  }

  /** Moves to the next queued track (or silence). */
  private advance(room: Room): void {
    if (room.advanceTimer) clearTimeout(room.advanceTimer);
    room.advanceTimer = null;
    if (this.rooms.get(room.id) !== room) return; // room was deleted meanwhile

    const next = room.queue.shift();
    if (next) {
      this.startPlayback(room, next);
    } else {
      room.playback = null;
    }
    this.events.roomChanged(room);
    this.events.lobbyChanged();
  }

  /** Skips the current track if enough present users cannot play it or voted meh. */
  private evaluateSkip(room: Room): boolean {
    const playback = room.playback;
    const present = room.members.size;
    if (!playback || present === 0) return false;

    if (playback.failedFor.size * 2 > present) {
      this.postSystemMessage(room, `"${playback.item.title}" cannot be played here, skipping.`);
      this.advance(room);
      return true;
    }

    // The DJ supports their own track unless they say otherwise, so a single listener
    // cannot skip somebody else's song in a room of two.
    const djId = playback.item.addedBy.id;
    const djBacksTrack = room.members.has(djId) && !playback.mehs.has(djId) && !playback.woots.has(djId);
    const woots = playback.woots.size + (djBacksTrack ? 1 : 0);
    const needed = Math.max(1, Math.ceil(present * this.skipRatio));
    if (playback.mehs.size >= needed && playback.mehs.size > woots) {
      this.postSystemMessage(room, `"${playback.item.title}" was skipped by vote.`);
      this.advance(room);
      return true;
    }
    return false;
  }

  private scheduleIdleCleanup(room: Room): void {
    if (room.permanent || room.idleTimer) return;
    room.idleTimer = setTimeout(() => {
      room.idleTimer = null;
      if (room.members.size === 0) this.deleteRoom(room);
    }, this.options.idleTtlMs);
    room.idleTimer.unref?.();
  }

  private cancelIdleCleanup(room: Room): void {
    if (room.idleTimer) clearTimeout(room.idleTimer);
    room.idleTimer = null;
  }

  private deleteRoom(room: Room): void {
    if (room.advanceTimer) clearTimeout(room.advanceTimer);
    if (room.idleTimer) clearTimeout(room.idleTimer);
    this.rooms.delete(room.id);
    this.events.lobbyChanged();
  }

  private uniqueSlug(name: string): string {
    const base = slugify(name);
    let slug = base;
    for (let n = 2; this.rooms.has(slug); n++) {
      slug = `${base}-${n}`;
    }
    return slug;
  }

  private postSystemMessage(room: Room, text: string): void {
    this.pushChat(room, { id: randomUUID(), user: null, text, sentAt: this.now() });
  }

  private pushChat(room: Room, message: ChatMessageDTO): ChatMessageDTO {
    room.chat.push(message);
    if (room.chat.length > CHAT_HISTORY) {
      room.chat.splice(0, room.chat.length - CHAT_HISTORY);
    }
    this.events.chatMessage(room.id, message);
    return message;
  }
}
