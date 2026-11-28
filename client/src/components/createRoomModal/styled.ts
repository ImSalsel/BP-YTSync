import { styled } from 'styled-components';
import { colors, fonts } from '../../styles/theme';
import { Button, TextInput } from '../ui/styled';

export const Modal = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background-color: rgba(8, 8, 12, 0.75);
  backdrop-filter: blur(4px);
`;

export const ModalContent = styled.div`
  width: min(360px, 100%);
  padding: 26px;
  border: 1px solid ${colors.hairline};
  border-radius: 20px;
  background-color: ${colors.background};
  color: ${colors.text};
  text-align: center;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.55);

  h2 {
    margin: 0 0 16px;
    font-size: 1.2rem;
  }
`;

export const CreateRoomForm = styled.form`
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
`;

export const CreateRoomInput = styled(TextInput)``;

export const ToggleContainer = styled.div`
  display: flex;
  justify-content: center;
  gap: 24px;
`;

export const ToggleLabel = styled.label`
  display: flex;
  align-items: center;
  font-size: 1rem;
  cursor: pointer;
`;

export const ToggleInput = styled.input`
  margin-right: 6px;
  accent-color: ${colors.accentBright};
`;

export const Hint = styled.p`
  margin: 0;
  color: ${colors.muted};
  font-family: ${fonts.body};
  font-size: 0.85rem;
`;

export const ButtonContainer = styled.div`
  display: flex;
  justify-content: center;
  gap: 10px;
  margin-top: 6px;
`;

export const CreateRoomButton = styled(Button)``;

export const CloseButton = styled(Button).attrs({ $variant: 'ghost' as const })``;
