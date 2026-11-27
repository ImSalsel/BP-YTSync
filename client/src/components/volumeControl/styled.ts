import styled from 'styled-components';
import { colors } from '../../styles/theme';

export const VolumeControlWrapper = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
`;

export const VolumeSlider = styled.input`
  width: 100px;
  accent-color: ${colors.accentBright};
  cursor: pointer;
`;
