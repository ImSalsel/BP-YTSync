import type { QueueItem } from '../../api/types';

export interface SongProps {
  item: QueueItem;
  position: number;
  canRemove: boolean;
  onRemove: () => void;
}
