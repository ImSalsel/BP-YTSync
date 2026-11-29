import styled from 'styled-components';
import { breakpoints, colors, fonts, shadows } from '../../styles/theme';

export const TopBarContainer = styled.header`
  grid-area: top;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  min-height: 64px;
  padding: 6px 4px;
  border-bottom: 1px solid ${colors.hairline};
`;

export const HomeButton = styled.button`
  display: flex;
  padding: 0;
  border: none;
  border-radius: 10px;
  background: none;
  cursor: pointer;
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease;

  &:hover {
    box-shadow: ${shadows.glow};
    transform: translateY(-1px);
  }

  &:focus-visible {
    outline: 2px solid ${colors.accentBright};
    outline-offset: 2px;
  }
`;

export const RoomName = styled.h1`
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  margin: 0;
  overflow: hidden;
  font-size: 1.15rem;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
`;

export const UserCount = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px 3px 12px;
  border-radius: 999px;
  background-color: ${colors.raised};
  color: ${colors.muted};
  font-size: 0.85rem;
  font-variant-numeric: tabular-nums;

  svg {
    font-size: 1.05rem;
  }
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
