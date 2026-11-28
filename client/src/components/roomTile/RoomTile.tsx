import React from 'react';
import LockIcon from '@mui/icons-material/Lock';
import MusicNoteIcon from '@mui/icons-material/MusicNote';
import PersonIcon from '@mui/icons-material/Person';
import { colorFor, safeImageUrl } from '../../utils/format';
import {
  LiveBadge,
  NowPlayingLine,
  RoomName,
  RoomTileContainer,
  SubLine,
  TileBadges,
  TileBody,
  TileHeader,
  UserCount,
} from './styled';
import type { RoomTileProps } from './types';

const RoomTile: React.FC<RoomTileProps> = ({ room, onClick }) => {
  const playing = room.nowPlaying;

  return (
    <RoomTileContainer
      type="button"
      onClick={onClick}
      $cover={safeImageUrl(playing?.thumbnail)}
      $tint={colorFor(room.id)}
      data-testid="room-tile"
      aria-label={`${room.name}${room.isPrivate ? ', private' : ''}, ${room.userCount} listening`}
    >
      <TileHeader>
        <TileBadges>
          {playing && (
            <LiveBadge>
              <span /> Live
            </LiveBadge>
          )}
          {room.isPrivate && <LockIcon fontSize="small" titleAccess="Private room" />}
        </TileBadges>
        <UserCount title="Listening now">
          {room.userCount} <PersonIcon />
        </UserCount>
      </TileHeader>
      <TileBody>
        <RoomName>{room.name}</RoomName>
        {playing ? (
          <>
            <NowPlayingLine title={playing.title}>
              <MusicNoteIcon fontSize="inherit" /> {playing.title}
            </NowPlayingLine>
            <SubLine>
              DJ {playing.djName}
              {room.djCount > 1 && ` · ${room.djCount - 1} waiting`}
            </SubLine>
          </>
        ) : (
          <SubLine>Nobody is DJing yet</SubLine>
        )}
      </TileBody>
    </RoomTileContainer>
  );
};

export default RoomTile;
