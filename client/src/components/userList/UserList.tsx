import React from 'react';
import HeadphonesIcon from '@mui/icons-material/Headphones';
import StarIcon from '@mui/icons-material/Star';
import ThumbDownIcon from '@mui/icons-material/ThumbDown';
import ThumbUpIcon from '@mui/icons-material/ThumbUp';
import { useRoomContext } from '../../context/RoomContext';
import { colors } from '../../styles/theme';
import Avatar from '../avatar/Avatar';
import { Badges, UserName, UserRow, UsersContainer } from './styled';

const UserList: React.FC = () => {
  const { state, user: me } = useRoomContext();
  if (!state) return null;
  const playback = state.playback;

  return (
    <UsersContainer data-testid="user-list">
      {state.users.map((user) => (
        <UserRow key={user.id}>
          <Avatar name={user.name} id={user.id} src={user.avatar} size={32} />
          <UserName>
            {user.name}
            {user.id === me?.id && ' (you)'}
          </UserName>
          <Badges>
            {user.id === state.ownerId && <StarIcon titleAccess="Room owner" style={{ color: '#f5c518' }} />}
            {playback?.item.addedBy.id === user.id && <HeadphonesIcon titleAccess="Current DJ" />}
            {playback?.woots.includes(user.id) && <ThumbUpIcon titleAccess="Woot" style={{ color: colors.woot }} />}
            {playback?.mehs.includes(user.id) && <ThumbDownIcon titleAccess="Meh" style={{ color: colors.meh }} />}
          </Badges>
        </UserRow>
      ))}
    </UsersContainer>
  );
};

export default UserList;
