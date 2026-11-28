import React, { useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import CheckIcon from '@mui/icons-material/Check';
import CloseIcon from '@mui/icons-material/Close';
import QueuePlayNextIcon from '@mui/icons-material/QueuePlayNext';
import type { VideoInfo } from '../../api/types';
import { usePlaylists } from '../../context/PlaylistContext';
import { useRoomContext } from '../../context/RoomContext';
import { ActionButton, ActionGroup } from './styled';
import { usePlayOnce } from './usePlayOnce';

interface SongActionsProps {
  video: VideoInfo;
  /** Bigger buttons with longer labels (link preview). */
  large?: boolean;
}

/** "+ Add" to the open playlist and "Play once" on the next DJ turn, with their states. */
const SongActions: React.FC<SongActionsProps> = ({ video, large = false }) => {
  const { selected, addVideo } = usePlaylists();
  const { showNotice } = useRoomContext();
  const { playOnce, cancel, pendingId, pickedId, effect } = usePlayOnce();
  const [adding, setAdding] = useState(false);

  const target = selected?.name ?? 'My playlist';
  const added = selected?.items.some((item) => item.videoId === video.videoId) ?? false;
  const picked = pickedId === video.videoId;

  const add = async () => {
    const hadPlaylist = selected !== null;
    setAdding(true);
    const playlist = await addVideo(video.videoId);
    setAdding(false);
    if (playlist && !hadPlaylist) showNotice(`Created "${playlist.name}" with "${video.title}".`, 'info');
  };

  let addLabel = large ? `Add to "${target}"` : 'Add';
  if (adding) addLabel = 'Adding…';
  if (added) addLabel = large ? `In "${target}"` : 'Added';

  return (
    <ActionGroup>
      <ActionButton
        type="button"
        $tone={added ? 'done' : 'add'}
        $large={large}
        onClick={() => void add()}
        disabled={added || adding}
        title={added ? `Already in "${target}"` : `Add to "${target}"`}
        aria-label={added ? `${video.title} is in ${target}` : `Add ${video.title} to ${target}`}
        data-testid="add-result"
        data-state={added ? 'added' : 'idle'}
      >
        {added ? <CheckIcon /> : <AddIcon />}
        <span className="label">{addLabel}</span>
      </ActionButton>

      {picked ? (
        <ActionButton
          type="button"
          $tone="picked"
          $large={large}
          onClick={() => void cancel()}
          disabled={pendingId !== null}
          title="Picked for your next turn – click to cancel"
          aria-label={`Cancel playing ${video.title}`}
          data-testid="play-once"
          data-state="picked"
        >
          <span className="on-hover">
            <CloseIcon />
            <span className="label">Cancel</span>
          </span>
          <span className="default">
            <CheckIcon />
            <span className="label">Picked</span>
          </span>
        </ActionButton>
      ) : (
        <ActionButton
          type="button"
          $tone="play"
          $large={large}
          onClick={() => void playOnce(video)}
          disabled={pendingId !== null}
          title={effect}
          aria-label={`Play ${video.title} once`}
          data-testid="play-once"
          data-state="idle"
        >
          <QueuePlayNextIcon />
          <span className="label">Play once</span>
        </ActionButton>
      )}
    </ActionGroup>
  );
};

export default SongActions;
