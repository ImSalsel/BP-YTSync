import styled from 'styled-components';
import { colors, fonts, gradients } from '../../styles/theme';

export const TimeBarContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
`;

export const ProgressTrack = styled.div`
  position: relative;
  flex: 1;
  height: 4px;
  overflow: hidden;
  border-radius: 999px;
  background-color: rgba(255, 255, 255, 0.1);
`;

export const ProgressFill = styled.div`
  height: 100%;
  border-radius: 999px;
  background: ${gradients.primary};
  transition: width 0.5s linear;
`;

export const TimeText = styled.span`
  min-width: 38px;
  color: ${colors.muted};
  font-family: ${fonts.body};
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  text-align: center;
`;
