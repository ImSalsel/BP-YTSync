import React from 'react';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { formatDuration } from '../../utils/format';
import { IconButton } from '../ui/styled';
import { Position, SongDetails, SongMeta, SongRow, SongTitle, Thumbnail } from './styled';
import type { SongProps } from './types';

const Song: React.FC<SongProps> = ({ item, position, canRemove, onRemove }) => (
  <SongRow data-testid="queue-item">
    <Position>{position}</Position>
    <Thumbnail src={item.thumbnail} alt="" loading="lazy" />
    <SongDetails>
      <SongTitle title={item.title}>{item.title}</SongTitle>
      <SongMeta>
        {formatDuration(item.durationMs)} · added by {item.addedBy.name}
      </SongMeta>
    </SongDetails>
    {canRemove && (
      <IconButton type="button" onClick={onRemove} title="Remove from queue" aria-label={`Remove ${item.title}`}>
        <DeleteOutlineIcon fontSize="small" />
      </IconButton>
    )}
  </SongRow>
);

export default Song;
