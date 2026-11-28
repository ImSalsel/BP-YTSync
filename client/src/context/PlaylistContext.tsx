import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { emitWithAck } from '../api/socket';
import type { AckResponse, Playlist, PlaylistSummary, VideoInfo } from '../api/types';
import { useAuth } from './AuthContext';
import { useRoomContext } from './RoomContext';
import { useSocket } from './SocketContext';

export interface PlaylistContextValue {
  /** Playlists exist only for users signed in with Google. */
  enabled: boolean;
  loaded: boolean;
  playlists: PlaylistSummary[];
  active: PlaylistSummary | null;
  /** Playlist open in the panel – new songs are added to it. */
  selected: Playlist | null;
  select: (playlistId: string) => void;
  create: (name: string) => Promise<Playlist | null>;
  rename: (playlistId: string, name: string) => Promise<boolean>;
  remove: (playlistId: string) => Promise<void>;
  activate: (playlistId: string) => Promise<void>;
  shuffle: (playlistId: string) => Promise<void>;
  /** Adds a video to the selected playlist (creating "My playlist" if there is none). */
  addVideo: (videoId: string) => Promise<Playlist | null>;
  removeItem: (itemId: string) => Promise<void>;
  moveItem: (itemId: string, toIndex: number) => Promise<void>;
  search: (query: string) => Promise<AckResponse<{ results: VideoInfo[] }>>;
  /** The playlist drawer that slides up from the bottom of the room. */
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
}

const PlaylistContext = createContext<PlaylistContextValue | undefined>(undefined);

export const PlaylistProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { socket, connected } = useSocket();
  const { user } = useAuth();
  const { showNotice } = useRoomContext();
  const enabled = user?.provider === 'google';

  const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Playlist | null>(null);
  // Bumped on every server notification so the open playlist is reloaded.
  const [version, setVersion] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;

  /** Emits a playlist event; shows the server's error message if it fails. */
  const call = useCallback(
    async <T extends object>(event: string, payload?: object) => {
      const response = await emitWithAck<T>(socket, event, payload);
      if (!response.ok) showNotice(response.error);
      return response;
    },
    [socket, showNotice]
  );

  /** Shows a playlist returned by the server if it is the open one. */
  const apply = useCallback((playlist: Playlist) => {
    if (playlist.id === selectedIdRef.current) setSelected(playlist);
  }, []);

  // Summaries + live updates (other tabs, songs played by the DJ rotation).
  useEffect(() => {
    if (!enabled || !connected) {
      setPlaylists([]);
      setLoaded(false);
      return;
    }
    let cancelled = false;
    void emitWithAck<{ playlists: PlaylistSummary[] }>(socket, 'playlists:list').then((response) => {
      if (cancelled || !response.ok) return;
      setPlaylists(response.playlists);
      setLoaded(true);
    });
    const onChanged = (next: PlaylistSummary[]) => {
      setPlaylists(next);
      setVersion((previous) => previous + 1);
    };
    socket.on('playlists:changed', onChanged);
    return () => {
      cancelled = true;
      socket.off('playlists:changed', onChanged);
    };
  }, [socket, connected, enabled]);

  // Keep a valid selection – by default the active playlist.
  useEffect(() => {
    if (selectedId && playlists.some((playlist) => playlist.id === selectedId)) return;
    setSelectedId(playlists.find((playlist) => playlist.isActive)?.id ?? playlists[0]?.id ?? null);
  }, [playlists, selectedId]);

  // Load the songs of the selected playlist.
  useEffect(() => {
    if (!enabled || !connected || !selectedId) {
      setSelected(null);
      return;
    }
    let cancelled = false;
    void emitWithAck<{ playlist: Playlist }>(socket, 'playlist:get', { playlistId: selectedId }).then((response) => {
      if (!cancelled && response.ok) setSelected(response.playlist);
    });
    return () => {
      cancelled = true;
    };
  }, [socket, connected, enabled, selectedId, version]);

  const create = useCallback(
    async (name: string) => {
      const response = await call<{ playlist: Playlist }>('playlist:create', { name });
      if (!response.ok) return null;
      selectedIdRef.current = response.playlist.id;
      setSelectedId(response.playlist.id);
      setSelected(response.playlist);
      return response.playlist;
    },
    [call]
  );

  const mutate = useCallback(
    async (event: string, payload: object) => {
      const response = await call<{ playlist: Playlist }>(event, payload);
      if (response.ok) apply(response.playlist);
      return response.ok;
    },
    [call, apply]
  );

  const rename = useCallback(
    (playlistId: string, name: string) => mutate('playlist:rename', { playlistId, name }),
    [mutate]
  );
  const activate = useCallback(
    async (playlistId: string) => void (await mutate('playlist:activate', { playlistId })),
    [mutate]
  );
  const shuffle = useCallback(
    async (playlistId: string) => void (await mutate('playlist:shuffle', { playlistId })),
    [mutate]
  );
  const removeItem = useCallback(
    async (itemId: string) => {
      if (selectedIdRef.current) await mutate('playlist:remove', { playlistId: selectedIdRef.current, itemId });
    },
    [mutate]
  );
  const moveItem = useCallback(
    async (itemId: string, toIndex: number) => {
      if (selectedIdRef.current) await mutate('playlist:move', { playlistId: selectedIdRef.current, itemId, toIndex });
    },
    [mutate]
  );

  const remove = useCallback(
    async (playlistId: string) => {
      const response = await call('playlist:delete', { playlistId });
      if (response.ok && selectedIdRef.current === playlistId) {
        selectedIdRef.current = null;
        setSelectedId(null);
      }
    },
    [call]
  );

  const addVideo = useCallback(
    async (videoId: string) => {
      let playlistId = selectedIdRef.current;
      if (!playlistId) {
        const created = await create('My playlist');
        if (!created) return null;
        playlistId = created.id;
      }
      const response = await call<{ playlist: Playlist }>('playlist:add', { playlistId, videoId });
      if (!response.ok) return null;
      apply(response.playlist);
      return response.playlist;
    },
    [call, apply, create]
  );

  const search = useCallback(
    (query: string) => emitWithAck<{ results: VideoInfo[] }>(socket, 'search', { query }),
    [socket]
  );

  const value = useMemo<PlaylistContextValue>(
    () => ({
      enabled,
      loaded,
      playlists,
      active: playlists.find((playlist) => playlist.isActive) ?? null,
      selected,
      select: setSelectedId,
      create,
      rename,
      remove,
      activate,
      shuffle,
      addVideo,
      removeItem,
      moveItem,
      search,
      drawerOpen: enabled && drawerOpen,
      setDrawerOpen,
    }),
    [
      enabled, loaded, playlists, selected, create, rename, remove, activate, shuffle, addVideo, removeItem, moveItem,
      search, drawerOpen,
    ]
  );

  return <PlaylistContext.Provider value={value}>{children}</PlaylistContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const usePlaylists = (): PlaylistContextValue => {
  const context = useContext(PlaylistContext);
  if (!context) {
    throw new Error('usePlaylists must be used within a PlaylistProvider');
  }
  return context;
};
