import { keyframes, styled } from 'styled-components';
import { colors, fonts, gradients } from '../../styles/theme';

export const NoVideoContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 18px;
  width: 100%;
  height: 100%;
  padding: 24px;
  border-radius: 24px;
  background:
    radial-gradient(ellipse at 50% 45%, rgba(108, 99, 255, 0.14), transparent 60%),
    ${colors.panel};
  color: ${colors.text};
  text-align: center;
`;

const bounce = keyframes`
  0%, 100% { transform: scaleY(0.25); }
  50% { transform: scaleY(1); }
`;

export const Equalizer = styled.div`
  display: flex;
  align-items: flex-end;
  gap: 6px;
  height: 56px;

  span {
    width: 8px;
    height: 100%;
    border-radius: 4px;
    background: ${gradients.primary};
    opacity: 0.85;
    transform-origin: bottom;
    animation: ${bounce} 1.2s ease-in-out infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    span {
      animation: none;
      transform: scaleY(0.5);
    }
  }
`;

export const Title = styled.div`
  font-family: ${fonts.display};
  font-size: clamp(1.05rem, 2.2vw, 1.5rem);
`;

export const Hint = styled.p`
  max-width: 420px;
  margin: 0;
  color: ${colors.muted};
  font-size: 0.9rem;
  line-height: 1.5;
`;
