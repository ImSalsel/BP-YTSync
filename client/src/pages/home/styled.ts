import styled from 'styled-components';
import { breakpoints, colors, fonts, gradients } from '../../styles/theme';
import { TILE_HEIGHT, TILE_WIDTH } from '../../components/roomTile/styled';

export const HomeContainer = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 24px 0;
  overflow: hidden;
  background-color: ${colors.panel};
`;

export const HomeHeader = styled.div`
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 2;
`;

export const RoomTitle = styled.div`
  z-index: 1;
  margin: 12px 0 4px;
  color: ${colors.text};
  font-family: ${fonts.display};
  font-size: 42px;
  letter-spacing: 1px;
`;

export const Tagline = styled.p`
  z-index: 1;
  margin: 0 16px 20px;
  color: ${colors.muted};
  font-family: ${fonts.body};
  text-align: center;
`;

export const StatusMessage = styled.p`
  z-index: 1;
  margin: 0 0 12px;
  color: ${colors.muted};
  font-family: ${fonts.body};
`;

export const RoomsContainer = styled.div`
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 18px;
  width: min(80%, 1220px);
  min-height: 184px;
  max-height: 45vh;
  padding: 20px;
  overflow-y: auto;
  border: 1px solid ${colors.hairline};
  border-radius: 24px;
  background-color: rgba(27, 26, 33, 0.85);
  backdrop-filter: blur(6px);

  @media (max-width: ${breakpoints.narrow}) {
    width: 92%;
    justify-content: center;
  }
`;

export const AddRoomTile = styled.button`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: ${TILE_WIDTH};
  height: ${TILE_HEIGHT};
  border: 2px dashed rgba(255, 255, 255, 0.14);
  border-radius: 16px;
  background: transparent;
  color: ${colors.muted};
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease,
    color 0.15s ease;

  span {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: ${gradients.primary};
    color: ${colors.text};
    transition: transform 0.15s ease;
  }

  &:hover {
    border-color: ${colors.accentBright};
    background-color: ${colors.accentSoft};
    color: ${colors.text};

    span {
      transform: scale(1.08);
    }
  }
`;
