import { SERVER_URL } from '../config';
import type { ServerConfig, Session } from './types';

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(`${SERVER_URL}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    });
  } catch {
    throw new Error('Cannot reach the server. Is it running?');
  }
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) {
    throw new Error(body.error ?? `Request failed (${response.status}).`);
  }
  return body as T;
};

export const fetchServerConfig = () => request<ServerConfig>('/api/config');

export const signInWithGoogle = (credential: string) =>
  request<Session>('/api/auth/google', { method: 'POST', body: JSON.stringify({ credential }) });

export const signInAsGuest = (name: string) =>
  request<Session>('/api/auth/guest', { method: 'POST', body: JSON.stringify({ name }) });
