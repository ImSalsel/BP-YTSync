import type { Notice } from '../../context/RoomContext';

export interface NoticeProps {
  notice: Notice | null;
  onDismiss: () => void;
}
