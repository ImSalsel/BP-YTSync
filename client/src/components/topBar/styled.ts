import styled from 'styled-components';
import { breakpoints, colors, fonts } from '../../styles/theme';

export const TopBarContainer = styled.header`
  grid-area: top;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  min-height: 64px;
  padding: 6px 4px;
  border-bottom: 1px solid ${colors.border};
`;

export const HomeButton = styled.button`
  display: flex;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;

  img {
    width: 44px;
    height: 44px;
  }
`;

export const RoomName = styled.h1`
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  font-size: 1.1rem;
  font-weight: normal;
  white-space: nowrap;
  text-overflow: ellipsis;
`;

export const UserCount = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 1rem;
  font-weight: bold;
`;

export const ConnectionWarning = styled.span`
  padding: 4px 10px;
  border-radius: 999px;
  background-color: ${colors.danger};
  font-family: ${fonts.body};
  font-size: 0.8rem;
`;

export const Spacer = styled.div`
  flex: 1;

  @media (max-width: ${breakpoints.narrow}) {
    display: none;
  }
`;
