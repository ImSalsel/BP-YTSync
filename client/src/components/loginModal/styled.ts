import { styled } from 'styled-components';
import { colors } from '../../styles/theme';

export const ModalOverlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background-color: rgba(0, 0, 0, 0.7);
`;

export const ModalContent = styled.div`
  padding: 28px;
  border-radius: 16px;
  background-color: ${colors.background};
  color: ${colors.text};
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
`;
