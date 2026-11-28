import React from 'react';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import type { VideoInfo } from '../../api/types';
import { usePlaylists } from '../../context/PlaylistContext';
import { formatDuration } from '../../utils/format';
import Song from '../song/Song';
import { IconButton } from '../ui/styled';
import SongActions from './SongActions';
import {
  ContentHeader,
  ContentTitle,
  EmptyState,
  ItemList,
  LinkInfo,
  LinkPreview,
  Summary,
  TargetPicker,
} from './styled';
import { usePlayOnce } from './usePlayOnce';

export interface SearchResultsProps {
  /** A pasted link shows one big preview, a text search a list. */
  kind: 'link' | 'query';
  query: string;
  results: VideoInfo[];
  error: string | null;
  onBack: () => void;
}

const SearchResults: React.FC<SearchResultsProps> = ({ kind, query, results, error, onBack }) => {
  const { playlists, selected, select } = usePlaylists();
  const { staysInRotation } = usePlayOnce();
  const preview = kind === 'link' && results.length === 1 ? results[0] : null;

  return (
    <>
      <ContentHeader>
        <IconButton type="button" onClick={onBack} title="Back to the playlist" aria-label="Back to the playlist">
          <ArrowBackIcon fontSize="small" />
        </IconButton>
        <ContentTitle title={query}>{kind === 'link' ? 'From the link' : <>Results for &quot;{query}&quot;</>}</ContentTitle>
        <TargetPicker>
          Add to
          {playlists.length > 0 ? (
            <select
              value={selected?.id ?? ''}
              onChange={(event) => select(event.target.value)}
              aria-label="Playlist to add songs to"
              data-testid="target-playlist"
            >
              {playlists.map((playlist) => (
                <option key={playlist.id} value={playlist.id}>
                  {playlist.isActive ? '★ ' : ''}
                  {playlist.name}
                </option>
              ))}
            </select>
          ) : (
            <strong>a new &quot;My playlist&quot;</strong>
          )}
        </TargetPicker>
      </ContentHeader>

      {error ? (
        <EmptyState>{error}</EmptyState>
      ) : preview ? (
        <LinkPreview data-testid="link-preview">
          <img src={preview.thumbnail} alt="" />
          <LinkInfo>
            <h4>{preview.title}</h4>
            <Summary>
              {preview.channel} · {formatDuration(preview.durationMs)}
            </Summary>
            <SongActions video={preview} large />
          </LinkInfo>
        </LinkPreview>
      ) : (
        <ItemList data-testid="search-results">
          {results.map((video) => (
            <Song
              key={video.videoId}
              item={video}
              meta={video.channel}
              data-testid="search-result"
              actions={<SongActions video={video} />}
            />
          ))}
        </ItemList>
      )}

      {!error && (
        <Summary>
          <strong>Play once</strong> plays the song on your next DJ turn without saving it
          {staysInRotation ? ' – then your playlist continues.' : ' – you are in the waitlist just for that song.'}
        </Summary>
      )}
    </>
  );
};

export default SearchResults;
