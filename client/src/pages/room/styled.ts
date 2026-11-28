import { styled } from 'styled-components';
import { breakpoints, colors } from '../../styles/theme';

export const RoomContainer = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 380px);
  grid-template-rows: auto minmax(0, 1fr);
  grid-template-areas:
    'top top'
    'main side';
  gap: 16px;
  height: 100vh;
  padding: 0 16px 16px;
  background-color: ${colors.background};

  @media (max-width: ${breakpoints.narrow}) {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto;
    grid-template-areas:
      'top'
      'main'
      'side';
    height: auto;
    min-height: 100vh;
  }
`;

export const MainColumn = styled.main`
  grid-area: main;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  min-height: 0;
`;

/** The video, with the playlist drawer sliding up over it. */
export const Stage = styled.div`
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  border-radius: 24px;

  @media (max-width: ${breakpoints.narrow}) {
    flex: none;
    aspect-ratio: 16 / 9;
  }
`;

export const BottomBar = styled.div`
  display: flex;
  gap: 16px;
  min-width: 0;

  @media (max-width: ${breakpoints.narrow}) {
    flex-direction: column;
  }
`;
