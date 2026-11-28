import { keyframes, styled } from 'styled-components';
import { colors, gradients, shadows } from '../../styles/theme';

export const TILE_WIDTH = '224px';
export const TILE_HEIGHT = '144px';

export const RoomTileContainer = styled.button<{ $cover: string | null; $tint: string }>`
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  width: ${TILE_WIDTH};
  height: ${TILE_HEIGHT};
  padding: 12px;
  overflow: hidden;
  border: 1px solid ${colors.hairline};
  border-radius: 16px;
  background-color: ${colors.panel};
  /* The cover of the playing song, otherwise a colour of its own for every room. */
  background-image: ${({ $cover, $tint }) =>
    $cover
      ? `linear-gradient(180deg, rgba(18, 17, 23, 0.55) 0%, rgba(18, 17, 23, 0.6) 30%, rgba(18, 17, 23, 0.95) 80%), url("${$cover}")`
      : `linear-gradient(140deg, color-mix(in srgb, ${$tint} 26%, ${colors.panel}) 0%, ${colors.panel} 75%)`};
  background-position: center;
  background-size: cover;
  color: ${colors.text};
  text-align: left;
  cursor: pointer;
  transition:
    transform 0.15s ease,
    border-color 0.15s ease,
    box-shadow 0.15s ease;

  &:hover {
    border-color: rgba(108, 99, 255, 0.7);
    box-shadow: ${shadows.glow};
    transform: translateY(-3px);
  }
`;

export const TileHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

export const TileBadges = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 22px;

  svg {
    font-size: 1rem;
    opacity: 0.85;
  }
`;

const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
`;

export const LiveBadge = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  background: ${gradients.primary};
  font-size: 0.66rem;
  font-weight: 700;
  letter-spacing: 0.8px;
  text-transform: uppercase;

  span {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background-color: #fff;
    animation: ${pulse} 1.6s ease-in-out infinite;
  }
`;

export const UserCount = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px 8px;
  border-radius: 999px;
  background-color: rgba(0, 0, 0, 0.45);
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;

  svg {
    font-size: 0.95rem;
  }
`;

export const TileBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
`;

export const RoomName = styled.div`
  overflow: hidden;
  font-size: 1.02rem;
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
`;

export const NowPlayingLine = styled.div`
  overflow: hidden;
  font-size: 0.78rem;
  white-space: nowrap;
  text-overflow: ellipsis;

  svg {
    vertical-align: -2px;
  }
`;

export const SubLine = styled.div`
  overflow: hidden;
  color: ${colors.muted};
  font-size: 0.75rem;
  white-space: nowrap;
  text-overflow: ellipsis;
`;
