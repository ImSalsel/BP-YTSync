import styled from 'styled-components';
import { colors, fonts } from '../../styles/theme';

export const TimeBarContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
`;

export const ProgressTrack = styled.div`
  position: relative;
  flex: 1;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background-color: #333;
`;

export const ProgressFill = styled.div`
  height: 100%;
  border-radius: 999px;
  background-color: ${colors.accentBright};
  transition: width 0.5s linear;
`;

export const TimeText = styled.span`
  min-width: 44px;
  color: ${colors.muted};
  font-family: ${fonts.body};
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
  text-align: center;
`;
