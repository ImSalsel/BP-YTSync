import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { emitWithAck } from '../../api/socket';
import type { ChatMessage, JoinResult, QueueItem, RoomState, VideoInfo, Vote } from '../../api/types';
import { useAuth } from '../../context/AuthContext';
import RoomContext, { type Notice, type RoomContextValue, type RoomStatus } from '../../context/RoomContext';
import { useSocket } from '../../context/SocketContext';

const MAX_CHAT_MESSAGES = 200;

export const RoomProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { roomId = '' } = useParams<{ roomId: string }>();
  const [searchParams] = useSearchParams();
  const { socket, connected, getServerNow } = useSocket();
  const { user } = useAuth();

  const [status, setStatus] = useState<RoomStatus>('joining');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [state, setState] = useState<RoomState | null>(null);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  // Invite links look like /room/<id>?code=ABC123
  const codeRef = useRef<string | null>(searchParams.get('code'));
  const noticeIdRef = useRef(0);

  const showNotice = useCallback((text: string, kind: Notice['kind'] = 'error') => {
    noticeIdRef.current += 1;
    setNotice({ id: noticeIdRef.current, kind, text });
  }, []);
  const dismissNotice = useCallback(() => setNotice(null), []);

  const join = useCallback(
    async (code?: string) => {
      if (code !== undefined) codeRef.current = code;
      setStatus('joining');
      const response = await emitWithAck<JoinResult>(socket, 'room:join', {
        roomId,
        code: codeRef.current ?? undefined,
      });

      if (response.ok) {
        setState(response.state);
        setChat(response.chat);
        setRoomCode(response.code);
        setJoinError(null);
        setStatus('joined');
      } else if (response.code === 'CODE_REQUIRED' || response.code === 'BAD_CODE') {
        setJoinError(response.code === 'BAD_CODE' ? response.error : null);
        setStatus('needsCode');
      } else if (response.code === 'NOT_FOUND') {
        setStatus('notFound');
      } else {
        setJoinError(response.error);
        setStatus('error');
      }
    },
    [socket, roomId]
  );

  // Join on mount and again after every reconnect (server restart, network hiccup, new login).
  useEffect(() => {
    if (connected) void join();
  }, [connected, join]);

  useEffect(() => {
    return () => {
      socket.emit('room:leave', { roomId });
    };
  }, [socket, roomId]);

  useEffect(() => {
    const onState = (next: RoomState) => {
      if (next.id === roomId) setState(next);
    };
    const onChat = (messageRoomId: string, message: ChatMessage) => {
      if (messageRoomId === roomId) setChat((previous) => [...previous, message].slice(-MAX_CHAT_MESSAGES));
    };
    socket.on('room:state', onState);
    socket.on('chat:message', onChat);
    return () => {
      socket.off('room:state', onState);
      socket.off('chat:message', onChat);
    };
  }, [socket, roomId]);

  /** Sends a room action; shows the server's error message if it fails. */
  const run = useCallback(
    async <T extends object>(event: string, payload: object = {}) => {
      const response = await emitWithAck<T>(socket, event, { roomId, ...payload });
      if (!response.ok) showNotice(response.error);
      return response;
    },
    [socket, roomId, showNotice]
  );

  const search = useCallback(
    (query: string) => emitWithAck<{ results: VideoInfo[] }>(socket, 'search', { query }),
    [socket]
  );
  const addVideo = useCallback(async (videoId: string) => (await run('queue:add', { videoId })).ok, [run]);
  const removeItem = useCallback(async (itemId: string) => void (await run('queue:remove', { itemId })), [run]);
  const skip = useCallback(async () => void (await run('playback:skip')), [run]);
  const vote = useCallback(async (value: Vote) => void (await run('playback:vote', { vote: value })), [run]);
  const sendChat = useCallback(async (text: string) => (await run('chat:send', { text })).ok, [run]);
  const reportPlaybackError = useCallback(
    (itemId: string) => socket.emit('playback:error', { roomId, itemId }),
    [socket, roomId]
  );

  const value = useMemo<RoomContextValue>(() => {
    const userId = user?.id ?? null;
    const playback = state?.playback ?? null;
    const isOwner = userId !== null && state?.ownerId === userId;
    const myVote = userId && playback
      ? playback.woots.includes(userId)
        ? 'woot'
        : playback.mehs.includes(userId)
          ? 'meh'
          : null
      : null;

    return {
      roomId,
      status,
      joinError,
      state,
      chat,
      roomCode,
      connected,
      user,
      notice,
      dismissNotice,
      getServerNow,
      isOwner,
      myVote,
      canSkip: playback !== null && (isOwner || playback.item.addedBy.id === userId),
      canRemove: (item: QueueItem) => isOwner || item.addedBy.id === userId,
      join,
      search,
      addVideo,
      removeItem,
      skip,
      vote,
      sendChat,
      reportPlaybackError,
    };
  }, [
    roomId, status, joinError, state, chat, roomCode, connected, user, notice, dismissNotice, getServerNow,
    join, search, addVideo, removeItem, skip, vote, sendChat, reportPlaybackError,
  ]);

  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>;
};
