import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import LoginPanel from '../loginPanel/LoginPanel';
import { Card, CenteredScreen } from '../ui/styled';

/**
 * Rooms require a signed-in user. Instead of bouncing visitors (e.g. someone who
 * opened an invite link) back to the lobby, ask them to sign in right here.
 */
const PrivateRoute: React.FC = () => {
  const { isAuthenticated } = useAuth();

  if (isAuthenticated) return <Outlet />;

  return (
    <CenteredScreen>
      <Card style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <LoginPanel title="Sign in to join the room" />
        <p>
          <Link to="/" style={{ color: 'inherit' }}>
            Back to the lobby
          </Link>
        </p>
      </Card>
    </CenteredScreen>
  );
};

export default PrivateRoute;
