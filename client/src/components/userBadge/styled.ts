import styled from 'styled-components';
import { colors, fonts } from '../../styles/theme';

export const BadgeContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 4px 4px 6px;
  border-radius: 999px;
  background-color: ${colors.panel};
`;

export const BadgeName = styled.span`
  max-width: 160px;
  overflow: hidden;
  font-family: ${fonts.body};
  font-size: 0.9rem;
  white-space: nowrap;
  text-overflow: ellipsis;
`;
