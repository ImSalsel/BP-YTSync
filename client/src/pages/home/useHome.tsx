import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { emitWithAck } from '../../api/socket';
import type { RoomSummary } from '../../api/types';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import type { PendingAction } from './types';

const useHome = () => {
  const { socket, connected } = useSocket();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [isCreateOpen, setCreateOpen] = useState(false);
  const [isLoginOpen, setLoginOpen] = useState(false);
  const [pending, setPending] = useState<PendingAction>(null);

  // Live list of rooms (user counts, what is playing).
  useEffect(() => {
    if (!connected) return;
    socket.on('lobby:rooms', setRooms);
    void emitWithAck<{ rooms: RoomSummary[] }>(socket, 'lobby:subscribe').then((response) => {
      if (response.ok) setRooms(response.rooms);
    });
    return () => {
      socket.off('lobby:rooms', setRooms);
      socket.emit('lobby:unsubscribe');
    };
  }, [socket, connected]);

  const openRoom = useCallback((roomId: string) => navigate(`/room/${encodeURIComponent(roomId)}`), [navigate]);

  const handleRoomClick = (room: RoomSummary) => {
    if (!isAuthenticated) {
      setPending({ type: 'join', roomId: room.id });
      setLoginOpen(true);
      return;
    }
    // Private rooms ask for the code on the room page (and the server checks it).
    openRoom(room.id);
  };

  const openCreate = () => {
    if (!isAuthenticated) {
      setPending({ type: 'create' });
      setLoginOpen(true);
      return;
    }
    setCreateOpen(true);
  };

  /** Resolves with an error message, or null when the room was created. */
  const handleCreateRoom = async (name: string, isPrivate: boolean): Promise<string | null> => {
    if (!connected) return 'Connecting to the server, try again in a moment.';
    const response = await emitWithAck<{ roomId: string }>(socket, 'room:create', { name, isPrivate });
    if (!response.ok) return response.error;
    setCreateOpen(false);
    openRoom(response.roomId);
    return null;
  };

  const closeCreate = useCallback(() => setCreateOpen(false), []);
  const openLogin = useCallback(() => setLoginOpen(true), []);
  const closeLogin = useCallback(() => {
    setLoginOpen(false);
    setPending(null);
  }, []);

  const onLoginSuccess = () => {
    setLoginOpen(false);
    if (pending?.type === 'join') openRoom(pending.roomId);
    if (pending?.type === 'create') setCreateOpen(true);
    setPending(null);
  };

  const particlesProps = useMemo(
    () => ({
      particleColors: ['#ffffff', '#ffffff'],
      particleCount: 200,
      particleSpread: 10,
      speed: 0.1,
      particleBaseSize: 100,
      moveParticlesOnHover: false,
      alphaParticles: false,
      disableRotation: false,
    }),
    []
  );

  return {
    rooms,
    connected,
    isCreateOpen,
    isLoginOpen,
    particlesProps,
    handleRoomClick,
    handleCreateRoom,
    openCreate,
    closeCreate,
    openLogin,
    closeLogin,
    onLoginSuccess,
  };
};

export default useHome;
