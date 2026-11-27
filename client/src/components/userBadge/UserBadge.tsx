import React from 'react';
import LogoutIcon from '@mui/icons-material/Logout';
import { useAuth } from '../../context/AuthContext';
import Avatar from '../avatar/Avatar';
import { Button, IconButton } from '../ui/styled';
import { BadgeContainer, BadgeName } from './styled';

interface UserBadgeProps {
  /** Shown instead of the badge when nobody is signed in. */
  onSignIn?: () => void;
}

const UserBadge: React.FC<UserBadgeProps> = ({ onSignIn }) => {
  const { user, logout } = useAuth();

  if (!user) {
    return onSignIn ? (
      <Button type="button" $variant="ghost" onClick={onSignIn} data-testid="sign-in-button">
        Sign in
      </Button>
    ) : null;
  }

  return (
    <BadgeContainer data-testid="user-badge">
      <Avatar id={user.id} name={user.name} src={user.avatar} size={30} />
      <BadgeName title={user.provider === 'guest' ? 'Signed in as a guest' : 'Signed in with Google'}>
        {user.name}
      </BadgeName>
      <IconButton type="button" onClick={logout} title="Sign out" aria-label="Sign out">
        <LogoutIcon fontSize="small" />
      </IconButton>
    </BadgeContainer>
  );
};

export default UserBadge;
