import styled from 'styled-components';
import { breakpoints, colors, fonts, gradients } from '../../styles/theme';

const DRAWER_TRANSITION = '0.3s';

/** Dims the video around the open drawer; clicking it closes the drawer. */
export const Backdrop = styled.div<{ $open: boolean }>`
  position: absolute;
  inset: 0;
  z-index: 4;
  background: linear-gradient(to bottom, rgba(0, 0, 0, 0.05), rgba(0, 0, 0, 0.45));
  opacity: ${({ $open }) => ($open ? 1 : 0)};
  pointer-events: ${({ $open }) => ($open ? 'auto' : 'none')};
  transition: opacity ${DRAWER_TRANSITION} ease;

  @media (max-width: ${breakpoints.narrow}) {
    position: fixed;
    z-index: 899;
    background: rgba(0, 0, 0, 0.5);
  }
`;

/**
 * Slides up over the video, but leaves its top and sides visible so you still see what
 * plays (on narrow screens: a bottom sheet over the whole page).
 */
export const DrawerContainer = styled.section<{ $open: boolean }>`
  position: absolute;
  top: clamp(56px, 14%, 120px);
  left: clamp(24px, 6%, 72px);
  right: clamp(24px, 6%, 72px);
  bottom: 0;
  z-index: 5;
  display: flex;
  flex-direction: column;
  border: 1px solid ${colors.border};
  border-bottom: none;
  border-radius: 20px 20px 0 0;
  background-color: ${colors.panel};
  box-shadow: 0 -12px 40px rgba(0, 0, 0, 0.55);
  font-family: ${fonts.body};
  transform: translateY(${({ $open }) => ($open ? '0' : 'calc(100% + 24px)')});
  /* Hidden content must not be reachable with Tab once the drawer is closed. */
  visibility: ${({ $open }) => ($open ? 'visible' : 'hidden')};
  transition:
    transform ${DRAWER_TRANSITION} ease,
    visibility 0s linear ${({ $open }) => ($open ? '0s' : DRAWER_TRANSITION)};

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }

  @media (max-width: ${breakpoints.narrow}) {
    position: fixed;
    inset: auto 0 0;
    z-index: 900;
    height: 85vh;
  }
`;

export const DrawerHeader = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 12px 12px 18px;
  border-bottom: 1px solid ${colors.border};
`;

export const DrawerTitle = styled.h2`
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 0.95rem;
  font-weight: normal;
  white-space: nowrap;

  @media (max-width: 600px) {
    span {
      display: none;
    }
  }
`;

export const SearchForm = styled.form`
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 0 14px;
  border-radius: 20px;
  background-color: ${colors.raised};
  color: ${colors.muted};

  &:focus-within {
    outline: 2px solid ${colors.accentBright};
  }
`;

export const SearchInput = styled.input`
  flex: 1;
  min-width: 0;
  padding: 10px 0;
  border: none;
  outline: none;
  background: transparent;
  color: ${colors.text};
  font-family: ${fonts.body};
  font-size: 0.95rem;

  &::placeholder {
    color: ${colors.muted};
  }
`;

export const StatusText = styled.span`
  font-size: 0.8rem;
  white-space: nowrap;
`;

export const ClearButton = styled.button`
  display: inline-flex;
  padding: 2px;
  border: none;
  border-radius: 50%;
  background: none;
  color: ${colors.muted};
  cursor: pointer;

  &:hover {
    color: ${colors.text};
  }
`;

export const SearchButton = styled.button`
  height: 32px;
  margin-right: -8px;
  padding: 0 14px;
  border: none;
  border-radius: 16px;
  background: ${gradients.primary};
  color: ${colors.text};
  font-family: ${fonts.body};
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: ${gradients.primaryHover};
  }

  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
`;

/** "Add to: [playlist]" picker above the results. */
export const TargetPicker = styled.label`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: ${colors.muted};
  font-size: 0.82rem;

  select {
    max-width: 200px;
    padding: 5px 8px;
    border: 1px solid ${colors.border};
    border-radius: 8px;
    background-color: ${colors.raised};
    color: ${colors.text};
    font-family: ${fonts.body};
    font-size: 0.85rem;
  }
`;

export const ActionGroup = styled.div`
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
`;

type ActionTone = 'add' | 'play' | 'done' | 'picked';

const actionColors: Record<ActionTone, { border: string; background: string; color: string; hover: string }> = {
  add: { border: colors.border, background: 'transparent', color: colors.text, hover: colors.raisedHover },
  play: {
    border: 'rgba(108, 99, 255, 0.7)',
    background: colors.accentSoft,
    color: '#dcdaff',
    hover: 'rgba(108, 99, 255, 0.3)',
  },
  done: { border: 'transparent', background: 'transparent', color: colors.woot, hover: 'transparent' },
  picked: { border: 'transparent', background: gradients.primary, color: colors.text, hover: gradients.primaryHover },
};

/** Pill button with an icon and a label: "+ Add", "Play once", "✓ Added", "✓ Picked". */
export const ActionButton = styled.button<{ $tone: ActionTone; $large?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: ${({ $large }) => ($large ? '40px' : '32px')};
  padding: 0 ${({ $large }) => ($large ? '18px' : '12px')};
  border: 1px solid ${({ $tone }) => actionColors[$tone].border};
  border-radius: 999px;
  background: ${({ $tone }) => actionColors[$tone].background};
  color: ${({ $tone }) => actionColors[$tone].color};
  font-family: ${fonts.body};
  font-size: ${({ $large }) => ($large ? '0.92rem' : '0.82rem')};
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.15s ease;

  svg {
    font-size: ${({ $large }) => ($large ? '20px' : '18px')};
  }

  &:hover:not(:disabled) {
    background: ${({ $tone }) => actionColors[$tone].hover};
  }

  &:disabled {
    cursor: default;
    opacity: ${({ $tone }) => ($tone === 'done' ? 1 : 0.5)};
  }

  /* "✓ Picked" turns into "✕ Cancel" on hover. */
  .on-hover {
    display: none;
  }
  &:hover:not(:disabled) .on-hover {
    display: inline-flex;
  }
  &:hover:not(:disabled) .on-hover + .default {
    display: none;
  }

  .on-hover,
  .default {
    align-items: center;
    gap: 6px;
  }
  .default {
    display: inline-flex;
  }

  @media (max-width: 600px) {
    padding: 0 10px;

    .label {
      display: none;
    }
  }
`;

