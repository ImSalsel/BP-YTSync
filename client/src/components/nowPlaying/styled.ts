import styled from 'styled-components';
import { colors, fonts } from '../../styles/theme';

/** The bar is its own query container – it shares the row with the playlist button. */
export const NowPlayingContainer = styled.div`
  position: relative;
  isolation: isolate;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  border: 1px solid ${colors.hairline};
  border-radius: 24px;
  background-color: ${colors.panel};
  container-type: inline-size;
`;

/** Blurred cover of the current song behind the bar. */
export const Ambient = styled.div`
  position: absolute;
  inset: -40px;
  z-index: -1;
  background-position: center;
  background-size: cover;
  filter: blur(36px) saturate(1.5);
  opacity: 0.22;
  transition: background-image 0.6s ease;
`;

export const Layout = styled.div`
  display: grid;
  grid-template-areas: 'thumb info actions volume';
  grid-template-columns: auto minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 10px 16px;
  padding: 12px 16px;

  @container (max-width: 640px) {
    grid-template-areas:
      'thumb info'
      'actions volume';
    grid-template-columns: auto minmax(0, 1fr);
  }
`;

export const Thumb = styled.img`
  grid-area: thumb;
  width: 92px;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: 10px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.45);

  @container (max-width: 640px) {
    width: 72px;
  }
`;

export const ThumbPlaceholder = styled.div`
  grid-area: thumb;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 92px;
  aspect-ratio: 16 / 9;
  border-radius: 10px;
  background-color: ${colors.raised};
  color: ${colors.muted};

  @container (max-width: 640px) {
    width: 72px;
  }
`;

export const Info = styled.div`
  grid-area: info;
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
`;

export const Title = styled.div`
  overflow: hidden;
  font-size: 0.98rem;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
`;

export const Meta = styled.div`
  overflow: hidden;
  color: ${colors.muted};
  font-family: ${fonts.body};
  font-size: 0.84rem;
  white-space: nowrap;
  text-overflow: ellipsis;

  strong {
    color: ${colors.text};
    font-weight: 500;
  }
`;

export const Actions = styled.div`
  grid-area: actions;
  display: flex;
  align-items: center;
  gap: 4px;
`;

/** Woot / meh as one segmented pill. */
export const VoteGroup = styled.div`
  display: flex;
  gap: 2px;
  padding: 2px;
  border-radius: 12px;
  background-color: rgba(255, 255, 255, 0.05);

  button {
    font-variant-numeric: tabular-nums;
  }
`;

export const VolumeArea = styled.div`
  grid-area: volume;
  justify-self: end;
`;
