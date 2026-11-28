import { createContext, useContext } from 'react';
import type { ChatMessage, RoomState, Turn, User, Vote } from '../api/types';

export type RoomStatus = 'joining' | 'joined' | 'needsCode' | 'notFound' | 'error';

export interface Notice {
  id: number;
  kind: 'error' | 'info';
  text: string;
}

export interface RoomContextValue {
  roomId: string;
  status: RoomStatus;
  joinError: string | null;
  state: RoomState | null;
  chat: ChatMessage[];
  /** Code of a private room (visible to its members so they can invite others). */
  roomCode: string | null;
  connected: boolean;
  user: User | null;
  notice: Notice | null;
  showNotice: (text: string, kind?: Notice['kind']) => void;
  dismissNotice: () => void;
  getServerNow: () => number;

  isOwner: boolean;
  myVote: Vote | null;
  canSkip: boolean;
  /** Signed in with Google – may have playlists and DJ. */
  canDj: boolean;
  /** The current user is the DJ playing right now. */
  isDjNow: boolean;
  /** 1-based position in the DJ waitlist, or 0 when not waiting. */
  waitlistPosition: number;
  /** The user's next DJ turn (in the waitlist, or after the song they play now); null when they have none. */
  myTurn: Turn | null;

  join: (code?: string) => Promise<void>;
  joinWaitlist: () => Promise<boolean>;
  leaveWaitlist: () => Promise<void>;
  /** Picks a song for the next turn – joins the rotation just for it if needed. `null` cancels the pick. */
  pickSong: (videoId: string | null) => Promise<boolean>;
  skip: () => Promise<void>;
  vote: (vote: Vote) => Promise<void>;
  sendChat: (text: string) => Promise<boolean>;
  reportPlaybackError: (itemId: string) => void;
}

const RoomContext = createContext<RoomContextValue | undefined>(undefined);

// eslint-disable-next-line react-refresh/only-export-components
export const useRoomContext = (): RoomContextValue => {
  const context = useContext(RoomContext);
  if (!context) {
    throw new Error('useRoomContext must be used within a RoomProvider');
  }
  return context;
};

export default RoomContext;
