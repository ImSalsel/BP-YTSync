import { createContext, useContext } from 'react';
import type { AckResponse, ChatMessage, QueueItem, RoomState, User, VideoInfo, Vote } from '../api/types';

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
  dismissNotice: () => void;
  getServerNow: () => number;

  isOwner: boolean;
  myVote: Vote | null;
  canSkip: boolean;
  canRemove: (item: QueueItem) => boolean;

  join: (code?: string) => Promise<void>;
  search: (query: string) => Promise<AckResponse<{ results: VideoInfo[] }>>;
  addVideo: (videoId: string) => Promise<boolean>;
  removeItem: (itemId: string) => Promise<void>;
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
