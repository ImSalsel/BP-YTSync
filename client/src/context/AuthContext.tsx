import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchServerConfig, signInAsGuest, signInWithGoogle } from '../api/http';
import type { ServerConfig, Session, User } from '../api/types';

const STORAGE_KEY = 'ytsync.session';

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  /** Sign-in methods offered by the server (null while loading). */
  serverConfig: ServerConfig | null;
  configError: string | null;
  loginWithGoogle: (credential: string) => Promise<void>;
  loginAsGuest: (name: string) => Promise<void>;
  logout: () => void;
}

const isExpired = (token: string): boolean => {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp !== 'number' || payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
};

const readStoredSession = (): Session | null => {
  try {
    const session = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Session | null;
    if (session && typeof session.token === 'string' && session.user && !isExpired(session.token)) {
      return session;
    }
  } catch {
    // ignore malformed storage
  }
  localStorage.removeItem(STORAGE_KEY);
  return null;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(readStoredSession);
  const [serverConfig, setServerConfig] = useState<ServerConfig | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);

  useEffect(() => {
    fetchServerConfig()
      .then(setServerConfig)
      .catch((error: Error) => setConfigError(error.message));
  }, []);

  const saveSession = useCallback((next: Session | null) => {
    if (next) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
    setSession(next);
  }, []);

  const loginWithGoogle = useCallback(
    async (credential: string) => saveSession(await signInWithGoogle(credential)),
    [saveSession]
  );
  const loginAsGuest = useCallback(async (name: string) => saveSession(await signInAsGuest(name)), [saveSession]);
  const logout = useCallback(() => saveSession(null), [saveSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      token: session?.token ?? null,
      isAuthenticated: session !== null,
      serverConfig,
      configError,
      loginWithGoogle,
      loginAsGuest,
      logout,
    }),
    [session, serverConfig, configError, loginWithGoogle, loginAsGuest, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
