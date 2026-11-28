import { randomInt, randomUUID } from 'node:crypto';
import { cleanText, requireLabel, slugify } from './text.js';
import {
  AppError,
  type ChatMessageDTO,
  type RoomStateDTO,
  type RoomSummaryDTO,
  type TrackItem,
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

/** Where DJs' songs come from (their active playlist). */
export interface TrackSource {
  /** True if the user has at least one song in their active playlist. */
  hasTracks(userId: string): boolean;
  /** Takes the user's next song (and rotates it to the end of the playlist). */
  nextTrack(userId: string): VideoInfo | null;
}

export interface RoomManagerOptions {
  idleTtlMs: number;
  maxVideoDurationMs: number;
  maxWaitlist: number;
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

/** What a DJ plays on their next turn and whether they stay in the rotation afterwards. */
interface Turn {
  /** A song picked just for this turn; otherwise the next song of the active playlist plays. */
  song: VideoInfo | null;
  /** Back to the end of the waitlist after the turn. `false` = a single song, then the DJ leaves. */
  stays: boolean;
}

interface WaitlistEntry extends Turn {
  userId: string;
}

interface Playback {
  item: TrackItem;
  startedAt: number;
  djId: string;
  /** The DJ's next turn: they go back to the waitlist when they stay or picked another song. */
  next: Turn;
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
  /** DJs waiting for their turn, in order. The current DJ is never in it. */
  waitlist: WaitlistEntry[];
  playback: Playback | null;
  members: Map<string, Member>;
  /** Users that already proved they know the code of a private room. */
  allowedUsers: Set<string>;
  chat: ChatMessageDTO[];
  advanceTimer: NodeJS.Timeout | null;
  idleTimer: NodeJS.Timeout | null;
}

const toChatUser = (user: User) => ({ id: user.id, name: user.name, avatar: user.avatar });

const generateCode = (): string =>
  Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');

/**
 * In-memory state of all rooms. The server is the single source of truth: it decides
 * who DJs, what plays and when (`startedAt`); clients only follow it.
 *
 * DJ rotation (as in plug.dj): users join the waitlist; when the current track ends the
 * first user in the waitlist plays the next song of their active playlist, and the DJ
 * who just played goes to the back of the waitlist. A DJ can also pick a single song
 * for their next turn – without a playlist they leave the rotation after playing it.
 */
export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private readonly endGraceMs: number;
  private readonly skipRatio: number;
  private readonly now: () => number;

  constructor(
    private readonly options: RoomManagerOptions,
    private readonly events: RoomEvents,
    private readonly tracks: TrackSource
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
      waitlist: [],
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
    room.waitlist = room.waitlist.filter((entry) => entry.userId !== userId);
    if (room.playback) {
      // A DJ who leaves keeps the current song playing but gets no further turns.
      if (room.playback.djId === userId) room.playback.next = { song: null, stays: false };
      room.playback.woots.delete(userId);
      room.playback.mehs.delete(userId);
      room.playback.failedFor.delete(userId);
    }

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

  // ---------------------------------------------------------- DJ rotation

  /** Joins the rotation with the active playlist (or stays in it after a single-song turn). */
  joinWaitlist(roomId: string, user: User): void {
    const room = this.requireMember(roomId, user.id);
    this.requireDj(user);
    const turn = this.turnOf(room, user.id);
    if (turn?.stays) {
      throw new AppError('INVALID', 'You are already in the DJ rotation.');
    }
    if (!this.tracks.hasTracks(user.id)) {
      throw new AppError('INVALID', 'Add some songs to your active playlist first.');
    }
    if (turn) {
      turn.stays = true; // e.g. the DJ changed their mind while their last song plays
      this.changed(room);
      return;
    }
    this.enqueue(room, { userId: user.id, song: null, stays: true });
  }

  /**
   * Picks a song for the user's next turn – it does not have to be in any playlist.
   * Users outside the rotation join it just for this song. `null` cancels the pick
   * (and leaves the rotation if the pick was the only reason to be in it).
   */
  setNextSong(roomId: string, user: User, song: VideoInfo | null): void {
    const room = this.requireMember(roomId, user.id);
    this.requireDj(user);
    const turn = this.turnOf(room, user.id);

    if (!song) {
      if (!turn?.song) throw new AppError('INVALID', 'You have not picked a song.');
      turn.song = null;
      if (!turn.stays) room.waitlist = room.waitlist.filter((entry) => entry.userId !== user.id);
      this.changed(room);
      return;
    }

    if (!this.isPlayable(song)) {
      const minutes = Math.round(this.options.maxVideoDurationMs / 60_000);
      throw new AppError('LIMIT', `Songs can be at most ${minutes} minutes long.`);
    }
    if (turn) {
      turn.song = song;
      this.changed(room);
      return;
    }
    this.enqueue(room, { userId: user.id, song, stays: false });
  }

  leaveWaitlist(roomId: string, user: User): void {
    const room = this.requireMember(roomId, user.id);
    const index = room.waitlist.findIndex((entry) => entry.userId === user.id);
    const playback = room.playback;
    if (index >= 0) {
      room.waitlist.splice(index, 1);
    } else if (playback?.djId === user.id && (playback.next.stays || playback.next.song)) {
      playback.next = { song: null, stays: false }; // the current song finishes, then the next DJ follows
    } else {
      throw new AppError('INVALID', 'You are not in the DJ rotation.');
    }
    this.changed(room);
  }

  // ------------------------------------------------------------- playback

  skip(roomId: string, user: User): void {
    const room = this.requireMember(roomId, user.id);
    const playback = room.playback;
    if (!playback) {
      throw new AppError('INVALID', 'Nothing is playing.');
    }
    if (!this.isOwner(room, user.id) && playback.djId !== user.id) {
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
    return this.pushChat(room, { id: randomUUID(), user: toChatUser(user), text, sentAt: this.now() });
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
      users: [...room.members.values()].map(({ user }) => ({
        ...toChatUser(user),
        canDj: user.provider === 'google',
      })),
      waitlist: room.waitlist.map(({ userId, song, stays }) => ({ userId, song, stays })),
      playback: playback
        ? {
            item: playback.item,
            startedAt: playback.startedAt,
            djId: playback.djId,
            djStays: playback.next.stays,
            djNextSong: playback.next.song,
            woots: [...playback.woots],
            mehs: [...playback.mehs],
          }
        : null,
      serverTime: this.now(),
    };
  }

  toSummary(room: Room): RoomSummaryDTO {
    const { playback } = room;
    return {
      id: room.id,
      name: room.name,
      isPrivate: room.isPrivate,
      userCount: room.members.size,
      djCount: room.waitlist.length + (playback ? 1 : 0),
      nowPlaying: playback
        ? { title: playback.item.title, thumbnail: playback.item.thumbnail, djName: playback.item.addedBy.name }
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

  private requireDj(user: User): void {
    if (user.provider !== 'google') {
      throw new AppError('FORBIDDEN', 'Sign in with Google to DJ.');
    }
  }

  private isPlayable(video: VideoInfo): boolean {
    return video.durationMs > 0 && video.durationMs <= this.options.maxVideoDurationMs;
  }

  /** The user's next turn: their waitlist entry, or – while they play – what follows their song. */
  private turnOf(room: Room, userId: string): Turn | null {
    const entry = room.waitlist.find((candidate) => candidate.userId === userId);
    if (entry) return entry;
    return room.playback?.djId === userId ? room.playback.next : null;
  }

  private enqueue(room: Room, entry: WaitlistEntry): void {
    if (room.waitlist.length >= this.options.maxWaitlist) {
      throw new AppError('LIMIT', 'The DJ waitlist is full.');
    }
    room.waitlist.push(entry);
    if (room.playback) {
      this.changed(room);
    } else {
      this.advance(room); // nobody was playing – start right away
    }
  }

  private changed(room: Room): void {
    this.events.roomChanged(room);
    this.events.lobbyChanged();
  }

  /** Ends the current track and lets the next DJ in the rotation play. */
  private advance(room: Room): void {
    if (room.advanceTimer) clearTimeout(room.advanceTimer);
    room.advanceTimer = null;
    if (this.rooms.get(room.id) !== room) return; // room was deleted meanwhile

    const previous = room.playback;
    room.playback = null;
    if (previous && room.members.has(previous.djId) && (previous.next.stays || previous.next.song)) {
      room.waitlist.push({ userId: previous.djId, ...previous.next }); // back of the line
    }

    // Bounded number of attempts (3 per DJ), so playlists full of unplayable songs cannot loop forever.
    for (let attempts = room.waitlist.length * 3; attempts > 0 && !room.playback; attempts--) {
      const entry = room.waitlist.shift() as WaitlistEntry;
      const dj = room.members.get(entry.userId)?.user;
      if (!dj) continue;

      let track = entry.song;
      if (!track) {
        try {
          track = this.tracks.nextTrack(dj.id);
        } catch (error) {
          console.error(`[rooms] cannot load the next track of ${dj.id}:`, error);
        }
      }

      if (!track) {
        this.postSystemMessage(room, `${dj.name} has no songs in their active playlist and left the DJ rotation.`);
      } else if (!this.isPlayable(track)) {
        this.postSystemMessage(room, `${dj.name}'s song "${track.title}" is too long or cannot be played, skipping.`);
        if (entry.stays) room.waitlist.push({ userId: dj.id, song: null, stays: true });
      } else {
        this.startPlayback(room, dj, track, entry.stays);
      }
    }

    this.changed(room);
  }

  private startPlayback(room: Room, dj: User, track: VideoInfo, stays: boolean): void {
    const item: TrackItem = {
      id: randomUUID(),
      videoId: track.videoId,
      title: track.title,
      channel: track.channel,
      thumbnail: track.thumbnail,
      durationMs: track.durationMs,
      addedBy: { id: dj.id, name: dj.name },
      addedAt: this.now(),
    };
    room.playback = {
      item,
      startedAt: this.now(),
      djId: dj.id,
      next: { song: null, stays },
      woots: new Set(),
      mehs: new Set(),
      failedFor: new Set(),
    };
    room.advanceTimer = setTimeout(() => this.advance(room), item.durationMs + this.endGraceMs);
    room.advanceTimer.unref?.();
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
    const djBacksTrack =
      room.members.has(playback.djId) && !playback.mehs.has(playback.djId) && !playback.woots.has(playback.djId);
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
