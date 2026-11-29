import { css, keyframes, styled } from 'styled-components';

const bounce = keyframes`
  0%, 100% { transform: scaleY(1); }
  50% { transform: scaleY(0.4); }
`;

/** Each bar has its own tempo, so together they look like a live equalizer. */
const BAR_TIMING = [
  { duration: 1.05, delay: -0.2 },
  { duration: 1.35, delay: -0.65 },
  { duration: 0.9, delay: -0.4 },
];

export const LogoSvg = styled.svg<{ $animated: boolean }>`
  display: block;
  flex-shrink: 0;

  ${({ $animated }) =>
    $animated &&
    css`
      .bars rect {
        transform-box: fill-box;
        transform-origin: center;
        animation: ${bounce} 1s ease-in-out infinite;
      }

      ${BAR_TIMING.map(
        ({ duration, delay }, index) => css`
          .bars rect:nth-child(${index + 1}) {
            animation-duration: ${duration}s;
            animation-delay: ${delay}s;
          }
        `
      )}

      @media (prefers-reduced-motion: reduce) {
        .bars rect {
          animation: none;
        }
      }
    `}
`;
