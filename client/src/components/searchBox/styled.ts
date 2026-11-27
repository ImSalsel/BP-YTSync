import styled from 'styled-components';
import { colors, fonts } from '../../styles/theme';

export const SearchContainer = styled.div`
  grid-area: search;
  position: relative;
  z-index: 10;
`;

export const SearchForm = styled.form`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 18px;
  border-radius: 24px;
  background-color: ${colors.panel};
  color: ${colors.muted};

  &:focus-within {
    outline: 2px solid ${colors.accentBright};
  }
`;

export const SearchInput = styled.input`
  flex: 1;
  min-width: 0;
  padding: 14px 0;
  border: none;
  outline: none;
  background: transparent;
  color: ${colors.text};
  font-family: ${fonts.body};
  font-size: 1.05rem;

  &::placeholder {
    color: ${colors.muted};
  }
`;

export const StatusText = styled.span`
  font-family: ${fonts.body};
  font-size: 0.85rem;
`;

export const ResultsPanel = styled.div`
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  right: 0;
  max-height: min(60vh, 520px);
  overflow-y: auto;
  padding: 8px;
  border: 1px solid ${colors.border};
  border-radius: 16px;
  background-color: ${colors.panel};
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
`;

export const ResultsHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4px 6px 8px;
  color: ${colors.muted};
  font-family: ${fonts.body};
  font-size: 0.85rem;
`;

export const ResultRow = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 8px;
  border-radius: 10px;

  &:hover {
    background-color: ${colors.raised};
  }
`;

export const ResultThumb = styled.img`
  width: 96px;
  aspect-ratio: 16 / 9;
  flex-shrink: 0;
  object-fit: cover;
  border-radius: 8px;
`;

export const ResultInfo = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  font-family: ${fonts.body};
`;

export const ResultTitle = styled.div`
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
`;

export const ResultMeta = styled.div`
  overflow: hidden;
  color: ${colors.muted};
  font-size: 0.85rem;
  white-space: nowrap;
  text-overflow: ellipsis;
`;
