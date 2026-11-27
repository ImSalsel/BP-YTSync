import styled from 'styled-components';
import { breakpoints, colors, fonts } from '../../styles/theme';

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
  font-size: 42px;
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
  gap: 20px;
  width: 80%;
  min-height: 180px;
  max-height: 45vh;
  padding: 20px;
  overflow-y: auto;
  border-radius: 24px;
  background-color: ${colors.background};

  @media (max-width: ${breakpoints.narrow}) {
    width: 92%;
    justify-content: center;
  }
`;

export const AddRoomTile = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 200px;
  height: 120px;
  padding: 20px;
  border: none;
  border-radius: 10px;
  background-color: ${colors.success};
  color: ${colors.text};
  font-size: 18px;
  cursor: pointer;

  &:hover {
    background-color: ${colors.successHover};
  }
`;
