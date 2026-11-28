import styled from 'styled-components';
import { colors, fonts } from '../../styles/theme';

export const UsersContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

export const UserRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px;
  border-radius: 10px;
`;

export const UserName = styled.span`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-family: ${fonts.body};
  white-space: nowrap;
  text-overflow: ellipsis;
`;

export const Badges = styled.span`
  display: flex;
  gap: 4px;

  svg {
    font-size: 1.1rem;
  }
`;

export const WaitlistBadge = styled.span`
  padding: 0 6px;
  border-radius: 999px;
  background-color: ${colors.raised};
  color: ${colors.muted};
  font-family: ${fonts.body};
  font-size: 0.75rem;
  line-height: 1.6;
`;
