import styled from 'styled-components';
import { colors, fonts } from '../../styles/theme';

export const QueueList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

export const QueueSummary = styled.div`
  margin-bottom: 8px;
  color: ${colors.muted};
  font-family: ${fonts.body};
  font-size: 0.85rem;
`;

export const EmptyState = styled.p`
  margin: 24px 8px;
  color: ${colors.muted};
  font-family: ${fonts.body};
  text-align: center;
  line-height: 1.5;
`;
