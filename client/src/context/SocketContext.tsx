import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { SERVER_URL } from '../config';
import { useAuth } from './AuthContext';

export interface SocketContextValue {
  socket: Socket;
  connected: boolean;
  /** Current time on the server clock (ms), used to compute the playback position. */
  getServerNow: () => number;
}

const CLOCK_SAMPLES = 5;
const CLOCK_RESYNC_MS = 60_000;

/**
 * NTP-like estimate of the difference between the server clock and ours.
 * The sample with the lowest round-trip time is the most accurate one.
 */
const measureClockOffset = async (socket: Socket): Promise<number | null> => {
  let best: { rtt: number; offset: number } | null = null;
  for (let i = 0; i < CLOCK_SAMPLES; i++) {
    const sentAt = Date.now();
    try {
      const serverTime = (await socket.timeout(5000).emitWithAck('time:sync')) as number;
      const receivedAt = Date.now();
      const sample = { rtt: receivedAt - sentAt, offset: serverTime - (sentAt + receivedAt) / 2 };
      if (!best || sample.rtt < best.rtt) best = sample;
    } catch {
      break;
    }
  }
  return best?.offset ?? null;
};

const SocketContext = createContext<SocketContextValue | undefined>(undefined);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, logout } = useAuth();
  const tokenRef = useRef(token);
  const logoutRef = useRef(logout);
  useEffect(() => {
    logoutRef.current = logout;
  }, [logout]);

  // One socket for the whole app; the token is read on every (re)connection.
  const [socket] = useState<Socket>(() =>
    io(SERVER_URL || undefined, {
      autoConnect: false,
      auth: (callback) => callback({ token: tokenRef.current }),
    })
  );
  // Token the live connection was opened with (`undefined` = not connected).
  const [connectedWith, setConnectedWith] = useState<string | null | undefined>(undefined);
  const clockOffsetRef = useRef(0);

  useEffect(() => {
    const syncClock = async () => {
      const offset = await measureClockOffset(socket);
      if (offset !== null) clockOffsetRef.current = offset;
    };
    const onConnect = () => {
      setConnectedWith(tokenRef.current);
      void syncClock();
    };
    const onDisconnect = () => setConnectedWith(undefined);
    const onConnectError = (error: Error) => {
      // The server no longer accepts our session (expired, server secret changed, …).
      if (error.message === 'invalid_token') logoutRef.current();
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.connect();
    const resync = window.setInterval(() => {
      if (socket.connected) void syncClock();
    }, CLOCK_RESYNC_MS);

    return () => {
      window.clearInterval(resync);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.disconnect();
    };
  }, [socket]);

  // Reconnect when the user signs in or out, so the server sees the new identity.
  useEffect(() => {
    if (tokenRef.current === token) return;
    tokenRef.current = token;
    socket.disconnect().connect();
  }, [token, socket]);

  const getServerNow = useCallback(() => Date.now() + clockOffsetRef.current, []);

  // Right after signing in/out the old connection is still open for a moment; it does not
  // count as connected, otherwise components would act with the previous identity.
  const connected = connectedWith !== undefined && connectedWith === token;

  const value = useMemo(() => ({ socket, connected, getServerNow }), [socket, connected, getServerNow]);
  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useSocket = (): SocketContextValue => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
