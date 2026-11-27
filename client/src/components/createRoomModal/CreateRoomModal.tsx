import React, { useEffect, useState } from 'react';
import { ErrorText } from '../ui/styled';
import {
  ButtonContainer,
  CloseButton,
  CreateRoomButton,
  CreateRoomForm,
  CreateRoomInput,
  Hint,
  Modal,
  ModalContent,
  ToggleContainer,
  ToggleInput,
  ToggleLabel,
} from './styled';
import type { CreateRoomModalProps } from './types';

const CreateRoomModal: React.FC<CreateRoomModalProps> = ({ isOpen, onClose, onCreateRoom }) => {
  const [name, setName] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isOpen) setError(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2 || busy) return;
    setBusy(true);
    const failure = await onCreateRoom(trimmed, isPrivate);
    setBusy(false);
    if (failure) {
      setError(failure);
    } else {
      setName('');
      setIsPrivate(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal onClick={onClose} data-testid="create-room-modal">
      <ModalContent role="dialog" aria-modal="true" aria-labelledby="create-room-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="create-room-title">New room</h2>
        <CreateRoomForm onSubmit={handleSubmit}>
          <CreateRoomInput
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Room name"
            aria-label="Room name"
            minLength={2}
            maxLength={32}
            autoFocus
            data-testid="create-room-input"
          />
          <ToggleContainer role="radiogroup" aria-label="Room type">
            <ToggleLabel>
              <ToggleInput
                type="radio"
                name="roomType"
                value="public"
                checked={!isPrivate}
                onChange={() => setIsPrivate(false)}
                data-testid="public-room"
              />
              Public
            </ToggleLabel>
            <ToggleLabel>
              <ToggleInput
                type="radio"
                name="roomType"
                value="private"
                checked={isPrivate}
                onChange={() => setIsPrivate(true)}
                data-testid="private-room"
              />
              Private
            </ToggleLabel>
          </ToggleContainer>
          <Hint>
            {isPrivate
              ? 'Only people with the room code (or your invite link) can join.'
              : 'Anyone can join from the lobby.'}
          </Hint>
          {error && <ErrorText role="alert">{error}</ErrorText>}
          <ButtonContainer>
            <CreateRoomButton type="submit" disabled={busy || name.trim().length < 2} data-testid="create-room-button">
              Create room
            </CreateRoomButton>
            <CloseButton type="button" onClick={onClose}>
              Cancel
            </CloseButton>
          </ButtonContainer>
        </CreateRoomForm>
      </ModalContent>
    </Modal>
  );
};

export default CreateRoomModal;