export const LinkPreview = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 18px;
  padding: 14px;
  border-radius: 14px;
  background-color: ${colors.raised};

  img {
    width: 240px;
    max-width: 100%;
    aspect-ratio: 16 / 9;
    object-fit: cover;
    border-radius: 10px;
  }
`;

export const LinkInfo = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  min-width: 220px;

  h4 {
    margin: 0;
    font-size: 1.05rem;
    font-weight: normal;
    line-height: 1.35;
  }
`;

export const DrawerBody = styled.div`
  display: grid;
  grid-template-columns: 210px minmax(0, 1fr);
  flex: 1;
  min-height: 0;

  @media (max-width: ${breakpoints.narrow}) {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }
`;

export const Sidebar = styled.nav`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 10px;
  border-right: 1px solid ${colors.border};

  @media (max-width: ${breakpoints.narrow}) {
    flex-direction: row;
    overflow-x: auto;
    overflow-y: hidden;
    padding: 8px 12px;
    border-right: none;
    border-bottom: 1px solid ${colors.border};
  }
`;

export const SidebarTitle = styled.div`
  padding: 0 10px 6px;
  color: ${colors.muted};
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 1.2px;
  text-transform: uppercase;

  @media (max-width: ${breakpoints.narrow}) {
    display: none;
  }
`;

export const PlaylistButton = styled.button<{ $selected?: boolean }>`
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 10px;
  border: none;
  border-radius: 10px;
  background-color: ${({ $selected }) => ($selected ? colors.raisedHover : 'transparent')};
  color: ${({ $selected }) => ($selected ? colors.text : colors.muted)};
  font-family: ${fonts.body};
  font-size: 0.9rem;
  text-align: left;
  cursor: pointer;

  &:hover {
    background-color: ${colors.raised};
    color: ${colors.text};
  }

  svg {
    flex-shrink: 0;
  }

  @media (max-width: ${breakpoints.narrow}) {
    width: auto;
    max-width: 220px;
  }
`;

export const PlaylistName = styled.span`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
`;

export const PlaylistCount = styled.span`
  color: ${colors.muted};
  font-size: 0.78rem;
`;

export const ActiveStar = styled.span<{ $active: boolean }>`
  display: inline-flex;
  color: ${({ $active }) => ($active ? colors.star : 'transparent')};
`;

export const Content = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 16px 16px;
`;

export const ContentHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
`;

export const ContentTitle = styled.h3`
  flex: 1;
  min-width: 120px;
  margin: 0;
  overflow: hidden;
  font-size: 1.05rem;
  font-weight: normal;
  white-space: nowrap;
  text-overflow: ellipsis;
`;

export const ActiveBadge = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  color: ${colors.star};
  font-size: 0.85rem;
`;

export const Summary = styled.div`
  color: ${colors.muted};
  font-size: 0.8rem;
  line-height: 1.5;

  svg {
    vertical-align: -2px;
  }
`;

export const ItemList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

export const EmptyState = styled.p`
  margin: 24px 8px;
  color: ${colors.muted};
  text-align: center;
  line-height: 1.5;
`;

export const EditForm = styled.form`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;

  input {
    flex: 1;
    min-width: 120px;
    padding: 8px 10px;
    font-size: 0.9rem;
  }

  button {
    padding: 8px 12px;
  }
`;

export const ToggleButton = styled.button<{ $open: boolean }>`
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 12px;
  width: 240px;
  padding: 12px 16px;
  border: 1px solid ${({ $open }) => ($open ? colors.accentBright : colors.hairline)};
  border-radius: 24px;
  background-color: ${colors.panel};
  color: ${colors.text};
  font-family: ${fonts.body};
  text-align: left;
  cursor: pointer;
  transition: background-color 0.2s ease;

  &:hover:not(:disabled) {
    background-color: ${colors.raised};
  }

  &:disabled {
    color: ${colors.muted};
    cursor: default;
  }

  @media (max-width: ${breakpoints.narrow}) {
    width: auto;
  }
`;

export const ToggleText = styled.span`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 3px;
  min-width: 0;

  strong {
    font-size: 0.95rem;
    font-weight: 600;
  }

  span {
    overflow: hidden;
    color: ${colors.muted};
    font-size: 0.8rem;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
`;
