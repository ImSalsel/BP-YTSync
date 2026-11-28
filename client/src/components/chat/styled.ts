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
  padding: 3px 6px;
  border-radius: 8px;
  overflow-wrap: anywhere;

  &:hover {
    background-color: rgba(255, 255, 255, 0.03);
  }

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
  padding: 4px 10px;
  border-left: 2px solid ${colors.accentBright};
  border-radius: 0 8px 8px 0;
  background-color: rgba(108, 99, 255, 0.07);
  color: ${colors.muted};
  font-size: 0.8rem;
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
  padding: 9px 14px;
  border-radius: 999px;
  font-size: 0.9rem;
`;
