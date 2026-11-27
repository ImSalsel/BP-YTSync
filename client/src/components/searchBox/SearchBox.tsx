import React, { useEffect, useRef, useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import type { VideoInfo } from '../../api/types';
import { useRoomContext } from '../../context/RoomContext';
import { formatDuration, isYouTubeLink } from '../../utils/format';
import { IconButton } from '../ui/styled';
import {
  ResultInfo,
  ResultMeta,
  ResultRow,
  ResultThumb,
  ResultTitle,
  ResultsHeader,
  ResultsPanel,
  SearchContainer,
  SearchForm,
  SearchInput,
  StatusText,
} from './styled';

const SearchBox: React.FC = () => {
  const { search, addVideo, state } = useRoomContext();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<VideoInfo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const isOpen = results !== null || error !== null;
  const queuedIds = new Set([
    ...(state?.queue.map((item) => item.videoId) ?? []),
    ...(state?.playback ? [state.playback.item.videoId] : []),
  ]);

  const close = () => {
    setResults(null);
    setError(null);
  };

  // Close the results when clicking elsewhere.
  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [isOpen]);

  const add = async (video: VideoInfo) => {
    setPendingId(video.videoId);
    const added = await addVideo(video.videoId);
    setPendingId(null);
    return added;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    setError(null);
    const response = await search(trimmed);
    setLoading(false);

    if (!response.ok) {
      setResults(null);
      setError(response.error);
      return;
    }
    // A pasted link is queued right away.
    if (isYouTubeLink(trimmed) && response.results.length === 1) {
      if (await add(response.results[0])) {
        setQuery('');
        close();
      }
      return;
    }
    setResults(response.results);
    if (response.results.length === 0) setError('No playable videos found.');
  };

  return (
    <SearchContainer ref={containerRef}>
      <SearchForm onSubmit={handleSubmit} role="search">
        <SearchIcon />
        <SearchInput
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => event.key === 'Escape' && close()}
          placeholder="Search YouTube or paste a link…"
          aria-label="Search YouTube or paste a link"
          maxLength={200}
          data-testid="search-bar"
        />
        {loading && <StatusText>Searching…</StatusText>}
      </SearchForm>

      {isOpen && (
        <ResultsPanel data-testid="search-results">
          <ResultsHeader>
            <span>{error ?? `${results?.length ?? 0} results`}</span>
            <IconButton type="button" onClick={close} aria-label="Close results">
              <CloseIcon fontSize="small" />
            </IconButton>
          </ResultsHeader>
          {results?.map((video) => {
            const queued = queuedIds.has(video.videoId);
            return (
              <ResultRow key={video.videoId}>
                <ResultThumb src={video.thumbnail} alt="" loading="lazy" />
                <ResultInfo>
                  <ResultTitle title={video.title}>{video.title}</ResultTitle>
                  <ResultMeta>
                    {video.channel} · {formatDuration(video.durationMs)}
                  </ResultMeta>
                </ResultInfo>
                <IconButton
                  type="button"
                  onClick={() => void add(video)}
                  disabled={queued || pendingId !== null}
                  title={queued ? 'Already in the queue' : 'Add to queue'}
                  aria-label={queued ? 'Already in the queue' : `Add ${video.title} to queue`}
                  data-testid="add-result"
                >
                  {queued ? <CheckIcon /> : <AddIcon />}
                </IconButton>
              </ResultRow>
            );
          })}
        </ResultsPanel>
      )}
    </SearchContainer>
  );
};

export default SearchBox;
