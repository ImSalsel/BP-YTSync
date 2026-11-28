import styled from 'styled-components';
import { colors, fonts } from '../../styles/theme';

/** Shared building blocks used across pages. */

export const Button = styled.button<{ $variant?: 'primary' | 'danger' | 'ghost' }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 18px;
  border: ${({ $variant }) => ($variant === 'ghost' ? `1px solid ${colors.border}` : 'none')};
  border-radius: 8px;
  cursor: pointer;
  color: ${colors.text};
  font-family: ${fonts.display};
  font-size: 0.9rem;
  background-color: ${({ $variant }) =>
    $variant === 'danger' ? colors.danger : $variant === 'ghost' ? colors.raised : colors.success};
  transition: background-color 0.2s ease, opacity 0.2s ease;

  &:hover:not(:disabled) {
    background-color: ${({ $variant }) =>
      $variant === 'danger' ? '#b8242c' : $variant === 'ghost' ? colors.raisedHover : colors.successHover};
  }

  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
`;

export const IconButton = styled.button<{ $active?: boolean; $activeColor?: string }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 36px;
  height: 36px;
  padding: 0 8px;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  background: ${({ $active }) => ($active ? colors.raisedHover : 'transparent')};
  color: ${({ $active, $activeColor }) => ($active && $activeColor ? $activeColor : colors.text)};
  font-family: ${fonts.body};
  font-size: 0.95rem;
  transition: background-color 0.2s ease, transform 0.15s ease;

  &:hover:not(:disabled) {
    background: ${colors.raisedHover};
  }

  &:active:not(:disabled) {
    transform: scale(0.95);
  }

  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
`;

export const TextInput = styled.input`
  width: 100%;
  padding: 10px 14px;
  border: 1px solid ${colors.border};
  border-radius: 8px;
  background-color: ${colors.panel};
  color: ${colors.text};
  font-family: ${fonts.body};
  font-size: 1rem;
  outline: none;

  &:focus {
    border-color: ${colors.accentBright};
  }

  &::placeholder {
    color: ${colors.muted};
  }
`;

export const Muted = styled.span`
  color: ${colors.muted};
  font-family: ${fonts.body};
  font-size: 0.85rem;
`;

export const ErrorText = styled.p`
  margin: 8px 0 0;
  color: #ff8a8f;
  font-family: ${fonts.body};
  font-size: 0.9rem;
`;

/** Full-screen centered card (loading, errors, sign-in gate, room code). */
export const CenteredScreen = styled.div`
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background-color: ${colors.panel};
`;

export const Card = styled.div`
  width: min(420px, 100%);
  padding: 28px;
  border-radius: 16px;
  background-color: ${colors.background};
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  text-align: center;

  h1,
  h2 {
    margin: 0 0 12px;
    font-size: 1.3rem;
  }

  p {
    font-family: ${fonts.body};
    color: ${colors.muted};
    line-height: 1.5;
  }
`;
