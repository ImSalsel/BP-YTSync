import styled, { css } from 'styled-components';
import { colors, fonts, gradients, shadows } from '../../styles/theme';

/** Shared building blocks used across pages. */

type ButtonVariant = 'primary' | 'danger' | 'ghost';

const buttonVariants: Record<ButtonVariant, ReturnType<typeof css>> = {
  primary: css`
    border: none;
    background: ${gradients.primary};

    &:hover:not(:disabled) {
      background: ${gradients.primaryHover};
      box-shadow: ${shadows.glow};
    }
  `,
  danger: css`
    border: none;
    background: ${colors.danger};

    &:hover:not(:disabled) {
      background: #d13a3f;
    }
  `,
  ghost: css`
    border: 1px solid ${colors.border};
    background: ${colors.raised};

    &:hover:not(:disabled) {
      border-color: #4a4958;
      background: ${colors.raisedHover};
    }
  `,
};

export const Button = styled.button<{ $variant?: ButtonVariant }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 18px;
  border-radius: 10px;
  cursor: pointer;
  color: ${colors.text};
  font-family: ${fonts.body};
  font-size: 0.92rem;
  font-weight: 600;
  transition:
    background 0.2s ease,
    box-shadow 0.2s ease,
    opacity 0.2s ease,
    transform 0.1s ease;

  ${({ $variant = 'primary' }) => buttonVariants[$variant]}

  &:active:not(:disabled) {
    transform: translateY(1px);
  }

  &:disabled {
    opacity: 0.45;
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
  border-radius: 10px;
  cursor: pointer;
  background: ${({ $active, $activeColor }) =>
    $active ? `color-mix(in srgb, ${$activeColor ?? colors.text} 18%, transparent)` : 'transparent'};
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
  border-radius: 10px;
  background-color: ${colors.panel};
  color: ${colors.text};
  font-family: ${fonts.body};
  font-size: 1rem;
  outline: none;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;

  &:focus {
    border-color: ${colors.accentBright};
    box-shadow: 0 0 0 3px ${colors.accentSoft};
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
  border: 1px solid ${colors.hairline};
  border-radius: 20px;
  background-color: ${colors.background};
  box-shadow: ${shadows.panel};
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
