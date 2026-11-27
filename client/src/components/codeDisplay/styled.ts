import styled from 'styled-components';
import { colors, fonts } from '../../styles/theme';

export const CodeContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 6px 4px 12px;
  border-radius: 12px;
  background-color: ${colors.panel};
`;

export const CodeLabel = styled.span`
  color: ${colors.muted};
  font-family: ${fonts.body};
  font-size: 0.8rem;
`;

export const BlurredCode = styled.button<{ $visible: boolean }>`
  padding: 4px 6px;
  border: none;
  background: none;
  color: ${colors.text};
  font-size: 1.05rem;
  font-weight: bold;
  letter-spacing: 2px;
  cursor: pointer;
  filter: ${({ $visible }) => ($visible ? 'none' : 'blur(6px)')};
  transition: filter 0.3s ease;
`;
