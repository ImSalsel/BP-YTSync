import styled from 'styled-components';
import { colors, fonts } from '../../styles/theme';

export const NoticeContainer = styled.div<{ $kind: 'error' | 'info' }>`
  position: fixed;
  z-index: 1000;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: min(560px, calc(100vw - 32px));
  padding: 10px 10px 10px 18px;
  border-radius: 12px;
  background-color: ${({ $kind }) => ($kind === 'error' ? colors.danger : colors.raised)};
  color: ${colors.text};
  font-family: ${fonts.body};
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
`;
