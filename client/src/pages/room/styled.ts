import { styled } from 'styled-components';
import { breakpoints, colors } from '../../styles/theme';

export const RoomContainer = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 380px);
  grid-template-rows: auto auto minmax(0, 1fr) auto;
  grid-template-areas:
    'top top'
    'search side'
    'player side'
    'now side';
  gap: 16px;
  height: 100vh;
  padding: 0 16px 16px;
  background-color: ${colors.background};

  @media (max-width: ${breakpoints.narrow}) {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto;
    grid-template-areas:
      'top'
      'search'
      'player'
      'now'
      'side';
    height: auto;
    min-height: 100vh;
  }
`;

export const PlayerArea = styled.div`
  grid-area: player;
  min-height: 0;

  @media (max-width: ${breakpoints.narrow}) {
    aspect-ratio: 16 / 9;
  }
`;
