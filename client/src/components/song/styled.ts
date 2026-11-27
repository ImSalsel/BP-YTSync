import styled from 'styled-components';
import { colors, fonts } from '../../styles/theme';

export const SongRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  border-radius: 10px;
  background-color: ${colors.raised};
  transition: background-color 0.2s ease;

  &:hover {
    background-color: ${colors.raisedHover};
  }
`;

export const Position = styled.span`
  width: 20px;
  flex-shrink: 0;
  color: ${colors.muted};
  font-size: 0.8rem;
  text-align: center;
`;

export const Thumbnail = styled.img`
  width: 72px;
  aspect-ratio: 16 / 9;
  flex-shrink: 0;
  object-fit: cover;
  border-radius: 6px;
`;

export const SongDetails = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  font-family: ${fonts.body};
`;

export const SongTitle = styled.div`
  overflow: hidden;
  font-size: 0.9rem;
  white-space: nowrap;
  text-overflow: ellipsis;
`;

export const SongMeta = styled.div`
  overflow: hidden;
  color: ${colors.muted};
  font-size: 0.78rem;
  white-space: nowrap;
  text-overflow: ellipsis;
`;
