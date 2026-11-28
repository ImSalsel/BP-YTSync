import React, { useState } from 'react';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import MusicNoteIcon from '@mui/icons-material/MusicNote';
import SkipNextIcon from '@mui/icons-material/SkipNext';
import ThumbDownIcon from '@mui/icons-material/ThumbDown';
import ThumbUpIcon from '@mui/icons-material/ThumbUp';
import { usePlaylists } from '../../context/PlaylistContext';
import { useRoomContext } from '../../context/RoomContext';
import { colors } from '../../styles/theme';
import { safeImageUrl } from '../../utils/format';
import TimeBar from '../timeBar/TimeBar';
import { IconButton } from '../ui/styled';
import VolumeControl from '../volumeControl/VolumeControl';
import {
  Actions,
  Ambient,
  Info,
  Layout,
  Meta,
  NowPlayingContainer,
  Thumb,
  ThumbPlaceholder,
  Title,
  VolumeArea,
  VoteGroup,
} from './styled';
import type { NowPlayingProps } from './types';

const NowPlaying: React.FC<NowPlayingProps> = ({ volume, muted, onVolumeChange, onMutedChange }) => {
  const { state, myVote, canSkip, vote, skip, getServerNow, showNotice } = useRoomContext();
  const { enabled: canGrab, addVideo } = usePlaylists();
  const [grabbing, setGrabbing] = useState(false);
  const playback = state?.playback ?? null;
  const cover = safeImageUrl(playback?.item.thumbnail);

  /** Saves the playing song to the open playlist (plug.dj's "grab"). */
  const grab = async () => {
    if (!playback) return;
    setGrabbing(true);
    const playlist = await addVideo(playback.item.videoId);
    setGrabbing(false);
    if (playlist) showNotice(`Saved "${playback.item.title}" to ${playlist.name}.`, 'info');
  };

  return (
    <NowPlayingContainer data-testid="now-playing">
      {cover && <Ambient style={{ backgroundImage: `url("${cover}")` }} aria-hidden="true" />}
      <Layout>
        {playback ? (
          <>
            <Thumb src={playback.item.thumbnail} alt="" />
            <Info>
              <Title title={playback.item.title}>{playback.item.title}</Title>
              <Meta>
                {playback.item.channel && `${playback.item.channel} · `}DJ <strong>{playback.item.addedBy.name}</strong>
              </Meta>
              <TimeBar
                startedAt={playback.startedAt}
                durationMs={playback.item.durationMs}
                getServerNow={getServerNow}
              />
            </Info>
            <Actions>
              <VoteGroup>
                <IconButton
                  type="button"
                  onClick={() => void vote('woot')}
                  $active={myVote === 'woot'}
                  $activeColor={colors.woot}
                  title="Woot – I like this"
                  aria-pressed={myVote === 'woot'}
                  data-testid="woot"
                >
                  <ThumbUpIcon fontSize="small" /> {playback.woots.length}
                </IconButton>
                <IconButton
                  type="button"
                  onClick={() => void vote('meh')}
                  $active={myVote === 'meh'}
                  $activeColor={colors.meh}
                  title="Meh – enough mehs skip the song"
                  aria-pressed={myVote === 'meh'}
                  data-testid="meh"
                >
                  <ThumbDownIcon fontSize="small" /> {playback.mehs.length}
                </IconButton>
              </VoteGroup>
              {canGrab && (
                <IconButton
                  type="button"
                  onClick={() => void grab()}
                  disabled={grabbing}
                  title="Grab – save this song to your playlist"
                  data-testid="grab"
                >
                  <FavoriteBorderIcon fontSize="small" />
                </IconButton>
              )}
              {canSkip && (
                <IconButton type="button" onClick={() => void skip()} title="Skip this song" data-testid="skip">
                  <SkipNextIcon />
                </IconButton>
              )}
            </Actions>
          </>
        ) : (
          <>
            <ThumbPlaceholder aria-hidden="true">
              <MusicNoteIcon />
            </ThumbPlaceholder>
            <Info>
              <Title>No song playing</Title>
              <Meta>Join the DJ rotation to start the music.</Meta>
            </Info>
          </>
        )}
        <VolumeArea>
          <VolumeControl volume={volume} muted={muted} onVolumeChange={onVolumeChange} onMutedChange={onMutedChange} />
        </VolumeArea>
      </Layout>
    </NowPlayingContainer>
  );
};

export default NowPlaying;
