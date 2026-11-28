import React, { useState } from 'react';
import CheckIcon from '@mui/icons-material/Check';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditIcon from '@mui/icons-material/Edit';
import QueuePlayNextIcon from '@mui/icons-material/QueuePlayNext';
import ShuffleIcon from '@mui/icons-material/Shuffle';
import StarIcon from '@mui/icons-material/Star';
import VerticalAlignTopIcon from '@mui/icons-material/VerticalAlignTop';
import { usePlaylists } from '../../context/PlaylistContext';
import { colors } from '../../styles/theme';
import { formatDuration } from '../../utils/format';
import Song from '../song/Song';
import { Button, IconButton, Muted, TextInput } from '../ui/styled';
import { ActiveBadge, ContentHeader, ContentTitle, EditForm, EmptyState, ItemList, Summary } from './styled';
import { usePlayOnce } from './usePlayOnce';

/** Songs of the selected playlist: reorder, remove, play once, make it the DJ playlist. */
const PlaylistView: React.FC = () => {
  const { playlists, selected, rename, remove, activate, shuffle, removeItem, moveItem } = usePlaylists();
  const { playOnce, cancel, pendingId, pickedId } = usePlayOnce();
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  if (playlists.length === 0) {
    return (
      <EmptyState>
        You have no playlists yet. Search for songs above – the first one you add creates a playlist. Its songs play
        when you join the DJ rotation.
      </EmptyState>
    );
  }
  if (!selected) return <Muted>Loading the playlist…</Muted>;

  const items = selected.items;
  const totalMs = items.reduce((sum, item) => sum + item.durationMs, 0);

  const handleRename = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (name.trim() && (await rename(selected.id, name.trim()))) setRenaming(false);
  };

  const handleDelete = () => {
    if (window.confirm(`Delete the playlist "${selected.name}"?`)) void remove(selected.id);
  };

  const finishDrag = () => {
    setDragId(null);
    setDropIndex(null);
  };

  return (
    <>
      {renaming ? (
        <EditForm onSubmit={handleRename}>
          <TextInput
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Playlist name"
            aria-label="Playlist name"
            maxLength={40}
            autoFocus
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return;
              event.preventDefault(); // closes the form, not the drawer
              setRenaming(false);
            }}
            data-testid="playlist-name-input"
          />
          <Button type="submit" disabled={!name.trim()} data-testid="playlist-name-save">
            Save
          </Button>
          <Button type="button" $variant="ghost" onClick={() => setRenaming(false)}>
            Cancel
          </Button>
        </EditForm>
      ) : (
        <ContentHeader>
          <ContentTitle title={selected.name} data-testid="playlist-title">
            {selected.name}
          </ContentTitle>
          <IconButton
            type="button"
            onClick={() => {
              setName(selected.name);
              setRenaming(true);
            }}
            title="Rename"
          >
            <EditIcon fontSize="small" />
          </IconButton>
          <IconButton type="button" onClick={() => void shuffle(selected.id)} title="Shuffle" disabled={items.length < 2}>
            <ShuffleIcon fontSize="small" />
          </IconButton>
          <IconButton type="button" onClick={handleDelete} title="Delete playlist">
            <DeleteOutlineIcon fontSize="small" />
          </IconButton>
        </ContentHeader>
      )}

      {selected.isActive ? (
        <ActiveBadge>
          <StarIcon fontSize="small" /> Active – the DJ rotation plays from this playlist
        </ActiveBadge>
      ) : (
        <div>
          <Button type="button" $variant="ghost" onClick={() => void activate(selected.id)} data-testid="activate-playlist">
            <StarIcon fontSize="small" /> Use this playlist for DJing
          </Button>
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState>This playlist is empty. Search above to add songs.</EmptyState>
      ) : (
        <>
          <Summary>
            {items.length} {items.length === 1 ? 'song' : 'songs'} · {formatDuration(totalMs)} · drag to reorder
          </Summary>
          <ItemList data-testid="playlist-items">
            {items.map((item, index) => {
              const picked = pickedId === item.videoId;
              return (
                <Song
                  key={item.id}
                  item={item}
                  position={index + 1}
                  meta={item.channel}
                  highlighted={dropIndex === index && dragId !== item.id}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = 'move';
                    setDragId(item.id);
                  }}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDropIndex(index);
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (dragId && dragId !== item.id) void moveItem(dragId, index);
                    finishDrag();
                  }}
                  onDragEnd={finishDrag}
                  data-testid="playlist-item"
                  actions={
                    <>
                      <IconButton
                        type="button"
                        onClick={() => void (picked ? cancel() : playOnce(item))}
                        disabled={pendingId !== null}
                        $active={picked}
                        $activeColor={colors.accentBright}
                        title={picked ? 'Picked for your next turn – click to cancel' : 'Play once on your next DJ turn'}
                        aria-label={picked ? `Cancel playing ${item.title}` : `Play ${item.title} once`}
                      >
                        {picked ? <CheckIcon fontSize="small" /> : <QueuePlayNextIcon fontSize="small" />}
                      </IconButton>
                      {index > 0 && (
                        <IconButton
                          type="button"
                          onClick={() => void moveItem(item.id, 0)}
                          title="Move to the top (plays next)"
                          aria-label={`Move ${item.title} to the top`}
                        >
                          <VerticalAlignTopIcon fontSize="small" />
                        </IconButton>
                      )}
                      <IconButton
                        type="button"
                        onClick={() => void removeItem(item.id)}
                        title="Remove from playlist"
                        aria-label={`Remove ${item.title}`}
                      >
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </>
                  }
                />
              );
            })}
          </ItemList>
        </>
      )}
    </>
  );
};

export default PlaylistView;
