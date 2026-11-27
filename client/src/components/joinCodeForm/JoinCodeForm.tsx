import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import LockIcon from '@mui/icons-material/Lock';
import { Button, Card, CenteredScreen, ErrorText, TextInput } from '../ui/styled';
import { Form } from './styled';
import type { JoinCodeFormProps } from './types';

/** Asks for the code of a private room (the server verifies it). */
const JoinCodeForm: React.FC<JoinCodeFormProps> = ({ roomId, error, onSubmit }) => {
  const [code, setCode] = useState('');

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (code.trim()) onSubmit(code.trim().toUpperCase());
  };

  return (
    <CenteredScreen>
      <Card>
        <LockIcon fontSize="large" />
        <h1>Private room</h1>
        <p>
          <strong>{roomId}</strong> is private. Ask someone inside for the room code or an invite link.
        </p>
        <Form onSubmit={handleSubmit}>
          <TextInput
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="Room code"
            aria-label="Room code"
            maxLength={12}
            autoFocus
            autoComplete="off"
            data-testid="room-code-input"
          />
          <Button type="submit" disabled={!code.trim()} data-testid="room-code-submit">
            Join
          </Button>
        </Form>
        {error && <ErrorText role="alert">{error}</ErrorText>}
        <p>
          <Link to="/" style={{ color: 'inherit' }}>
            Back to the lobby
          </Link>
        </p>
      </Card>
    </CenteredScreen>
  );
};

export default JoinCodeForm;
