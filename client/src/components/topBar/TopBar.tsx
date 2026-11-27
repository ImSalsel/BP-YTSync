import React from 'react';
import { useNavigate } from 'react-router-dom';
import LockIcon from '@mui/icons-material/Lock';
import PersonIcon from '@mui/icons-material/Person';
import homeIcon from '../../assets/homeIcon.svg';
import { useRoomContext } from '../../context/RoomContext';
import CodeDisplay from '../codeDisplay/CodeDisplay';
import UserBadge from '../userBadge/UserBadge';
import { ConnectionWarning, HomeButton, RoomName, Spacer, TopBarContainer, UserCount } from './styled';

const TopBar: React.FC = () => {
  const navigate = useNavigate();
  const { roomId, state, roomCode, connected } = useRoomContext();

  return (
    <TopBarContainer>
      <HomeButton type="button" onClick={() => navigate('/')} aria-label="Back to the lobby" title="Back to the lobby">
        <img src={homeIcon} alt="" />
      </HomeButton>
      <RoomName data-testid="room-name">
        {state?.isPrivate && <LockIcon fontSize="small" titleAccess="Private room" />}
        {state?.name ?? roomId}
      </RoomName>
      <UserCount title="People in the room">
        {state?.users.length ?? 0} <PersonIcon />
      </UserCount>
      {!connected && <ConnectionWarning role="status">Reconnecting…</ConnectionWarning>}
      <Spacer />
      {roomCode && <CodeDisplay roomId={roomId} code={roomCode} />}
      <UserBadge />
    </TopBarContainer>
  );
};

export default TopBar;
