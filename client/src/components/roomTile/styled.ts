import { styled } from 'styled-components';
import { colors, fonts } from '../../styles/theme';

export const RoomTileContainer = styled.button<{ $background: string | null }>`
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 6px;
  width: 200px;
  height: 120px;
  padding: 10px 12px;
  border: none;
  border-radius: 10px;
  background-color: ${colors.panel};
  background-image: ${({ $background }) =>
    $background
      ? `linear-gradient(rgba(18, 18, 19, 0.72), rgba(18, 18, 19, 0.92)), url("${$background}")`
      : 'none'};
  background-position: center;
  background-size: cover;
  color: ${colors.text};
  text-align: center;
  cursor: pointer;
  transition: background-color 0.2s ease, transform 0.15s ease;

  &:hover {
    background-color: ${colors.tileHover};
    transform: translateY(-2px);
  }
`;

export const TileHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 20px;
`;

export const UserCount = styled.span`
  display: flex;
  align-items: center;
  gap: 2px;
  font-weight: bold;
`;

export const RoomName = styled.div`
  overflow: hidden;
  font-size: 1rem;
  white-space: nowrap;
  text-overflow: ellipsis;
`;

export const NowPlayingLine = styled.div`
  overflow: hidden;
  color: ${colors.muted};
  font-family: ${fonts.body};
  font-size: 0.75rem;
  white-space: nowrap;
  text-overflow: ellipsis;
`;
