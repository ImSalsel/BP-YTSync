import styled from 'styled-components';
import { colors, fonts } from '../../styles/theme';

export const PlayerFrame = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 200px;
  overflow: hidden;
  border-radius: 24px;
  background-color: #000;
`;

export const PlayerHost = styled.div`
  position: absolute;
  inset: 0;

  iframe {
    display: block;
    width: 100%;
    height: 100%;
    border: 0;
  }
`;

export const ClickShield = styled.div`
  position: absolute;
  inset: 0;
  z-index: 1;
`;

export const Layer = styled.div`
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
`;

export const PlayerMessage = styled.div`
  max-width: 80%;
  padding: 16px 20px;
  border-radius: 12px;
  background-color: rgba(18, 18, 19, 0.92);
  color: ${colors.text};
  font-family: ${fonts.body};
  text-align: center;
  line-height: 1.5;
`;

export const SoundButton = styled.button`
  position: absolute;
  z-index: 3;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  border: none;
  border-radius: 999px;
  background-color: ${colors.accentBright};
  color: ${colors.text};
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);

  &:hover {
    background-color: ${colors.accent};
  }
`;
