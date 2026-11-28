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
  background-color: rgba(8, 8, 12, 0.75);
  backdrop-filter: blur(4px);
`;

export const ModalContent = styled.div`
  padding: 28px;
  border: 1px solid ${colors.hairline};
  border-radius: 20px;
  background-color: ${colors.background};
  color: ${colors.text};
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.55);
`;
