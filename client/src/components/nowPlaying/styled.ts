import styled from 'styled-components';
import { breakpoints, colors, fonts } from '../../styles/theme';

export const NowPlayingContainer = styled.div`
  grid-area: now;
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
  padding: 12px 16px;
  border-radius: 24px;
  background-color: ${colors.panel};

  @media (max-width: ${breakpoints.narrow}) {
    flex-wrap: wrap;
  }
`;

export const Thumb = styled.img`
  width: 96px;
  aspect-ratio: 16 / 9;
  flex-shrink: 0;
  object-fit: cover;
  border-radius: 10px;
`;

export const Info = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
`;

export const Title = styled.div`
  overflow: hidden;
  font-size: 1rem;
  white-space: nowrap;
  text-overflow: ellipsis;
`;

export const Meta = styled.div`
  overflow: hidden;
  color: ${colors.muted};
  font-family: ${fonts.body};
  font-size: 0.85rem;
  white-space: nowrap;
  text-overflow: ellipsis;
`;

export const Actions = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
`;
