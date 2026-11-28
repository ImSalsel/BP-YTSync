import React from 'react';
import { formatDuration } from '../../utils/format';
import { Actions, Position, SongDetails, SongMeta, SongRow, SongTitle, Thumbnail } from './styled';
import type { SongProps } from './types';

/** One track in a list: position, thumbnail, title, duration and optional actions. */
const Song: React.FC<SongProps> = ({ item, position, meta, actions, highlighted = false, ...rowProps }) => (
  <SongRow $highlighted={highlighted} {...rowProps}>
    {position !== undefined && <Position>{position}</Position>}
    <Thumbnail src={item.thumbnail} alt="" loading="lazy" draggable={false} />
    <SongDetails>
      <SongTitle title={item.title}>{item.title}</SongTitle>
      <SongMeta>
        {formatDuration(item.durationMs)}
        {meta && <> · {meta}</>}
      </SongMeta>
    </SongDetails>
    {actions && <Actions>{actions}</Actions>}
  </SongRow>
);

export default Song;
