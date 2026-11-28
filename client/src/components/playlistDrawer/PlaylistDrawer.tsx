import React, { useEffect, useRef, useState } from 'react';
import CloseIcon from '@mui/icons-material/Close';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import PlaylistAddIcon from '@mui/icons-material/PlaylistAdd';
import QueueMusicIcon from '@mui/icons-material/QueueMusic';
import SearchIcon from '@mui/icons-material/Search';
import StarIcon from '@mui/icons-material/Star';
import { usePlaylists } from '../../context/PlaylistContext';
import { breakpoints } from '../../styles/theme';
import { parseYouTubeVideoId } from '../../utils/youtube';
import { Button, IconButton, Muted, TextInput } from '../ui/styled';
import PlaylistView from './PlaylistView';
import SearchResults, { type SearchResultsProps } from './SearchResults';
import {
  ActiveStar,
  Backdrop,
  ClearButton,
  Content,
  DrawerBody,
  DrawerContainer,
  DrawerHeader,
  DrawerTitle,
  EditForm,
  PlaylistButton,
  PlaylistCount,
  PlaylistName,
  SearchButton,
  SearchForm,
  SearchInput,
  Sidebar,
  SidebarTitle,
  StatusText,
} from './styled';

type SearchState = Omit<SearchResultsProps, 'onBack'>;

/** Playlists, YouTube search and adding songs – slides up from the bottom of the room. */
const PlaylistDrawer: React.FC = () => {
  const { enabled, loaded, playlists, selected, select, create, search, drawerOpen, setDrawerOpen } = usePlaylists();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState<SearchState['kind'] | null>(null);
  const [searchState, setSearchState] = useState<SearchState | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  // Only the latest request may show its results (a slow search must not replace a newer one).
  const requestRef = useRef(0);
  const linkedIdRef = useRef<string | null>(null);

  // Ready to type when it opens (not on phones, where the keyboard would cover the drawer).
  useEffect(() => {
    if (drawerOpen && !window.matchMedia(`(max-width: ${breakpoints.narrow})`).matches) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [drawerOpen]);

  if (!enabled) return null;

  const isLink = parseYouTubeVideoId(query) !== null;

  const runSearch = async (text: string, kind: SearchState['kind']) => {
    const request = ++requestRef.current;
    setSearching(kind);
    const response = await search(text);
    if (request !== requestRef.current) return;
    setSearching(null);
    setSearchState(
      response.ok
        ? {
            kind,
            query: text,
            results: response.results,
            error: response.results.length > 0 ? null : 'No playable videos found.',
          }
        : { kind, query: text, results: [], error: response.error }
    );
  };

  // A pasted (or typed) YouTube link is looked up right away – no Enter needed.
  const handleChange = (value: string) => {
    setQuery(value);
    const videoId = parseYouTubeVideoId(value);
    if (videoId && videoId !== linkedIdRef.current) void runSearch(value.trim(), 'link');
    linkedIdRef.current = videoId;
  };

  // Text searches cost a lot of YouTube API quota, so they run on Enter / the button only.
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed || searching) return;
    void runSearch(trimmed, isLink ? 'link' : 'query');
  };

  const clearSearch = () => {
    requestRef.current++;
    linkedIdRef.current = null;
    setQuery('');
    setSearching(null);
    setSearchState(null);
    inputRef.current?.focus();
  };

  const showPlaylist = (playlistId: string) => {
    select(playlistId);
    setSearchState(null);
  };

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const created = await create(newName.trim());
    if (!created) return;
    setCreating(false);
    setNewName('');
    setSearchState(null);
  };

  return (
    <>
      <Backdrop $open={drawerOpen} onClick={() => setDrawerOpen(false)} data-testid="playlist-backdrop" />
      <DrawerContainer
        $open={drawerOpen}
        aria-hidden={!drawerOpen}
        aria-label="Playlists"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && !event.defaultPrevented) setDrawerOpen(false);
        }}
        data-testid="playlist-drawer"
      >
        <DrawerHeader>
          <DrawerTitle>
            <QueueMusicIcon fontSize="small" />
            <span>Playlists</span>
          </DrawerTitle>
          <SearchForm role="search" onSubmit={handleSubmit}>
            <SearchIcon fontSize="small" />
            <SearchInput
              ref={inputRef}
              type="text"
              value={query}
              onChange={(event) => handleChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && query) {
                  event.preventDefault(); // first Escape clears the field
                  clearSearch();
                }
              }}
              placeholder="Paste a YouTube link, or search for a song…"
              aria-label="Paste a YouTube link or search YouTube"
              maxLength={300}
              data-testid="search-bar"
            />
            {searching && <StatusText>{searching === 'link' ? 'Loading the link…' : 'Searching…'}</StatusText>}
            {query && !searching && (
              <ClearButton type="button" onClick={clearSearch} aria-label="Clear the search" title="Clear">
                <CloseIcon fontSize="small" />
              </ClearButton>
            )}
            {!isLink && (
              <SearchButton type="submit" disabled={!query.trim() || searching !== null} data-testid="search-button">
                Search
              </SearchButton>
            )}
          </SearchForm>
          <IconButton
            type="button"
            onClick={() => setDrawerOpen(false)}
            title="Close (Esc)"
            aria-label="Close playlists"
            data-testid="close-playlists"
          >
            <ExpandMoreIcon />
          </IconButton>
        </DrawerHeader>

        <DrawerBody>
          <Sidebar aria-label="Your playlists">
            <SidebarTitle>Your playlists</SidebarTitle>
            {playlists.map((playlist) => (
              <PlaylistButton
                key={playlist.id}
                type="button"
                $selected={!searchState && playlist.id === selected?.id}
                onClick={() => showPlaylist(playlist.id)}
                title={playlist.isActive ? `${playlist.name} – the DJ rotation plays from it` : playlist.name}
                data-testid="playlist-entry"
              >
                <ActiveStar $active={playlist.isActive}>
                  <StarIcon fontSize="small" />
                </ActiveStar>
                <PlaylistName>{playlist.name}</PlaylistName>
                <PlaylistCount>{playlist.itemCount}</PlaylistCount>
              </PlaylistButton>
            ))}
            {creating ? (
              <EditForm onSubmit={handleCreate}>
                <TextInput
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                  placeholder="Playlist name"
                  aria-label="New playlist name"
                  maxLength={40}
                  autoFocus
                  onKeyDown={(event) => {
                    if (event.key !== 'Escape') return;
                    event.preventDefault();
                    setCreating(false);
                  }}
                  data-testid="playlist-name-input"
                />
                <Button type="submit" disabled={!newName.trim()} data-testid="playlist-name-save">
                  Create
                </Button>
              </EditForm>
            ) : (
              <PlaylistButton type="button" onClick={() => setCreating(true)} data-testid="create-playlist">
                <PlaylistAddIcon fontSize="small" />
                <PlaylistName>New playlist</PlaylistName>
              </PlaylistButton>
            )}
          </Sidebar>

          <Content>
            {!loaded ? (
              <Muted>Loading your playlists…</Muted>
            ) : searchState ? (
              <SearchResults {...searchState} onBack={() => setSearchState(null)} />
            ) : (
              <PlaylistView />
            )}
          </Content>
        </DrawerBody>
      </DrawerContainer>
    </>
  );
};

export default PlaylistDrawer;
