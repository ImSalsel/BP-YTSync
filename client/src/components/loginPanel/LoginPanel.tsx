import React, { useState } from 'react';
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import { useAuth } from '../../context/AuthContext';
import { Button, ErrorText, Muted, TextInput } from '../ui/styled';
import { Divider, GuestForm, PanelContainer } from './styled';
import type { LoginPanelProps } from './types';

const LoginPanel: React.FC<LoginPanelProps> = ({ title = 'Sign in', onSuccess }) => {
  const { serverConfig, configError, loginWithGoogle, loginAsGuest } = useAuth();
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const attempt = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      onSuccess?.();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleGuestSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (nickname.trim()) void attempt(() => loginAsGuest(nickname.trim()));
  };

  if (configError) {
    return (
      <PanelContainer>
        <h2>{title}</h2>
        <ErrorText role="alert">{configError}</ErrorText>
      </PanelContainer>
    );
  }

  if (!serverConfig) {
    return (
      <PanelContainer>
        <Muted>Loading…</Muted>
      </PanelContainer>
    );
  }

  const { googleClientId, guestLoginEnabled } = serverConfig;

  return (
    <PanelContainer data-testid="login-panel">
      <h2>{title}</h2>

      {googleClientId && (
        <GoogleOAuthProvider clientId={googleClientId}>
          <GoogleLogin
            theme="filled_black"
            shape="pill"
            onSuccess={(response) => {
              if (response.credential) {
                void attempt(() => loginWithGoogle(response.credential as string));
              } else {
                setError('Google did not return a credential.');
              }
            }}
            onError={() => setError('Google sign-in failed.')}
          />
        </GoogleOAuthProvider>
      )}

      {googleClientId && guestLoginEnabled && <Divider>or</Divider>}

      {guestLoginEnabled && (
        <GuestForm onSubmit={handleGuestSubmit}>
          <TextInput
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            placeholder="Your nickname"
            aria-label="Nickname"
            maxLength={24}
            autoFocus={!googleClientId}
            data-testid="guest-name-input"
          />
          <Button type="submit" disabled={busy || nickname.trim().length < 2} data-testid="guest-login-button">
            Continue as guest
          </Button>
        </GuestForm>
      )}

      {!googleClientId && !guestLoginEnabled && (
        <ErrorText>No sign-in method is enabled on the server.</ErrorText>
      )}
      {error && <ErrorText role="alert">{error}</ErrorText>}
    </PanelContainer>
  );
};

export default LoginPanel;
