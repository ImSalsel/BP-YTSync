import styled from 'styled-components';
import { breakpoints, colors, fonts } from '../../styles/theme';

export const PanelContainer = styled.aside`
  grid-area: side;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  border: 1px solid ${colors.hairline};
  border-radius: 24px;
  background-color: ${colors.panel};

  @media (max-width: ${breakpoints.narrow}) {
    height: 70vh;
  }
`;

export const TabBar = styled.div`
  display: flex;
  gap: 4px;
  padding: 8px 8px 0;
  border-bottom: 1px solid ${colors.border};
`;

export const Tab = styled.button<{ $active: boolean }>`
  position: relative;
  display: inline-flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 6px;
  border: none;
  border-bottom: 2px solid ${({ $active }) => ($active ? colors.accentBright : 'transparent')};
  background: none;
  color: ${({ $active }) => ($active ? colors.text : colors.muted)};
  font-family: ${fonts.body};
  font-size: 0.85rem;
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    color: ${colors.text};
  }
`;

export const UnreadBadge = styled.span`
  min-width: 18px;
  padding: 1px 5px;
  border-radius: 999px;
  background-color: ${colors.danger};
  color: ${colors.text};
  font-size: 0.7rem;
`;

export const PanelBody = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 12px;
`;

export const ScrollArea = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  scrollbar-color: #555 transparent;
`;
