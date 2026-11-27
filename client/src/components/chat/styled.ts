import styled from 'styled-components';
import { colors, fonts } from '../../styles/theme';
import { TextInput } from '../ui/styled';

export const ChatContainer = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
`;

export const MessageList = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
  overflow-y: auto;
  padding: 4px 2px 8px;
  font-family: ${fonts.body};
  font-size: 0.9rem;
  line-height: 1.4;
`;

export const MessageRow = styled.div`
  overflow-wrap: anywhere;

  time {
    margin-right: 6px;
    color: ${colors.muted};
    font-size: 0.75rem;
  }

  strong {
    margin-right: 6px;
  }
`;

export const SystemMessage = styled.div`
  color: ${colors.muted};
  font-size: 0.82rem;
  font-style: italic;
`;

export const EmptyChat = styled.p`
  margin: 24px 8px;
  color: ${colors.muted};
  text-align: center;
`;

export const ChatForm = styled.form`
  display: flex;
  align-items: center;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px solid ${colors.border};
`;

export const ChatInput = styled(TextInput)`
  padding: 8px 12px;
  font-size: 0.9rem;
`;
