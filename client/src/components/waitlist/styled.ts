import styled from 'styled-components';
import { colors, fonts } from '../../styles/theme';

export const WaitlistContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-family: ${fonts.body};
`;

export const ActionBox = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 12px;
  border-radius: 12px;
  background-color: ${colors.raised};
  line-height: 1.4;
`;

export const ButtonRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

export const SectionTitle = styled.h3`
  margin: 8px 0 0;
  color: ${colors.muted};
  font-family: ${fonts.body};
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 1.2px;
  text-transform: uppercase;
`;

export const DjCard = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border: 1px solid rgba(108, 99, 255, 0.55);
  border-radius: 12px;
  background-color: ${colors.accentSoft};
`;

export const DjInfo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;

  span {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
`;

export const WaitlistRows = styled.ol`
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const WaitlistRow = styled.li<{ $me: boolean }>`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  border-radius: 10px;
  background-color: ${({ $me }) => ($me ? colors.raisedHover : 'transparent')};
`;

export const Position = styled.span`
  width: 20px;
  color: ${colors.muted};
  text-align: center;
`;

export const EmptyText = styled.p`
  margin: 4px 0;
  color: ${colors.muted};
`;

export const LinkButton = styled.button`
  padding: 0;
  border: none;
  background: none;
  color: ${colors.accentBright};
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
`;
