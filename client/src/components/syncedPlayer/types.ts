import type { Playback } from '../../api/types';

export interface SyncedPlayerProps {
  playback: Playback | null;
  volume: number;
  muted: boolean;
  getServerNow: () => number;
  onPlaybackError: (itemId: string) => void;
}
