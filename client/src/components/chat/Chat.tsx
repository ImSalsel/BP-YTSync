import React, { useEffect, useRef, useState } from 'react';
import SendIcon from '@mui/icons-material/Send';
import { useRoomContext } from '../../context/RoomContext';
import { colorFor, formatClock } from '../../utils/format';
import { IconButton } from '../ui/styled';
import { ChatContainer, ChatForm, ChatInput, EmptyChat, MessageList, MessageRow, SystemMessage } from './styled';

const Chat: React.FC = () => {
  const { chat, sendChat, user } = useRoomContext();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);

  // Follow new messages unless the user scrolled up to read older ones.
  useEffect(() => {
    const list = listRef.current;
    if (list && stickToBottomRef.current) list.scrollTop = list.scrollHeight;
  }, [chat]);

  const handleScroll = () => {
    const list = listRef.current;
    if (list) stickToBottomRef.current = list.scrollHeight - list.scrollTop - list.clientHeight < 48;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    stickToBottomRef.current = true;
    const sent = await sendChat(text);
    setSending(false);
    if (sent) setText('');
  };

  return (
    <ChatContainer>
      <MessageList ref={listRef} onScroll={handleScroll} aria-live="polite" data-testid="chat-messages">
        {chat.length === 0 && <EmptyChat>No messages yet. Say hi!</EmptyChat>}
        {chat.map((message) =>
          message.user ? (
            <MessageRow key={message.id}>
              <time>{formatClock(message.sentAt)}</time>
              <strong style={{ color: colorFor(message.user.id) }}>
                {message.user.name}
                {message.user.id === user?.id && ' (you)'}
              </strong>
              <span>{message.text}</span>
            </MessageRow>
          ) : (
            <SystemMessage key={message.id}>{message.text}</SystemMessage>
          )
        )}
      </MessageList>
      <ChatForm onSubmit={handleSubmit}>
        <ChatInput
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Write a message…"
          aria-label="Chat message"
          maxLength={300}
          data-testid="chat-input"
        />
        <IconButton type="submit" disabled={!text.trim() || sending} aria-label="Send message">
          <SendIcon fontSize="small" />
        </IconButton>
      </ChatForm>
    </ChatContainer>
  );
};

export default Chat;
