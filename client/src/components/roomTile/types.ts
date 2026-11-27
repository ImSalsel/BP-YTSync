import type { RoomSummary } from '../../api/types';

export interface RoomTileProps {
  room: RoomSummary;
  onClick: () => void;
}
