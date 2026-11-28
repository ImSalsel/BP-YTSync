import React from 'react';
import LockIcon from '@mui/icons-material/Lock';
import MusicNoteIcon from '@mui/icons-material/MusicNote';
import PersonIcon from '@mui/icons-material/Person';
import { NowPlayingLine, RoomName, RoomTileContainer, TileHeader, UserCount } from './styled';
import type { RoomTileProps } from './types';

/** Only plain https URLs may end up inside CSS `url("…")`. */
const safeImageUrl = (url: string | undefined): string | null =>
  url && /^https:\/\/[^"'()\\\s]+$/.test(url) ? url : null;

const RoomTile: React.FC<RoomTileProps> = ({ room, onClick }) => (
  <RoomTileContainer
    type="button"
    onClick={onClick}
    $background={safeImageUrl(room.nowPlaying?.thumbnail)}
    data-testid="room-tile"
    aria-label={`${room.name}${room.isPrivate ? ', private' : ''}, ${room.userCount} listening`}
  >
    <TileHeader>
      <span>{room.isPrivate && <LockIcon fontSize="small" titleAccess="Private room" />}</span>
      <UserCount>
        {room.userCount} <PersonIcon fontSize="small" />
      </UserCount>
    </TileHeader>
    <RoomName>{room.name}</RoomName>
    {room.nowPlaying && (
      <NowPlayingLine title={`${room.nowPlaying.title} – DJ ${room.nowPlaying.djName}`}>
        <MusicNoteIcon fontSize="inherit" /> {room.nowPlaying.title}
      </NowPlayingLine>
    )}
  </RoomTileContainer>
);

export default RoomTile;
