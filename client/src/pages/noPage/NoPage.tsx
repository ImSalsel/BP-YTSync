import React from 'react';
import { Link } from 'react-router-dom';
import { Card, CenteredScreen } from '../../components/ui/styled';

const NoPage: React.FC = () => (
  <CenteredScreen>
    <Card>
      <h1>404 – Page not found</h1>
      <p>
        <Link to="/" style={{ color: 'inherit' }}>
          Back to the lobby
        </Link>
      </p>
    </Card>
  </CenteredScreen>
);

export default NoPage;
