export interface CreateRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Resolves with an error message, or null on success. */
  onCreateRoom: (name: string, isPrivate: boolean) => Promise<string | null>;
}
